-- AEC experimental: extensión educativa aislada; no modifica resultados ni permisos de MicroTalento.
begin;
create table public.micro_aec_settings(id boolean primary key default true check(id),enabled boolean not null default false,release_id uuid);
insert into public.micro_aec_settings(id)values(true);
create table public.micro_aec_releases(id uuid primary key default gen_random_uuid(),version text not null unique,definition jsonb not null check(jsonb_typeof(definition)='object'and octet_length(definition::text)<1800000),source_sha256 text not null check(source_sha256~'^[a-f0-9]{64}$'),review_note text not null check(length(review_note)>=30),created_by uuid not null references auth.users(id),created_at timestamptz not null default now());
alter table public.micro_aec_settings add foreign key(release_id)references public.micro_aec_releases(id);
create table public.micro_aec_staff(user_id uuid primary key references auth.users(id),role text not null check(role in('coordinator','reviewer')),active boolean not null default true,granted_by uuid not null references auth.users(id));
create table public.micro_aec_enrollments(id uuid primary key default gen_random_uuid(),user_id uuid not null references auth.users(id),release_id uuid not null references public.micro_aec_releases(id),primary_community text check(primary_community in('ronda','manada','tropa','clan')),selected text[]not null default '{}',started_at timestamptz not null default now(),completed_at timestamptz,unique(user_id,release_id));
create table public.micro_aec_attempts(id uuid primary key default gen_random_uuid(),enrollment_id uuid not null references public.micro_aec_enrollments(id),request_key uuid not null,item_id text not null,response jsonb not null check(octet_length(response::text)<10000),understood boolean not null,created_at timestamptz not null default now(),unique(enrollment_id,request_key));
create table public.micro_aec_mastery(enrollment_id uuid not null references public.micro_aec_enrollments(id),item_id text not null,understood_at timestamptz not null default now(),primary key(enrollment_id,item_id));
create table public.micro_aec_cases(id uuid primary key default gen_random_uuid(),enrollment_id uuid not null references public.micro_aec_enrollments(id),community text not null check(community in('ronda','manada','tropa','clan')),revision integer not null,request_key uuid not null,reflection text not null check(length(btrim(reflection))between 40 and 6000),criteria jsonb not null,status text not null default 'pending'check(status in('pending','reviewed','changes_requested')),review text,reviewed_by uuid references auth.users(id),reviewed_at timestamptz,submitted_at timestamptz not null default now(),unique(enrollment_id,community,revision),unique(enrollment_id,request_key));
create index on public.micro_aec_attempts(enrollment_id,created_at desc);
create index on public.micro_aec_enrollments(release_id,user_id);
create index on public.micro_aec_cases(enrollment_id,community,revision desc);
create function public.micro_aec_staff_role()returns text language sql stable security definer set search_path=''as $$ select case when not public.micro_identity_active()then null when public.micro_is_root()then'root'else(select role from public.micro_aec_staff where user_id=auth.uid()and active)end $$;
create function public.micro_aec_own(p_enrollment uuid)returns boolean language sql stable security definer set search_path=''as $$ select public.micro_identity_active()and exists(select 1 from public.micro_aec_enrollments where id=p_enrollment and(user_id=auth.uid()or public.micro_aec_staff_role()is not null)) $$;
create function public.micro_aec_immutable()returns trigger language plpgsql set search_path=''as $$ begin raise exception 'Los registros formativos históricos no se sobrescriben';end $$;
create trigger aec_release_immutable before update or delete on public.micro_aec_releases for each row execute function public.micro_aec_immutable();
create trigger aec_attempt_immutable before update or delete on public.micro_aec_attempts for each row execute function public.micro_aec_immutable();
create trigger aec_mastery_immutable before update or delete on public.micro_aec_mastery for each row execute function public.micro_aec_immutable();
do $$declare t text;begin foreach t in array array['settings','releases','staff','enrollments','attempts','mastery','cases']loop execute format('alter table public.micro_aec_%I enable row level security',t);execute format('revoke all on public.micro_aec_%I from public,anon,authenticated',t);execute format('grant all on public.micro_aec_%I to service_role',t);execute format('grant select on public.micro_aec_%I to authenticated',t);end loop;end $$;
create policy aec_settings_root on public.micro_aec_settings for select to authenticated using(public.micro_aec_staff_role()='root');
create policy aec_releases_staff on public.micro_aec_releases for select to authenticated using(public.micro_aec_staff_role()in('root','coordinator'));
create policy aec_staff_scope on public.micro_aec_staff for select to authenticated using(public.micro_identity_active()and(user_id=auth.uid()or public.micro_aec_staff_role()='root'));
create policy aec_enrollment_scope on public.micro_aec_enrollments for select to authenticated using(public.micro_aec_own(id));
create policy aec_attempt_scope on public.micro_aec_attempts for select to authenticated using(public.micro_aec_own(enrollment_id));
create policy aec_mastery_scope on public.micro_aec_mastery for select to authenticated using(public.micro_aec_own(enrollment_id));
create policy aec_case_scope on public.micro_aec_cases for select to authenticated using(public.micro_aec_own(enrollment_id));
create function public.micro_aec_complete(p_enrollment uuid,p_community text)returns boolean language sql stable security definer set search_path=''as $$
 select exists(select 1 from public.micro_aec_enrollments e join public.micro_aec_releases r on r.id=e.release_id where e.id=p_enrollment)and not exists(select 1 from public.micro_aec_enrollments e join public.micro_aec_releases r on r.id=e.release_id cross join lateral jsonb_array_elements(r.definition->'modules')m cross join lateral jsonb_array_elements(m->'questions')q where e.id=p_enrollment and(m->>'community'is not distinct from p_community)and not exists(select 1 from public.micro_aec_mastery k where k.enrollment_id=e.id and k.item_id=q->>'id'));
