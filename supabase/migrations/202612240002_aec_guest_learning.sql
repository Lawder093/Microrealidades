-- AEC v2: acceso sin cuenta solo para participantes; no altera registros de Micro ID ni evaluaciones.
begin;
create table public.micro_aec_guests (
 id uuid primary key, release_id uuid not null references public.micro_aec_releases(id),
 session_hash text not null unique check(session_hash~'^[a-f0-9]{64}$'),
 expires_at timestamptz not null default(now()+interval '90 days'),
 revision integer not null default 0 check(revision>=0), state jsonb not null,
 started_at timestamptz not null default now(), completed_at timestamptz,
 check(state->>'schemaVersion'='2' and state->>'id'=id::text and length(state->>'name')between 2 and 160)
);
create table public.micro_aec_guest_events (
 id uuid primary key default gen_random_uuid(), guest_id uuid not null references public.micro_aec_guests(id),
 request_key uuid not null, command jsonb not null, created_at timestamptz not null default now(), unique(guest_id,request_key)
);
create index on public.micro_aec_guests(release_id,started_at desc);
create index on public.micro_aec_guest_events(guest_id,created_at desc);
create table public.micro_aec_drafts (
 id boolean primary key default true check(id),revision integer not null default 0,
 definition jsonb not null,updated_by uuid not null references auth.users(id),updated_at timestamptz not null default now()
);
create table public.micro_aec_guest_limits(key text primary key check(key~'^[a-f0-9]{64}$'),hits integer not null,window_at timestamptz not null default now());
do $$declare t text;begin foreach t in array array['guests','guest_events','drafts','guest_limits']loop
 execute format('alter table public.micro_aec_%I enable row level security',t);
 execute format('revoke all on public.micro_aec_%I from public,anon,authenticated',t);
 execute format('grant all on public.micro_aec_%I to service_role',t);
end loop;end $$;
grant select on public.micro_aec_guests,public.micro_aec_guest_events,public.micro_aec_drafts to authenticated;
create policy aec_guest_staff on public.micro_aec_guests for select to authenticated using(public.micro_aec_staff_role()is not null);
create policy aec_guest_event_staff on public.micro_aec_guest_events for select to authenticated using(public.micro_aec_staff_role()is not null);
create policy aec_draft_staff on public.micro_aec_drafts for select to authenticated using(public.micro_aec_staff_role()is not null);
create trigger aec_guest_events_immutable before update or delete on public.micro_aec_guest_events for each row execute function public.micro_aec_immutable();

-- Solo servidor: ninguna de estas funciones se concede a anon ni authenticated.
create function public.micro_aec_guest_current()returns jsonb language sql stable security definer set search_path=''as $$
 select jsonb_build_object('releaseId',r.id,'definition',r.definition)from public.micro_aec_settings s join public.micro_aec_releases r on r.id=s.release_id where s.id
$$;
create function public.micro_aec_guest_rate(p_key text,p_limit integer,p_seconds integer)returns boolean language plpgsql security definer set search_path=''as $$
declare hits integer;begin
 if p_limit not between 1 and 1000 or p_seconds not between 1 and 3600 then return false;end if;
 insert into public.micro_aec_guest_limits as lim(key,hits)values(p_key,1)on conflict(key)do update set
 hits=case when lim.window_at<now()-make_interval(secs=>p_seconds)then 1 else lim.hits+1 end,
 window_at=case when lim.window_at<now()-make_interval(secs=>p_seconds)then now()else lim.window_at end returning lim.hits into hits;
 return hits<=p_limit;
end $$;
create function public.micro_aec_guest_load(p_hash text,p_request uuid default null)returns jsonb language sql stable security definer set search_path=''as $$
 select jsonb_build_object('record',g.state,'definition',r.definition,'releaseId',r.id,'priorCommand',(select e.command from public.micro_aec_guest_events e where e.guest_id=g.id and e.request_key=p_request))
 from public.micro_aec_guests g join public.micro_aec_releases r on r.id=g.release_id where g.session_hash=p_hash and g.expires_at>now()
$$;
create function public.micro_aec_guest_create(p_hash text,p_release uuid,p_state jsonb)returns jsonb language plpgsql security definer set search_path=''as $$
declare g public.micro_aec_guests;begin
 if p_state->>'schemaVersion'<>'2' or(p_state->>'revision')::integer<>0 or jsonb_array_length(p_state->'mastered')<>0 or jsonb_array_length(p_state->'attempts')<>0 then raise exception 'Registro inicial inválido';end if;
 if not exists(select 1 from public.micro_aec_releases r where r.id=p_release and r.version=p_state->>'version')then raise exception 'Versión inexistente';end if;
 insert into public.micro_aec_guests(id,release_id,session_hash,state)values((p_state->>'id')::uuid,p_release,p_hash,p_state)on conflict(session_hash)do nothing;
 return public.micro_aec_guest_load(p_hash);
