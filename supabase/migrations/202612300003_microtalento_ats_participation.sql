begin;
create function public.micro_ats_operator_active(p_workspace uuid,p_user uuid)returns boolean language sql stable security definer set search_path=''as $$
 select exists(select 1 from public.micro_profiles p where p.user_id=p_user and p.is_active)
 and exists(select 1 from public.micro_workspaces w join public.micro_memberships m on m.organization_id=w.organization_id where w.id=p_workspace and m.user_id=p_user and m.is_active and m.role in('professional','institution_admin')and(m.role='institution_admin'or exists(select 1 from public.micro_workspace_memberships wm where wm.workspace_id=w.id and wm.user_id=p_user)))
 and(exists(select 1 from public.microhub_admins where user_id=p_user and is_super_root)or(exists(select 1 from public.micro_user_access a where a.workspace_id=p_workspace and a.user_id=p_user and 'microtalento'=any(a.modules))and exists(select 1 from public.micro_ats_workspace_roles r where r.workspace_id=p_workspace and r.user_id=p_user and r.active and r.role in('administrator','recruiter','supervisor','commercial'))));
$$;
revoke all on function public.micro_ats_operator_active(uuid,uuid)from public,anon,authenticated;
grant execute on function public.micro_ats_operator_active(uuid,uuid)to service_role;
create function public.micro_ats_live(p_vacancy uuid)returns boolean language sql stable security definer set search_path=''as $$
 select exists(select 1 from public.micro_ats_vacancies v join public.micro_ats_clients c on c.id=v.client_id join public.micro_profiles p on p.user_id=v.owner_id where v.id=p_vacancy and p.is_active and public.micro_ats_operator_active(v.workspace_id,v.owner_id)
 and(exists(select 1 from public.microhub_admins where user_id=v.owner_id and is_super_root)or exists(select 1 from public.micro_ats_workspace_roles r where r.workspace_id=v.workspace_id and r.user_id=v.owner_id and r.active and r.role in('administrator','recruiter','supervisor')))
 and(c.owner_id=v.owner_id or exists(select 1 from public.micro_ats_members m where m.client_id=c.id and m.user_id=v.owner_id and m.active and m.role in('administrator','recruiter','supervisor')))
 and v.profile_state='confirmed'and v.profile_version_id is not null and v.link_enabled and v.link_expires>now()and v.status in('authorized','sourcing','selection','presentation','hiring','partially_filled')and public.micro_service_active((select organization_id from public.micro_workspaces where id=v.workspace_id),'microtalento',v.workspace_id)and exists(select 1 from public.micro_ats_settings where enabled)and exists(select 1 from public.micro_memberships m join public.micro_workspaces w on w.organization_id=m.organization_id where w.id=v.workspace_id and m.user_id=v.owner_id and m.is_active));
$$;
create function public.micro_ats_public_projection(p_profile jsonb,p_visibility jsonb)returns jsonb language sql immutable set search_path=''as $$
 select coalesce(jsonb_object_agg(key,value),'{}')from jsonb_each(p_profile)where key in('title','location','modality','objective','responsibilities','mustRequirements','desiredRequirements','candidateInformation')or(key in('company','grossSalary','netSalary','bonusConditions','legalBenefits','extraBenefits','schedule','workingDays','restDays','address','contractType','trialPeriod','travelFrequency')and p_visibility->>key='true');