$$;
create function public.micro_aec_public_definition(p_definition jsonb)returns jsonb language sql immutable set search_path=''as $$ select(p_definition-'modules'-'reviewNote'-'reviewStatus')||jsonb_build_object('modules',(select jsonb_agg((m-'questions')||jsonb_build_object('questions',(select jsonb_agg(q-'correct'-'feedback')from jsonb_array_elements(m->'questions')q)))from jsonb_array_elements(p_definition->'modules')m)) $$;
create function public.micro_aec_available()returns jsonb language sql stable security definer set search_path=''as $$ select jsonb_build_object('enabled',s.enabled and s.release_id is not null,'version',r.version,'sourceReady',s.release_id is not null)from public.micro_aec_settings s left join public.micro_aec_releases r on r.id=s.release_id $$;
create function public.micro_aec_state()returns jsonb language plpgsql security definer set search_path=''as $$
declare e public.micro_aec_enrollments;r public.micro_aec_releases;begin
 if not public.micro_identity_active()then raise exception 'Micro ID requerido'using errcode='42501';end if;
 select * into e from public.micro_aec_enrollments where user_id=auth.uid()order by started_at desc,id limit 1;
 if e.id is not null then select * into r from public.micro_aec_releases where id=e.release_id;else select v.*into r from public.micro_aec_releases v join public.micro_aec_settings s on s.release_id=v.id;end if;
 return jsonb_build_object('userId',auth.uid(),'role',public.micro_aec_staff_role(),'available',public.micro_aec_available(),'course',case when r.id is null then null else public.micro_aec_public_definition(r.definition)end,'enrollment',case when e.id is null then null else to_jsonb(e)end,'mastered',coalesce((select jsonb_agg(item_id order by understood_at,item_id)from public.micro_aec_mastery where enrollment_id=e.id),'[]'),'cases',coalesce((select jsonb_agg(to_jsonb(c)order by c.submitted_at desc)from public.micro_aec_cases c where c.enrollment_id=e.id),'[]'),'history',coalesce((select jsonb_agg(to_jsonb(a)order by a.created_at desc)from(select id,item_id,understood,created_at from public.micro_aec_attempts where enrollment_id=e.id order by created_at desc limit 250)a),'[]'));