end $$;
create function public.micro_aec_guest_commit(p_hash text,p_expected integer,p_request uuid,p_command jsonb,p_state jsonb)returns jsonb language plpgsql security definer set search_path=''as $$
declare g public.micro_aec_guests;previous jsonb;begin
 select *into g from public.micro_aec_guests where session_hash=p_hash and expires_at>now()for update;
 if not found then raise exception 'Sesión de aprendizaje no disponible'using errcode='42501';end if;
 select command into previous from public.micro_aec_guest_events where guest_id=g.id and request_key=p_request;
 if found then if previous is distinct from p_command then raise exception 'Reintento diferente'using errcode='40001';end if;return g.state;end if;
 if g.revision<>p_expected then raise exception 'El avance cambió en otra pestaña; actualiza y reintenta'using errcode='40001';end if;
 if p_state->>'id'<>g.id::text or p_state->>'releaseId'<>g.release_id::text or p_state->>'name'<>g.state->>'name' or(p_state->>'revision')::integer<>g.revision+1 then raise exception 'Estado inválido';end if;
 insert into public.micro_aec_guest_events(guest_id,request_key,command)values(g.id,p_request,p_command);
 update public.micro_aec_guests set state=p_state,revision=revision+1,completed_at=(p_state->>'completedAt')::timestamptz where id=g.id;
 return p_state;
end $$;

create function public.micro_aec_editor(p_action text,p_data jsonb default '{}')returns jsonb language plpgsql security definer set search_path=''as $$
declare role text:=public.micro_aec_staff_role();d public.micro_aec_drafts;rid uuid;guest_record public.micro_aec_guests;ci integer;updated jsonb;begin
 if role is null then raise exception 'Acceso AEC no autorizado'using errcode='42501';end if;
 if p_action='load'then
  return jsonb_build_object('role',role,'draft',(select to_jsonb(x)-'id'from public.micro_aec_drafts x),'published',(select jsonb_build_object('id',r.id,'definition',r.definition)from public.micro_aec_releases r join public.micro_aec_settings s on s.release_id=r.id),'participants',coalesce((select jsonb_agg(jsonb_build_object('id',entry.id,'record',entry.state,'version',r.version)order by entry.started_at desc)from public.micro_aec_guests entry join public.micro_aec_releases r on r.id=entry.release_id),'[]'));
 elsif p_action in('save','publish')then
  if role not in('root','coordinator')or(p_action='publish'and role<>'root')then raise exception 'Permiso de edición requerido'using errcode='42501';end if;
  perform pg_advisory_xact_lock(20261224,2);
  select *into d from public.micro_aec_drafts where id for update;
  if coalesce(d.revision,0)<>(p_data->>'expected')::integer then raise exception 'El borrador cambió en otra sesión'using errcode='40001';end if;
  if p_action='save'then
   insert into public.micro_aec_drafts(id,revision,definition,updated_by)values(true,1,p_data->'definition',auth.uid())on conflict(id)do update set revision=micro_aec_drafts.revision+1,definition=excluded.definition,updated_by=auth.uid(),updated_at=now();
   perform public.micro_audit('aec.draft.save',null,null,'{}');
  else
   if p_data->>'rightsConfirmed'is distinct from'true'or d.definition is null or d.definition is distinct from p_data->'definition'then raise exception 'Guarda el borrador y confirma su revisión antes de publicar';end if;
   if d.definition->>'reviewStatus'not in('pilot','reviewed')or length(d.definition->>'reviewNote')<30 then raise exception 'Documenta la revisión y las limitaciones del piloto';end if;
   insert into public.micro_aec_releases(version,definition,source_sha256,review_note,created_by)values(d.definition->>'version',d.definition,d.definition->>'sourceSha256',d.definition->>'reviewNote',auth.uid())returning id into rid;
   update public.micro_aec_settings set release_id=rid where id;
   perform public.micro_audit('aec.pilot.publish',null,rid::text,'{}');
  end if;
 elsif p_action='review'then
  select *into guest_record from public.micro_aec_guests where id=(p_data->>'participantId')::uuid for update;
  if not found or guest_record.revision<>(p_data->>'expected')::integer then raise exception 'El registro cambió; actualiza antes de revisar'using errcode='40001';end if;
  select ordinal::integer-1 into ci from jsonb_array_elements(guest_record.state->'cases')with ordinality as x(value,ordinal)where value->>'id'=p_data->>'caseId';
  if ci is null or length(btrim(p_data->>'review'))not between 10 and 6000 then raise exception 'Caso o revisión inválida';end if;
  if(guest_record.state->'cases'->ci)?'reviewedAt'then raise exception 'Este envío ya fue revisado'using errcode='40001';end if;
  updated:=jsonb_set(guest_record.state,array['cases',ci::text],(guest_record.state->'cases'->ci)||jsonb_build_object('review',p_data->>'review','reviewedAt',now(),'reviewedBy',auth.uid()));
  update public.micro_aec_guests set state=jsonb_set(updated,'{revision}',to_jsonb(revision+1)),revision=revision+1 where id=guest_record.id;
  perform public.micro_audit('aec.guest.case.review',null,guest_record.id::text,'{}');
 else raise exception 'Operación desconocida';end if;
 return public.micro_aec_editor('load');
end $$;
revoke all on function public.micro_aec_guest_current(),public.micro_aec_guest_rate(text,integer,integer),public.micro_aec_guest_load(text,uuid),public.micro_aec_guest_create(text,uuid,jsonb),public.micro_aec_guest_commit(text,integer,uuid,jsonb,jsonb),public.micro_aec_editor(text,jsonb)from public,anon,authenticated;
grant execute on function public.micro_aec_guest_current(),public.micro_aec_guest_rate(text,integer,integer),public.micro_aec_guest_load(text,uuid),public.micro_aec_guest_create(text,uuid,jsonb),public.micro_aec_guest_commit(text,integer,uuid,jsonb,jsonb)to service_role;
grant execute on function public.micro_aec_editor(text,jsonb)to authenticated;
notify pgrst,'reload schema';
commit;
