-- API de participantes exclusivamente a través del servidor. No concede privilegios a anon.
begin;
alter table public.micro_research_sessions add column last_save_key uuid,add column last_save_hash text;
create function public.micro_research_rate(p_key text,p_limit integer,p_seconds integer) returns boolean language plpgsql security definer set search_path='' as $$
declare bucket timestamptz; n integer;
begin
 if auth.jwt()->>'role' is distinct from 'service_role' then raise exception 'Transporte no autorizado' using errcode='42501'; end if;
 if length(p_key)<>64 or p_limit not between 1 and 1000 or p_seconds not between 30 and 3600 then raise exception 'Límite inválido'; end if;
 bucket:=to_timestamp(floor(extract(epoch from now())/p_seconds)*p_seconds);
 insert into public.micro_research_rate_buckets(key_hash,window_start,hits)values(p_key,bucket,1)on conflict(key_hash,window_start)do update set hits=micro_research_rate_buckets.hits+1 returning hits into n;
 -- Solo se depuran contadores técnicos efímeros, nunca respuestas ni expedientes.
 delete from public.micro_research_rate_buckets where window_start<now()-interval '2 hours';
 return n<=p_limit;
end $$;

create function public.micro_research_public(p_action text,p_data jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare c public.micro_research_campaigns; inv public.micro_research_invitations; p public.micro_research_participants; r public.micro_research_runs; s public.micro_research_sessions;
 v public.micro_research_versions; cv record; x record; new_run_id uuid; result jsonb;
begin
 if auth.jwt()->>'role' is distinct from 'service_role' then raise exception 'Transporte no autorizado' using errcode='42501'; end if;
 if p_data is null or jsonb_typeof(p_data)<>'object' or octet_length(p_data::text)>2000000 then raise exception 'Solicitud inválida'; end if;
 select * into c from public.micro_research_campaigns where slug=p_data->>'slug';
 if not found then raise exception 'Campaña no disponible' using errcode='P0002'; end if;
 if p_data->>'recoveryHash' is not null then
  select * into p from public.micro_research_participants where campaign_id=c.id and recovery_hash=p_data->>'recoveryHash';
  if found then select * into r from public.micro_research_runs where participant_id=p.id and campaign_id=c.id; end if;
 end if;
 if p_action='withdraw' then
  if r.id is null then raise exception 'Acceso privado requerido' using errcode='42501'; end if;
  update public.micro_research_runs set state='withdrawn',finished_at=coalesce(finished_at,now())where id=r.id;
  update public.micro_research_sessions set status='withdrawn'where micro_research_sessions.run_id=r.id;
  insert into public.micro_research_privacy_requests(run_id)values(r.id)on conflict do nothing;
  perform public.micro_audit('research.consent.withdrawn',null,r.id::text,'{}');return jsonb_build_object('withdrawn',true);
 end if;
 if not public.micro_research_enabled()and not(p_action='load'and r.id is not null)then raise exception 'Investigación temporalmente deshabilitada' using errcode='42501'; end if;
 if c.configuration->>'modality'='private'and r.id is null and p_data->>'invitationHash'is null and(c.access_hash is null or c.access_hash is distinct from p_data->>'campaignAccessHash')then raise exception 'Se requiere el acceso privado de la campaña' using errcode='42501';end if;
 if c.configuration->>'modality'='invitation' and r.id is null then
  select * into inv from public.micro_research_invitations where campaign_id=c.id and token_hash=p_data->>'invitationHash'and revoked_at is null for update;
  if not found then raise exception 'Abre la invitación privada completa' using errcode='42501'; end if;
  if inv.claimed_at is not null then raise exception 'Esta invitación ya fue utilizada y no se puede reasignar' using errcode='23505'; end if;
 elsif p_data->>'invitationHash' is not null then
  select * into inv from public.micro_research_invitations where campaign_id=c.id and token_hash=p_data->>'invitationHash'and revoked_at is null for update;
  if not found then raise exception 'Invitación no disponible' using errcode='42501'; end if;
  if inv.claimed_at is not null and (r.id is null or r.invitation_id is distinct from inv.id)then raise exception 'Esta invitación ya fue utilizada' using errcode='23505'; end if;
 end if;
 if p_action in ('landing','open')then
  if r.id is null and(c.status<>'active'or now()<c.opens_at or now()>c.closes_at)then raise exception 'La campaña no está abierta' using errcode='42501'; end if;
  if p_action='open'then insert into public.micro_research_openings(campaign_id,opening_hash)values(c.id,p_data->>'openingHash')on conflict do nothing;end if;
  return jsonb_build_object('campaign',to_jsonb(c),'consent',(select to_jsonb(co)from public.micro_research_consent_versions co where co.id=c.consent_version_id),
   'versions',coalesce((select jsonb_agg(jsonb_build_object('id',landing_v.id,'instrumentId',landing_v.instrument_id,'version',landing_v.version,'hash',landing_v.definition_hash,'definition',landing_v.definition)order by campaign_link.position)from public.micro_research_campaign_versions campaign_link join public.micro_research_versions landing_v on landing_v.id=campaign_link.version_id where campaign_link.campaign_id=c.id),'[]'),'hasRun',r.id is not null);
 end if;
 if p_action='begin'then
  if r.id is not null then return jsonb_build_object('runId',r.id,'resumed',true);end if;
  if c.status<>'active'or now()<c.opens_at or now()>c.closes_at or (not c.synthetic and not(select allow_real_data from public.micro_research_settings where id))then raise exception 'Campaña no habilitada';end if;
  if (p_data->>'adult')::boolean is distinct from true or(p_data->>'consent')::boolean is distinct from true or(p_data->>'consentVersionId')::uuid is distinct from c.consent_version_id then raise exception 'Se requiere mayoría de edad y consentimiento de esta versión';end if;
  if p_data->>'newRecoveryHash'!~'^[a-f0-9]{64}$'then raise exception 'Acceso de recuperación inválido';end if;
  insert into public.micro_research_participants(campaign_id,recovery_hash)values(c.id,p_data->>'newRecoveryHash')returning * into p;
  insert into public.micro_research_runs(participant_id,campaign_id,invitation_id,demographics)values(p.id,c.id,inv.id,coalesce(p_data->'demographics','{}'))returning id into new_run_id;
  insert into public.micro_research_consents(participant_id,consent_version_id,adult_confirmed,scope)values(p.id,c.consent_version_id,true,'research_primary');
  if inv.id is not null then update public.micro_research_invitations set claimed_at=now()where id=inv.id;end if;
  for cv in select * from public.micro_research_campaign_versions where campaign_id=c.id order by position loop
   if p_data->'layouts'->(cv.version_id::text)is null then raise exception 'Falta el orden congelado de presentación';end if;
   insert into public.micro_research_sessions(run_id,version_id,layout)values(new_run_id,cv.version_id,p_data->'layouts'->(cv.version_id::text));
  end loop;
  perform public.micro_audit('research.run.consented',null,new_run_id::text,jsonb_build_object('campaignId',c.id,'synthetic',c.synthetic));
  return jsonb_build_object('runId',new_run_id,'resumed',false);
 end if;
 if r.id is null then raise exception 'Acceso privado requerido' using errcode='42501';end if;
 if p_action='load'then
  return jsonb_build_object('run',to_jsonb(r),'participantId',p.id,'campaign',to_jsonb(c),'sessions',coalesce((select jsonb_agg(jsonb_build_object('id',loaded_s.id,'versionId',loaded_s.version_id,'status',loaded_s.status,'revision',loaded_s.revision,'startedAt',loaded_s.started_at,'completedAt',loaded_s.completed_at,'layout',loaded_s.layout,'definition',loaded_v.definition,'definitionHash',loaded_v.definition_hash,'version',loaded_v.version,
   'responses',coalesce((select jsonb_object_agg(a.item_key,a.value)from public.micro_research_responses a where a.session_id=loaded_s.id),'{}'),'result',(select results from public.micro_research_scores sc where sc.session_id=loaded_s.id))order by campaign_link.position)
   from public.micro_research_sessions loaded_s join public.micro_research_versions loaded_v on loaded_v.id=loaded_s.version_id join public.micro_research_campaign_versions campaign_link on campaign_link.version_id=loaded_v.id and campaign_link.campaign_id=c.id where loaded_s.run_id=r.id),'[]'));
 end if;
 if p_action='abandon'then
  if r.state='withdrawn' or r.state='completed'then return jsonb_build_object('ok',true);end if;
  update public.micro_research_runs set state='abandoned',finished_at=now()where id=r.id;
  update public.micro_research_sessions set status='abandoned'where micro_research_sessions.run_id=r.id and status in ('created','started');
  perform public.micro_audit('research.run.abandoned',null,r.id::text,'{}');return jsonb_build_object('ok',true);
 end if;
 if p_action='resume'then
  if r.state<>'abandoned' or c.status<>'active' or now()>c.closes_at then raise exception 'No se puede retomar esta aplicación';end if;
  update public.micro_research_runs set state='active',finished_at=null where id=r.id;
  update public.micro_research_sessions set status=case when started_at is null then'created'else'started'end where micro_research_sessions.run_id=r.id and status='abandoned';
  return jsonb_build_object('ok',true);
 end if;
 if p_action='complete'and exists(select 1 from public.micro_research_sessions where id=(p_data->>'sessionId')::uuid and micro_research_sessions.run_id=r.id and status='completed')then return jsonb_build_object('completed',true,'idempotent',true);end if;
 if r.state<>'active'or c.status not in ('active','paused')or now()>c.closes_at then raise exception 'La aplicación está cerrada o fuera de vigencia';end if;
 select * into s from public.micro_research_sessions where id=(p_data->>'sessionId')::uuid and micro_research_sessions.run_id=r.id for update;
 if not found then raise exception 'Aplicación no autorizada' using errcode='42501';end if;
 select * into v from public.micro_research_versions where id=s.version_id;
 if p_action='start'then
  if s.status='created'then
   if exists(select 1 from public.micro_research_sessions other join public.micro_research_campaign_versions oc on oc.version_id=other.version_id and oc.campaign_id=c.id join public.micro_research_campaign_versions current_cv on current_cv.version_id=s.version_id and current_cv.campaign_id=c.id where other.run_id=r.id and oc.position<current_cv.position and other.status<>'completed')then raise exception 'Completa primero el instrumento anterior';end if;
   update public.micro_research_sessions set status='started',started_at=now()where id=s.id;
  end if;
  return jsonb_build_object('ok',true);
 end if;
 if p_action='complete'and s.status='completed'then return jsonb_build_object('completed',true,'idempotent',true);end if;
 if s.status<>'started'then raise exception 'Inicia el instrumento antes de responder';end if;
 if (v.definition->'navigation'->>'timeLimitMinutes')::integer is not null and now()>s.started_at+((v.definition->'navigation'->>'timeLimitMinutes')::integer*interval '1 minute')then raise exception 'El tiempo configurado terminó; tu avance recibido permanece guardado';end if;
 if p_action='progress'then
  if s.last_save_key=(p_data->>'saveKey')::uuid then
   if s.last_save_hash is distinct from p_data->>'sourceHash'then raise exception 'La misma operación no puede contener respuestas distintas';end if;
   return jsonb_build_object('revision',s.revision,'idempotent',true);
  end if;
  if s.revision is distinct from(p_data->>'revision')::integer then raise exception 'El avance cambió en otra ventana. Recarga el avance del servidor.' using errcode='40001';end if;
  if jsonb_typeof(p_data->'responses')is distinct from'object'then raise exception 'Avance inválido';end if;
  for x in select key,value from jsonb_each(p_data->'responses')loop
   if not exists(select 1 from public.micro_research_version_items where version_id=s.version_id and item_key=x.key)then raise exception 'Reactivo ajeno a esta versión';end if;
   insert into public.micro_research_responses(session_id,item_key,value)values(s.id,x.key,x.value)on conflict(session_id,item_key)do update set value=excluded.value,updated_at=now();
  end loop;
  update public.micro_research_sessions set revision=revision+1,last_save_key=(p_data->>'saveKey')::uuid,last_save_hash=p_data->>'sourceHash'where id=s.id;
  return jsonb_build_object('revision',s.revision+1);
 end if;
 if p_action='complete'then
  if s.revision is distinct from(p_data->>'revision')::integer then raise exception 'El avance cambió antes de finalizar' using errcode='40001';end if;
  if exists(select 1 from jsonb_array_elements(v.definition->'items')it where(it->>'required')::boolean and not exists(select 1 from public.micro_research_responses a where a.session_id=s.id and a.item_key=it->>'id'and a.value<>'null'::jsonb and a.value<>'""'::jsonb))then raise exception 'Faltan respuestas obligatorias';end if;
  insert into public.micro_research_scores(session_id,algorithm,source_hash,results)values(s.id,p_data->>'algorithm',p_data->>'sourceHash',p_data->'result');
  update public.micro_research_sessions set status='completed',completed_at=now()where id=s.id;
  if not exists(select 1 from public.micro_research_sessions where micro_research_sessions.run_id=r.id and status<>'completed')then update public.micro_research_runs set state='completed',finished_at=now()where id=r.id;end if;
  perform public.micro_audit('research.session.completed',null,s.id::text,jsonb_build_object('campaignId',c.id,'versionId',v.id,'revision',s.revision));
  return jsonb_build_object('completed',true,'idempotent',false);
 end if;
 raise exception 'Operación de participación desconocida';
end $$;

create function public.micro_research_dataset(p_campaign uuid,p_version uuid,p_limit integer default 2001,p_offset integer default 0,p_qualitative boolean default false,p_from timestamptz default null,p_to timestamptz default null) returns jsonb language plpgsql security definer set search_path='' as $$
declare result jsonb; payload_bytes bigint;
begin
 if not public.micro_research_campaign_can(p_campaign)or not exists(select 1 from public.micro_research_campaign_versions where campaign_id=p_campaign and version_id=p_version)then raise exception 'Conjunto de datos no autorizado' using errcode='42501';end if;
 if p_limit not between 1 and 2001 or p_offset<0 then raise exception 'Paginación inválida';end if;
 select coalesce(sum(octet_length(a.value::text)),0)into payload_bytes from public.micro_research_responses a join(select s.id,s.version_id from public.micro_research_sessions s join public.micro_research_runs r on r.id=s.run_id where r.campaign_id=p_campaign and s.version_id=p_version and s.status='completed'and r.state<>'withdrawn'and(p_from is null or s.completed_at>=p_from)and(p_to is null or s.completed_at<=p_to)order by s.completed_at,s.id limit p_limit offset p_offset)selected on selected.id=a.session_id
 join public.micro_research_versions v on v.id=selected.version_id where p_qualitative or not exists(select 1 from jsonb_array_elements(v.definition->'items')it where it->>'id'=a.item_key and it->>'type'='open');
 if payload_bytes>2500000 then raise exception 'El lote de respuestas supera 2.5 MB; reduce el periodo de análisis o los protocolos por lote de exportación';end if;

 with selected as(select s.*,r.participant_id,r.demographics from public.micro_research_sessions s join public.micro_research_runs r on r.id=s.run_id where r.campaign_id=p_campaign and s.version_id=p_version and s.status='completed'and r.state<>'withdrawn'and(p_from is null or s.completed_at>=p_from)and(p_to is null or s.completed_at<=p_to) order by s.completed_at,s.id limit p_limit offset p_offset)
 select jsonb_build_object('campaignId',p_campaign,'versionId',p_version,'total',(select count(*)from public.micro_research_sessions s join public.micro_research_runs r on r.id=s.run_id where r.campaign_id=p_campaign and s.version_id=p_version and s.status='completed'and r.state<>'withdrawn'and(p_from is null or s.completed_at>=p_from)and(p_to is null or s.completed_at<=p_to)),
 'rows',coalesce(jsonb_agg(jsonb_build_object('sessionId',s.id,'participantId',s.participant_id,'demographics',s.demographics,'completedAt',s.completed_at,'durationSeconds',extract(epoch from(s.completed_at-s.started_at)),
 'presence',coalesce((select jsonb_object_agg(a.item_key,a.value<>'null'::jsonb and a.value<>'""'::jsonb)from public.micro_research_responses a where a.session_id=s.id),'{}'),
 'answers',coalesce((select jsonb_object_agg(a.item_key,a.value)from public.micro_research_responses a join public.micro_research_versions v on v.id=s.version_id where a.session_id=s.id and(p_qualitative or not exists(select 1 from jsonb_array_elements(v.definition->'items')it where it->>'id'=a.item_key and it->>'type'='open'))),'{}'),
 'excluded',coalesce((select excluded from public.micro_research_exclusions e where e.session_id=s.id order by e.created_at desc,e.id desc limit 1),false),
 'exclusionReason',(select reason from public.micro_research_exclusions e where e.session_id=s.id order by e.created_at desc,e.id desc limit 1),'score',(select results from public.micro_research_scores sc where sc.session_id=s.id))order by s.completed_at,s.id), '[]'))into result from selected s;
 return result;
end $$;

create function public.micro_research_metrics(p_filter jsonb default '{}')returns jsonb language plpgsql security definer set search_path='' as $$
declare result jsonb;
begin
 if public.micro_research_access_role()is null then raise exception 'Laboratorio no autorizado' using errcode='42501';end if;
 with scoped_campaigns as(select c.id,c.status,c.opens_at,c.closes_at from public.micro_research_campaigns c where public.micro_research_campaign_can(c.id)and(p_filter->>'campaignId'is null or c.id=(p_filter->>'campaignId')::uuid)and exists(select 1 from public.micro_research_campaign_versions cv join public.micro_research_versions v on v.id=cv.version_id join public.micro_research_instruments i on i.id=v.instrument_id where cv.campaign_id=c.id and(p_filter->>'instrumentId'is null or v.instrument_id=(p_filter->>'instrumentId')::uuid)and(p_filter->>'versionId'is null or v.id=(p_filter->>'versionId')::uuid)and(p_filter->>'area'is null or i.draft->>'area'=p_filter->>'area')and(p_filter->>'stage'is null or i.stage=p_filter->>'stage'))),eligible as(select s.*,r.campaign_id,r.participant_id,r.state run_state,v.instrument_id,v.version,i.title,i.stage,i.draft->>'area'area,
  (select count(*)from public.micro_research_responses a where a.session_id=s.id and a.value<>'null'::jsonb)answered,
  coalesce((select excluded from public.micro_research_exclusions e where e.session_id=s.id order by e.created_at desc,e.id desc limit 1),false)excluded
  from public.micro_research_sessions s join public.micro_research_runs r on r.id=s.run_id join public.micro_research_versions v on v.id=s.version_id join public.micro_research_instruments i on i.id=v.instrument_id
  where public.micro_research_campaign_can(r.campaign_id)
  and coalesce(s.started_at,r.started_at)>=coalesce((p_filter->>'from')::timestamptz,'-infinity')and coalesce(s.started_at,r.started_at)<=coalesce((p_filter->>'to')::timestamptz,'infinity')
  and(p_filter->>'instrumentId'is null or v.instrument_id=(p_filter->>'instrumentId')::uuid)and(p_filter->>'campaignId'is null or r.campaign_id=(p_filter->>'campaignId')::uuid)
  and(p_filter->>'versionId'is null or v.id=(p_filter->>'versionId')::uuid)and(p_filter->>'area'is null or i.draft->>'area'=p_filter->>'area')and(p_filter->>'stage'is null or i.stage=p_filter->>'stage')),
 totals as(select count(*)filter(where started_at is not null)started,count(*)filter(where status='completed')completed,count(*)filter(where status='abandoned')abandoned,count(*)filter(where status='created')not_started,count(*)filter(where status='withdrawn')withdrawn,
 count(*)filter(where status='completed'and not excluded and run_state<>'withdrawn')eligible_protocols,count(distinct participant_id)participants,
 avg(extract(epoch from(completed_at-started_at)))filter(where status='completed')average_seconds from eligible)
 select jsonb_build_object('totals',(select to_jsonb(t)||jsonb_build_object('completionRate',case when started>0 then completed::numeric/started*100 else null end)from totals t),
 'byVersion',coalesce((select jsonb_agg(to_jsonb(g))from(select instrument_id,version_id,version,title,count(*)applications,count(*)filter(where status='completed')completed from eligible group by instrument_id,version_id,version,title)g),'[]'),
 'timeline',coalesce((select jsonb_agg(to_jsonb(g)order by g.day)from(select date_trunc('day',started_at) AS "day",count(*)started,count(*)filter(where status='completed')completed from eligible where started_at is not null group by date_trunc('day',started_at))g),'[]'),
 'sessions',coalesce((select jsonb_agg(to_jsonb(g))from(select id,version_id,campaign_id,participant_id,status,revision,started_at,completed_at,answered,excluded from eligible order by coalesce(completed_at,started_at)desc nulls last limit 500)g),'[]'),
 'sessionsTruncated',(select count(*)>500 from eligible),
 'invitations',(select count(*)from public.micro_research_invitations n where n.campaign_id in(select id from scoped_campaigns)and n.created_at>=coalesce((p_filter->>'from')::timestamptz,'-infinity')and n.created_at<=coalesce((p_filter->>'to')::timestamptz,'infinity')),
 'openings',(select count(*)from public.micro_research_openings o where o.campaign_id in(select id from scoped_campaigns)and o.opened_at>=coalesce((p_filter->>'from')::timestamptz,'-infinity')and o.opened_at<=coalesce((p_filter->>'to')::timestamptz,'infinity')),
 'activeCampaigns',(select count(*)from scoped_campaigns c where c.status='active'and now()between c.opens_at and c.closes_at and c.closes_at>=coalesce((p_filter->>'from')::timestamptz,'-infinity')and c.opens_at<=coalesce((p_filter->>'to')::timestamptz,'infinity')))into result;
 return result;
end $$;

create function public.micro_research_public_links(p_post uuid default null,p_slug text default null)returns jsonb language plpgsql security definer set search_path='' as $$
begin
 if not public.micro_research_enabled()then return '[]';end if;
 if p_slug is not null then return coalesce((select jsonb_build_object('slug',i.public_slug,'summary',i.public_summary)from public.micro_research_instruments i where i.public_slug=p_slug and i.stage='published'),'{}');end if;
 return coalesce((select jsonb_agg(jsonb_build_object('name',c.name,'slug',c.slug,'objective',c.configuration->>'objective','synthetic',c.synthetic,'closesAt',c.closes_at))from public.micro_research_publications l join public.micro_research_campaigns c on c.id=l.campaign_id join public.blog_posts b on b.id=l.post_id
 where l.post_id=p_post and b.is_published and not b.is_archived and b.published_at<=now()and c.status='active'and c.configuration->>'modality'='open'and now()between c.opens_at and c.closes_at),'[]');
end $$;
revoke all on function public.micro_research_rate(text,integer,integer),public.micro_research_public(text,jsonb),public.micro_research_dataset(uuid,uuid,integer,integer,boolean,timestamptz,timestamptz),public.micro_research_metrics(jsonb),public.micro_research_public_links(uuid,text)from public,anon;
grant execute on function public.micro_research_rate(text,integer,integer),public.micro_research_public(text,jsonb)to service_role;
grant execute on function public.micro_research_dataset(uuid,uuid,integer,integer,boolean,timestamptz,timestamptz),public.micro_research_metrics(jsonb)to authenticated;
grant execute on function public.micro_research_public_links(uuid,text)to service_role;
notify pgrst,'reload schema';
commit;