end $$;
create function public.micro_aec_command(p_action text,p_data jsonb default '{}')returns jsonb language plpgsql security definer set search_path=''as $$
declare actor text:=public.micro_aec_staff_role();e public.micro_aec_enrollments;r public.micro_aec_releases;found_attempt public.micro_aec_attempts;case_row public.micro_aec_cases;m jsonb;q jsonb;k jsonb;v jsonb;correct boolean;n integer;nid uuid;target text;begin
 if not public.micro_identity_active()or jsonb_typeof(p_data)<>'object'or octet_length(p_data::text)>1900000 then raise exception 'Operación no autorizada'using errcode='42501';end if;
 if p_action='release.publish'then
  if actor is distinct from'root'or p_data->>'rightsConfirmed'is distinct from'true'or p_data->'definition'->>'reviewStatus'is distinct from'reviewed'or length(p_data->'definition'->>'reviewNote')<30 then raise exception 'Revisión institucional y autorización de publicación requeridas'using errcode='42501';end if;
  if jsonb_array_length(p_data->'definition'->'modules')<>14 or(select sum(jsonb_array_length(x->'questions'))from jsonb_array_elements(p_data->'definition'->'modules')x)<>50 or jsonb_array_length(p_data->'definition'->'cases')<>4 then raise exception 'Banco incompleto';end if;
  insert into public.micro_aec_releases(version,definition,source_sha256,review_note,created_by)values(p_data->'definition'->>'version',p_data->'definition',p_data->'definition'->>'sourceSha256',p_data->'definition'->>'reviewNote',auth.uid())returning id into nid;
  update public.micro_aec_settings set release_id=nid where id;perform public.micro_audit('aec.release.publish',null,nid::text,'{}');return jsonb_build_object('id',nid);
 elsif p_action='activate'then
  if actor is distinct from'root'then raise exception 'Solo administración principal'using errcode='42501';end if;
  if(p_data->>'enabled')::boolean and not exists(select 1 from public.micro_aec_settings where release_id is not null)then raise exception 'No hay contenido aprobado';end if;
  update public.micro_aec_settings set enabled=(p_data->>'enabled')::boolean where id;perform public.micro_audit('aec.activation',null,null,jsonb_build_object('enabled',(p_data->>'enabled')::boolean));return jsonb_build_object('ok',true);
 elsif p_action='staff.grant'then
  if actor is distinct from'root'or p_data->>'role'not in('coordinator','reviewer')then raise exception 'Solo administración principal'using errcode='42501';end if;
  insert into public.micro_aec_staff(user_id,role,active,granted_by)values((p_data->>'userId')::uuid,p_data->>'role',(p_data->>'active')::boolean,auth.uid())on conflict(user_id)do update set role=excluded.role,active=excluded.active;perform public.micro_audit('aec.staff',null,p_data->>'userId','{}');return jsonb_build_object('ok',true);
 end if;
 if p_action in('assign','case.review')then
  if actor is null then raise exception 'Responsable AEC requerido'using errcode='42501';end if;
  if p_action='assign'then
   if actor='reviewer'then raise exception 'Coordinación requerida'using errcode='42501';end if;
   if p_data->>'community'not in('ronda','manada','tropa','clan')then raise exception 'Comunidad inválida';end if;
   update public.micro_aec_enrollments set primary_community=p_data->>'community'where id=(p_data->>'enrollmentId')::uuid;if not found then raise exception 'Inscripción no encontrada';end if;perform public.micro_audit('aec.assignment',null,p_data->>'enrollmentId',jsonb_build_object('community',p_data->>'community'));return jsonb_build_object('ok',true);
  end if;
  select * into case_row from public.micro_aec_cases where id=(p_data->>'caseId')::uuid for update;
  if not found or case_row.reviewed_at is not null then raise exception 'El caso cambió o ya fue revisado'using errcode='40001';end if;
  if p_data->>'status'not in('reviewed','changes_requested')or length(btrim(p_data->>'review'))not between 10 and 6000 then raise exception 'Documenta la revisión';end if;
  update public.micro_aec_cases set status=p_data->>'status',review=p_data->>'review',reviewed_by=auth.uid(),reviewed_at=now()where id=case_row.id;perform public.micro_audit('aec.case.review',null,case_row.id::text,jsonb_build_object('revision',case_row.revision));return jsonb_build_object('ok',true);
 end if;
 if not(select enabled from public.micro_aec_settings where id)then raise exception 'Curso desactivado';end if;
 if p_action='enroll'then
  select v.*into r from public.micro_aec_releases v join public.micro_aec_settings s on s.release_id=v.id;
  if r.id is null then raise exception 'Fuente pendiente';end if;
  insert into public.micro_aec_enrollments(user_id,release_id)values(auth.uid(),r.id)on conflict(user_id,release_id)do nothing;return public.micro_aec_state();
 end if;
 select * into e from public.micro_aec_enrollments where user_id=auth.uid()and id=(p_data->>'enrollmentId')::uuid for update;
 if not found then raise exception 'Inscripción no autorizada'using errcode='42501';end if;
 select * into r from public.micro_aec_releases where id=e.release_id;
 if p_action='select'then
  target:=p_data->>'community';if target not in('ronda','manada','tropa','clan')or not public.micro_aec_complete(e.id,null)then raise exception 'Completa el tronco común';end if;
  if e.primary_community is not null and e.primary_community<>target and not(public.micro_aec_complete(e.id,e.primary_community)and exists(select 1 from public.micro_aec_cases c where c.enrollment_id=e.id and c.community=e.primary_community))then raise exception 'Completa primero la comunidad asignada';end if;
  update public.micro_aec_enrollments set primary_community=coalesce(primary_community,target),selected=case when target=any(selected)then selected else array_append(selected,target)end where id=e.id;
 elsif p_action='attempt'then
  select *into found_attempt from public.micro_aec_attempts where enrollment_id=e.id and request_key=(p_data->>'requestKey')::uuid;
  if found_attempt.id is not null then if found_attempt.item_id is distinct from p_data->>'itemId'or found_attempt.response is distinct from p_data->'response'then raise exception 'Referencia de reintento diferente'using errcode='40001';end if;select module.value,question.value into m,q from jsonb_array_elements(r.definition->'modules')module cross join lateral jsonb_array_elements(module.value->'questions')question where question.value->>'id'=found_attempt.item_id;return jsonb_build_object('understood',found_attempt.understood,'feedback',q->'feedback'->>case when found_attempt.understood then'correct'else'revise'end,'references',q->'references');end if;
  if(select count(*)from public.micro_aec_attempts where enrollment_id=e.id and created_at>now()-interval '1 minute')>=120 then raise exception 'Espera antes de seguir reintentando';end if;
  select module.value,question.value into m,q from jsonb_array_elements(r.definition->'modules')module cross join lateral jsonb_array_elements(module.value->'questions')question where question.value->>'id'=p_data->>'itemId';
  if q is null then raise exception 'Reactivo ajeno a la versión';end if;
  if m->>'community'is not null and(not public.micro_aec_complete(e.id,null)or not(m->>'community'=any(e.selected)))then raise exception 'Especialización bloqueada';end if;
  for k in select value from jsonb_array_elements(r.definition->'modules')loop exit when k->>'id'=m->>'id';if k->>'community'is not distinct from m->>'community'and exists(select 1 from jsonb_array_elements(k->'questions')item where not exists(select 1 from public.micro_aec_mastery u where u.enrollment_id=e.id and u.item_id=item->>'id'))then raise exception 'Completa el módulo anterior, incluida la protección de NNA';end if;end loop;
  v:=p_data->'response';if v is null or octet_length(v::text)>10000 then raise exception 'Respuesta inválida';end if;
  correct:=v=q->'correct';if q->>'type'='multiple'and jsonb_typeof(v)='array'then correct:=v@>(q->'correct')and(q->'correct')@>v and jsonb_array_length(v)=jsonb_array_length(q->'correct');end if;
  insert into public.micro_aec_attempts(enrollment_id,request_key,item_id,response,understood)values(e.id,(p_data->>'requestKey')::uuid,q->>'id',v,correct);
  if correct then insert into public.micro_aec_mastery(enrollment_id,item_id)values(e.id,q->>'id')on conflict do nothing;end if;
  return jsonb_build_object('understood',correct,'feedback',q->'feedback'->>case when correct then'correct'else'revise'end,'references',q->'references');
 elsif p_action='case.submit'then
  target:=p_data->>'community';if target not in('ronda','manada','tropa','clan')or not(target=any(e.selected))or not public.micro_aec_complete(e.id,null)or not public.micro_aec_complete(e.id,target)then raise exception 'Completa la ruta antes del caso';end if;
  select value into k from jsonb_array_elements(r.definition->'cases')where value->>'community'=target;
  if jsonb_typeof(p_data->'criteria')is distinct from'object'or(select count(*)from jsonb_object_keys(p_data->'criteria'))<>jsonb_array_length(k->'criteria')or exists(select 1 from jsonb_array_elements(k->'criteria')criterion where p_data->'criteria'->> (criterion->>'id')is distinct from'true')then raise exception 'Completa la autoevaluación';end if;
  select *into case_row from public.micro_aec_cases where enrollment_id=e.id and request_key=(p_data->>'requestKey')::uuid;
  if case_row.id is not null then if case_row.reflection is distinct from p_data->>'reflection'or case_row.criteria is distinct from p_data->'criteria'or case_row.community<>target then raise exception 'Referencia reutilizada'using errcode='40001';end if;return jsonb_build_object('id',case_row.id);end if;
  select coalesce(max(revision),0)into n from public.micro_aec_cases where enrollment_id=e.id and community=target;
  if n<>(p_data->>'expected')::integer then raise exception 'Existe una revisión nueva'using errcode='40001';end if;
  insert into public.micro_aec_cases(enrollment_id,community,revision,request_key,reflection,criteria)values(e.id,target,n+1,(p_data->>'requestKey')::uuid,p_data->>'reflection',p_data->'criteria')returning id into nid;
  update public.micro_aec_enrollments set completed_at=coalesce(completed_at,now())where id=e.id;perform public.micro_audit('aec.case.submit',null,nid::text,jsonb_build_object('revision',n+1));return jsonb_build_object('id',nid);
 else raise exception 'Acción desconocida';end if;
 return public.micro_aec_state();