$$;
create function public.micro_ats_public(p_action text,p_data jsonb)returns jsonb language plpgsql security definer set search_path=''as $$
declare v public.micro_ats_vacancies;a public.micro_ats_applications;p public.micro_ats_candidates;s public.sesiones_evaluacion;cfg public.micro_ats_settings;client public.micro_ats_clients;org uuid;candidate uuid;application uuid;battery uuid;session uuid;code text;access uuid;result jsonb;hits integer;definitions jsonb;selected jsonb;
begin
 if not exists(select 1 from public.micro_ats_settings where enabled)then raise exception 'Servicio no disponible'using errcode='42501';end if;
 if p_data is null or jsonb_typeof(p_data)<>'object'or octet_length(p_data::text)>40000 then raise exception 'Solicitud inválida';end if;
 if p_action='configuration' then select *into cfg from public.micro_ats_settings where id;return jsonb_build_object('notice',cfg.notice,'noticeVersion',cfg.notice_version,'contactEnabled',cfg.intake_workspace is not null and cfg.intake_owner is not null and public.micro_ats_operator_active(cfg.intake_workspace,cfg.intake_owner)and public.micro_service_active((select organization_id from public.micro_workspaces where id=cfg.intake_workspace),'microtalento',cfg.intake_workspace)and length(cfg.notice)>=30);end if;
 if p_action='listing' then return coalesce((select jsonb_agg(jsonb_build_object('slug',x.slug,'code',x.code,'title',x.title,'type',x.data->>'type','location',x.profile_draft->>'location','modality',x.profile_draft->>'modality','published',x.updated_at,'profile',public.micro_ats_public_projection(x.profile_draft,x.visibility)))from(select *from public.micro_ats_vacancies where public_enabled and public.micro_ats_live(id)order by updated_at desc limit 200)x),'[]');end if;
 if p_action='job' then
  select *into v from public.micro_ats_vacancies where ((p_data->>'tokenHash'is not null and link_hash=p_data->>'tokenHash')or(p_data->>'slug'is not null and slug=p_data->>'slug'and public_enabled))and public.micro_ats_live(id);
  if not found then raise exception 'Proceso no disponible'using errcode='42501';end if;
  select definition into definitions from public.micro_ats_template_versions where id=v.battery_version_id;
  return jsonb_build_object('slug',v.slug,'code',v.code,'title',v.title,'profile',public.micro_ats_public_projection(v.profile_draft,v.visibility),'notice',v.notice,'noticeVersion',v.notice_version,'evaluations',coalesce(definitions->'tests','[]'),'minutes',definitions->'minutes','hasAssessments',v.battery_id is not null);
 end if;
 if p_action in('apply','lead')then
  if coalesce(p_data->>'rateKey','')!~'^[a-f0-9]{64}$'then raise exception 'Falta control de frecuencia';end if;
  insert into public.micro_ats_rate(key,hits)values(p_data->>'rateKey',1)on conflict(key)do update set hits=case when public.micro_ats_rate.window_at<now()-interval '15 minutes'then 1 else public.micro_ats_rate.hits+1 end,window_at=case when public.micro_ats_rate.window_at<now()-interval '15 minutes'then now()else public.micro_ats_rate.window_at end returning public.micro_ats_rate.hits into hits;
  if hits>100 then raise exception 'Espera antes de reintentar'using errcode='53300';end if;
 end if;
 if p_action='lead' then
  select *into cfg from public.micro_ats_settings where id;
  if cfg.intake_workspace is null or cfg.intake_owner is null or not public.micro_ats_operator_active(cfg.intake_workspace,cfg.intake_owner)or not public.micro_service_active((select organization_id from public.micro_workspaces where id=cfg.intake_workspace),'microtalento',cfg.intake_workspace)or length(coalesce(cfg.notice,''))<30 or cfg.notice_version is null or (p_data->>'consent')::boolean is not true then raise exception 'El canal requiere configuración de privacidad'using errcode='42501';end if;
  if exists(select 1 from public.micro_ats_lead_requests where request_key=(p_data->>'requestKey')::uuid)then return jsonb_build_object('received',true);end if;
  insert into public.micro_ats_clients(workspace_id,owner_id,name,data)values(cfg.intake_workspace,cfg.intake_owner,p_data->>'company',jsonb_build_object('name',p_data->>'company','status','Prospecto','contacts',jsonb_build_array(jsonb_build_object('name',p_data->>'name','email',p_data->>'email','phone',p_data->>'phone')),'need',p_data->>'need','positions',p_data->'positions','positionType',p_data->>'positionType','consentVersion',cfg.notice_version,'consentAt',now()))returning id into candidate;
  insert into public.micro_ats_lead_requests(request_key,client_id)values((p_data->>'requestKey')::uuid,candidate);
  insert into public.micro_ats_events(client_id,entity_id,action,details)values(candidate,candidate,'lead.received','{}');return jsonb_build_object('received',true);
 end if;
 if p_action='apply' then
  select *into v from public.micro_ats_vacancies where link_hash=p_data->>'tokenHash'for update;
  if not found or not public.micro_ats_live(v.id)then raise exception 'Proceso no disponible'using errcode='42501';end if;
  if (p_data->>'consent')::boolean is not true or (p_data->>'adult')::boolean is not true or coalesce(p_data->>'recoveryHash','')!~'^[a-f0-9]{64}$'or length(coalesce(p_data->>'name',''))not between 2 and 240 or length(coalesce(p_data->>'contact',''))not between 5 and 254 then raise exception 'Consentimiento o datos inválidos';end if;
  select *into a from public.micro_ats_applications where request_key=(p_data->>'requestKey')::uuid;
  if a.id is not null then
   select *into p from public.micro_ats_candidates where id=a.candidate_id;
   if a.vacancy_id<>v.id or a.recovery_hash<>p_data->>'recoveryHash'or p.name<>p_data->>'name'or p.contact<>p_data->>'contact'then raise exception 'La referencia de solicitud ya fue utilizada'using errcode='40001';end if;
  else
   select *into client from public.micro_ats_clients where id=v.client_id;select organization_id into org from public.micro_workspaces where id=v.workspace_id;
   insert into public.micro_ats_candidates(workspace_id,name,contact,contact_type)values(v.workspace_id,p_data->>'name',p_data->>'contact',p_data->>'contactType')returning id into candidate;
   if v.battery_id is not null then
    select definition into definitions from public.micro_ats_template_versions where id=v.battery_version_id;
    select coalesce(jsonb_agg(x order by ord),'[]')into selected from jsonb_array_elements(definitions->'tests')with ordinality elements(x,ord) where coalesce((x->>'required')::boolean,true)or exists(select 1 from jsonb_array_elements_text(coalesce(p_data->'optional','[]'))o where o=x->>'testId');
    if jsonb_array_length(selected)>0 then
     if selected=definitions->'tests'then battery:=v.battery_id;else insert into public.baterias(reclutador_id,organization_id,workspace_id,nombre,clasificacion_puesto,pruebas,tiempo_total_min)values(v.owner_id,org,v.workspace_id,v.code||' · Variante individual','custom',selected,(definitions->>'minutes')::integer)returning id into battery;end if;
     code:='ATS-'||upper(substr(replace(gen_random_uuid()::text,'-',''),1,24));access:=gen_random_uuid();
     insert into public.sesiones_evaluacion(codigo,bateria_id,reclutador_id,organization_id,workspace_id,access_token)values(code,battery,v.owner_id,org,v.workspace_id,access)returning id into session;
    end if;
   end if;
   insert into public.micro_ats_applications(workspace_id,client_id,vacancy_id,candidate_id,profile_version_id,session_id,recovery_hash,request_key,consent_version)values(v.workspace_id,v.client_id,v.id,candidate,v.profile_version_id,session,p_data->>'recoveryHash',(p_data->>'requestKey')::uuid,v.notice_version)returning *into a;
   insert into public.micro_ats_events(client_id,entity_id,action,details)values(v.client_id,a.id,'application.received',jsonb_build_object('profile_version_id',v.profile_version_id,'battery_version_id',v.battery_version_id));
  end if;
 elsif p_action='resume' then
  select *into a from public.micro_ats_applications where recovery_hash=p_data->>'recoveryHash';if not found then raise exception 'Acceso privado no reconocido'using errcode='42501';end if;
 else raise exception 'Acción no disponible';end if;
 select *into s from public.sesiones_evaluacion where id=a.session_id;
 return jsonb_build_object('received',true,'applicationId',a.id,'stage',a.stage,'hasAssessments',a.session_id is not null,'legacy',case when s.id is null then null else jsonb_build_object('code',s.codigo,'access',s.access_token,'resume',s.reanudacion_token,'status',s.estado,'completedAt',s.finalizado_en)end);
end $$;
revoke all on function public.micro_ats_live(uuid),public.micro_ats_public_projection(jsonb,jsonb),public.micro_ats_public(text,jsonb)from public,anon,authenticated;
grant execute on function public.micro_ats_live(uuid),public.micro_ats_public_projection(jsonb,jsonb),public.micro_ats_public(text,jsonb)to service_role;
notify pgrst,'reload schema';
commit;