end $$;
create function public.micro_aec_admin_state()returns jsonb language plpgsql security definer set search_path=''as $$begin if public.micro_aec_staff_role()is null then raise exception 'Responsable AEC requerido'using errcode='42501';end if;return jsonb_build_object('userId',auth.uid(),'role',public.micro_aec_staff_role(),'available',public.micro_aec_available(),'participants',coalesce((select jsonb_agg(to_jsonb(a))from(select e.*,p.display_name,public.micro_aec_complete(e.id,null)common_complete,(select jsonb_agg(jsonb_build_object('community',c,'understood',(select count(*)from public.micro_aec_mastery k join public.micro_aec_releases rel on rel.id=e.release_id cross join lateral jsonb_array_elements(rel.definition->'modules')m cross join lateral jsonb_array_elements(m->'questions')q where k.enrollment_id=e.id and k.item_id=q->>'id'and m->>'community'=c),'complete',public.micro_aec_complete(e.id,c)))from unnest(e.selected)c)specializations,(select count(*)from public.micro_aec_mastery m where m.enrollment_id=e.id)mastered_count from public.micro_aec_enrollments e join public.micro_profiles p on p.user_id=e.user_id)a),'[]'),'cases',coalesce((select jsonb_agg(to_jsonb(c))from public.micro_aec_cases c),'[]'));end $$;
revoke all on function public.micro_aec_staff_role(),public.micro_aec_own(uuid),public.micro_aec_immutable(),public.micro_aec_complete(uuid,text),public.micro_aec_public_definition(jsonb),public.micro_aec_available(),public.micro_aec_state(),public.micro_aec_command(text,jsonb),public.micro_aec_admin_state()from public,anon;
grant execute on function public.micro_aec_staff_role(),public.micro_aec_own(uuid),public.micro_aec_state(),public.micro_aec_command(text,jsonb),public.micro_aec_admin_state()to authenticated;
grant execute on function public.micro_aec_available()to service_role;
notify pgrst,'reload schema';
commit;
