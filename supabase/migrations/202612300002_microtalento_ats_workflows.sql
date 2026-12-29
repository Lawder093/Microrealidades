begin;
create function public.micro_ats_command(p_workspace uuid,p_action text,p_data jsonb)returns jsonb language plpgsql security definer set search_path=''as $$
declare c public.micro_ats_clients;v public.micro_ats_vacancies;a public.micro_ats_applications;t public.micro_ats_templates;r public.micro_ats_records;entity uuid;client uuid;expected integer;next_revision integer;definition jsonb;version_id uuid;battery uuid;org uuid;filled integer;result jsonb;channel text;role_name text;safe jsonb;v_visibility jsonb;
begin
 if not public.micro_identity_active() or not public.micro_can_workspace(p_workspace,'microtalento') then raise exception 'Espacio no autorizado'using errcode='42501';end if;
 if p_data is null or jsonb_typeof(p_data)<>'object' or octet_length(p_data::text)>350000 then raise exception 'Solicitud inválida';end if;
 select organization_id into org from public.micro_workspaces where id=p_workspace;
 if p_action='settings.save' then
  if not public.micro_is_root() then raise exception 'Configuración reservada a MicroAdmin'using errcode='42501';end if;
  update public.micro_ats_settings set enabled=coalesce((p_data->>'enabled')::boolean,false),intake_workspace=p_workspace,intake_owner=auth.uid(),notice=p_data->>'notice',notice_version=p_data->>'noticeVersion',updated_at=now()where id;
  perform public.micro_audit('ats.settings',org,p_workspace::text,'{}');return jsonb_build_object('ok',true);
 end if;
 if not exists(select 1 from public.micro_ats_settings where enabled) then raise exception 'Agencia no activada'using errcode='42501';end if;
 if p_action='workspace.role.set' then
  if not public.micro_ats_workspace_can(p_workspace,'manage')then raise exception 'Roles de agencia no autorizados'using errcode='42501';end if;
  if (p_data->>'userId')::uuid=auth.uid()and not public.micro_is_root()then raise exception 'Tus permisos requieren otro administrador'using errcode='42501';end if;
  if not exists(select 1 from public.micro_memberships m join public.micro_workspace_memberships wm on wm.user_id=m.user_id where m.organization_id=org and m.is_active and wm.workspace_id=p_workspace and m.user_id=(p_data->>'userId')::uuid)then raise exception 'Asigna primero la membresía del espacio en MicroAdmin';end if;
  insert into public.micro_ats_workspace_roles(workspace_id,user_id,role,active,granted_by)values(p_workspace,(p_data->>'userId')::uuid,p_data->>'role',coalesce((p_data->>'active')::boolean,true),auth.uid())on conflict(workspace_id,user_id,role)do update set active=excluded.active,granted_by=excluded.granted_by;entity:=(p_data->>'userId')::uuid;
 elsif p_action='client.create' then
  if not public.micro_ats_workspace_can(p_workspace,'create_client')then raise exception 'Tu rol no permite crear clientes'using errcode='42501';end if;
  insert into public.micro_ats_clients(workspace_id,owner_id,name,data)values(p_workspace,auth.uid(),p_data->>'name',p_data)returning id into entity;client:=entity;
  insert into public.reclutadores(id,nombre,email)select u.id,coalesce(p.display_name,u.email),u.email from auth.users u join public.micro_profiles p on p.user_id=u.id where u.id=auth.uid()on conflict(id)do nothing;
 elsif p_action like 'template.%' then
  if not public.micro_ats_workspace_can(p_workspace,'templates')then raise exception 'Plantillas no autorizadas'using errcode='42501';end if;
  if p_data->>'id' is not null then select * into t from public.micro_ats_templates where id=(p_data->>'id')::uuid and workspace_id=p_workspace and owner_id=auth.uid()for update;if not found then raise exception 'Plantilla no disponible'using errcode='42501';end if;end if;
  if p_action='template.archive' then update public.micro_ats_templates set archived=coalesce((p_data->>'archived')::boolean,true) where id=t.id;entity:=t.id;
  elsif p_action='template.save' then
   definition:=p_data->'definition';if jsonb_typeof(definition) is distinct from 'object' or octet_length(definition::text)>250000 or length(coalesce(p_data->>'reason',''))<3 then raise exception 'Definición o motivo inválidos';end if;
   if coalesce(t.kind,p_data->>'kind')='battery' and (jsonb_typeof(definition->'tests') is distinct from 'array' or jsonb_array_length(definition->'tests')not between 1 and 8 or (definition->>'minutes')::integer not between 1 and 240 or exists(select 1 from jsonb_array_elements(definition->'tests')x where x->>'testId'not in('clinical-cleaver_disc','clinical-dieciseis_factores','clinical-personalidad_trabajo','clinical-etica_profesionalismo_v2','clinical-habilidades_conocimientos_v2','clinical-relacion_terapeutica_v2','clinical-conocimientos_autismo_v2','clinical-liderazgo_coordinacion_v2')) or (select count(distinct x->>'testId')from jsonb_array_elements(definition->'tests')x)<>jsonb_array_length(definition->'tests'))then raise exception 'Batería o versión no autorizadas';end if;
   if t.id is null then insert into public.micro_ats_templates(workspace_id,owner_id,kind,name,shared)values(p_workspace,auth.uid(),p_data->>'kind',p_data->>'name',coalesce((p_data->>'shared')::boolean,false))returning *into t;next_revision:=1;
   else if (p_data->>'expected')::integer is distinct from t.current_revision then raise exception 'Otra revisión se guardó primero'using errcode='40001';end if;next_revision:=t.current_revision+1;update public.micro_ats_templates set name=p_data->>'name',shared=coalesce((p_data->>'shared')::boolean,false),current_revision=next_revision where id=t.id;end if;
   insert into public.micro_ats_template_versions(template_id,revision,definition,reason,created_by)values(t.id,next_revision,definition,p_data->>'reason',auth.uid())returning id into version_id;entity:=t.id;result:=jsonb_build_object('id',entity,'revision',next_revision,'versionId',version_id);
  else raise exception 'Acción de plantilla no disponible';end if;
 else
  client:=(p_data->>'clientId')::uuid;
  select *into c from public.micro_ats_clients where id=client and workspace_id=p_workspace;if not found then raise exception 'Cliente no disponible'using errcode='42501';end if;
  if p_action='client.save' then
   if not public.micro_ats_can(client,'crm')then raise exception 'CRM no autorizado'using errcode='42501';end if;
   update public.micro_ats_clients set name=p_data->'data'->>'name',data=micro_ats_clients.data||(p_data->'data'),revision=revision+1,updated_at=now()where id=client and revision=(p_data->>'expected')::integer returning id into entity;if not found then raise exception 'Conflicto de revisión'using errcode='40001';end if;
  elsif p_action='member.set' then
   if not public.micro_ats_can(client,'manage')and not public.micro_ats_workspace_can(p_workspace,'manage')then raise exception 'Colaboración no autorizada'using errcode='42501';end if;
   if (p_data->>'userId')::uuid=c.owner_id then raise exception 'No modificar las facultades del titular';end if;
   if not exists(select 1 from public.micro_workspace_memberships wm join public.micro_memberships m on m.user_id=wm.user_id and m.organization_id=org and m.is_active where wm.workspace_id=p_workspace and wm.user_id=(p_data->>'userId')::uuid)then raise exception 'Asigna primero Micro ID y membresía en MicroAdmin';end if;
   insert into public.micro_ats_members(client_id,user_id,role,active,granted_by)values(client,(p_data->>'userId')::uuid,p_data->>'role',coalesce((p_data->>'active')::boolean,true),auth.uid())on conflict(client_id,user_id)do update set role=excluded.role,active=excluded.active,granted_by=excluded.granted_by;entity:=client;
  elsif p_action='vacancy.create' then
   if not public.micro_ats_can(client,'profiles')then raise exception 'Perfiles no autorizados'using errcode='42501';end if;
   insert into public.micro_ats_vacancies(client_id,workspace_id,owner_id,title,positions,data,profile_draft)values(client,p_workspace,auth.uid(),p_data->>'title',(p_data->>'positions')::integer,p_data,jsonb_build_object('company',c.name,'contact',coalesce(c.data->'contacts'->0->>'name',''),'contactRole',coalesce(c.data->'contacts'->0->>'role',''),'contactEmail',coalesce(c.data->'contacts'->0->>'email',''),'contactPhone',coalesce(c.data->'contacts'->0->>'phone',''),'title',p_data->>'title','positions',(p_data->>'positions')::integer,'location',p_data->>'location','modality',p_data->>'modality'))returning id into entity;
  elsif p_action like 'vacancy.%' or p_action like 'profile.%' then
   if not public.micro_ats_can(client,'profiles')then raise exception 'Perfil no autorizado'using errcode='42501';end if;
   select *into v from public.micro_ats_vacancies where id=(p_data->>'id')::uuid and client_id=client and workspace_id=p_workspace for update;if not found then raise exception 'Vacante no disponible'using errcode='42501';end if;entity:=v.id;
   if p_action='profile.save' then
    if v.last_write_key=(p_data->>'requestKey')::uuid then if v.last_write_data is distinct from p_data->'definition'then raise exception 'La referencia de guardado ya se utilizó';end if;return jsonb_build_object('id',v.id,'revision',v.revision,'replayed',true);end if;
    if (p_data->>'expected')::integer is distinct from v.revision then raise exception 'Otra revisión se guardó primero; conserva tu borrador'using errcode='40001';end if;
    definition:=p_data->'definition';if jsonb_typeof(definition)is distinct from 'object'or octet_length(definition::text)>250000 then raise exception 'Perfil inválido';end if;
    update public.micro_ats_vacancies set profile_draft=definition,profile_state=case when profile_version_id is null then 'draft'else 'needs_confirmation'end,revision=revision+1,last_write_key=(p_data->>'requestKey')::uuid,last_write_data=definition,public_enabled=false,link_enabled=false,updated_at=now()where id=v.id returning revision into next_revision;result:=jsonb_build_object('id',v.id,'revision',next_revision);
   elsif p_action='profile.confirm' then
    if (p_data->>'expected')::integer is distinct from v.revision then raise exception 'Recarga el perfil antes de confirmar'using errcode='40001';end if;
    if length(coalesce(v.profile_draft->>'title',''))<3 or length(coalesce(v.profile_draft->>'objective',''))<3 or (v.profile_draft->>'positions')::integer not between 1 and 10000 then raise exception 'Completa los datos esenciales del perfil';end if;
    definition:=p_data->'evidence';if coalesce(definition->>'channel','')not in('Correo','Reunión','Documento','Otro canal autorizado')or length(coalesce(definition->>'reference',''))<5 or coalesce(definition->>'receivedAt','')=''then raise exception 'Registra la evidencia de confirmación recibida';end if;
    select coalesce(max(revision),0)+1 into next_revision from public.micro_ats_profile_versions where vacancy_id=v.id;
    insert into public.micro_ats_profile_versions(vacancy_id,revision,definition,confirmation_evidence,recorded_by)values(v.id,next_revision,v.profile_draft,definition,auth.uid())returning id into version_id;
    if (select count(*)from public.micro_ats_hires where vacancy_id=v.id)>(v.profile_draft->>'positions')::integer then raise exception 'Las posiciones son menores a las contrataciones registradas';end if;
    update public.micro_ats_vacancies set profile_version_id=version_id,profile_state='confirmed',title=v.profile_draft->>'title',positions=(v.profile_draft->>'positions')::integer,revision=revision+1,updated_at=now()where id=v.id;result:=jsonb_build_object('id',v.id,'versionId',version_id,'revision',v.revision+1);
   elsif p_action='vacancy.status' then update public.micro_ats_vacancies set status=p_data->>'status',revision=revision+1,updated_at=now()where id=v.id;
   elsif p_action='vacancy.stages' then
    if v.revision is distinct from(p_data->>'expected')::integer then raise exception 'Otra revisión se guardó primero'using errcode='40001';end if;
    definition:=p_data->'stages';
    if jsonb_typeof(definition)is distinct from 'array'or jsonb_array_length(definition)not between 2 and 30 or exists(select 1 from jsonb_array_elements_text(definition)x where length(btrim(x))not between 1 and 240)or(select count(distinct x)from jsonb_array_elements_text(definition)x)<>jsonb_array_length(definition)then raise exception 'Configura de dos a treinta etapas únicas';end if;
    if exists(select 1 from public.micro_ats_applications ap where ap.vacancy_id=v.id and not exists(select 1 from jsonb_array_elements_text(definition)x where x=ap.stage))then raise exception 'Conserva las etapas que tienen postulaciones';end if;
    insert into public.micro_ats_events(client_id,entity_id,action,actor_id,details)values(client,v.id,'vacancy.stages.previous',auth.uid(),jsonb_build_object('stages',v.data->'stages'));
    update public.micro_ats_vacancies set data=data||jsonb_build_object('stages',definition),revision=revision+1,updated_at=now()where id=v.id;
   elsif p_action='vacancy.battery' then
    select tv.definition,tv.id into definition,version_id from public.micro_ats_template_versions tv join public.micro_ats_templates tt on tt.id=tv.template_id where tv.id=(p_data->>'versionId')::uuid and tt.workspace_id=p_workspace and tt.kind='battery'and not tt.archived and public.micro_ats_template_can(tt.id);if not found then raise exception 'Versión de batería no disponible'using errcode='42501';end if;
    insert into public.baterias(reclutador_id,organization_id,workspace_id,nombre,clasificacion_puesto,pruebas,tiempo_total_min)values(v.owner_id,org,p_workspace,v.code||' · '||v.title,'custom',definition->'tests',(definition->>'minutes')::integer)returning id into battery;
    update public.micro_ats_vacancies set battery_id=battery,battery_version_id=version_id,revision=revision+1,updated_at=now()where id=v.id;
   elsif p_action='vacancy.publish' then
    if v.profile_state<>'confirmed'or v.status not in('authorized','sourcing','selection','presentation','hiring','partially_filled')then raise exception 'Confirma el perfil y autoriza la vacante antes de publicarla';end if;
    v_visibility:=coalesce(p_data->'visibility','{}');
    select coalesce(jsonb_object_agg(key,value),'{}')into safe from jsonb_each(v.profile_draft)where key in('title','location','modality','objective','responsibilities','mustRequirements','desiredRequirements','candidateInformation')or(key in('company','grossSalary','netSalary','bonusConditions','legalBenefits','extraBenefits','schedule','workingDays','restDays','address','contractType','trialPeriod','travelFrequency')and v_visibility->>key='true');
    update public.micro_ats_vacancies set public_enabled=coalesce((p_data->>'enabled')::boolean,false),visibility=v_visibility,public_data=safe,updated_at=now()where id=v.id;
   elsif p_action='vacancy.link' then
    if v.profile_state<>'confirmed'or v.status not in('authorized','sourcing','selection','presentation','hiring','partially_filled')then raise exception 'Confirma y autoriza el perfil antes de abrir postulaciones';end if;
    if (p_data->>'enabled')::boolean and (length(coalesce(p_data->>'notice',''))<30 or length(coalesce(p_data->>'noticeVersion',''))<1 or (p_data->>'expires')::timestamptz<=now() or (p_data->>'expires')::timestamptz>now()+interval '180 days')then raise exception 'Configura aviso versionado y vigencia de hasta 180 días';end if;
    update public.micro_ats_vacancies set link_hash=coalesce(p_data->>'tokenHash',link_hash),link_secret=coalesce(p_data->>'tokenSecret',link_secret),link_enabled=coalesce((p_data->>'enabled')::boolean,false),link_expires=(p_data->>'expires')::timestamptz,notice=p_data->>'notice',notice_version=p_data->>'noticeVersion',updated_at=now()where id=v.id;
   else raise exception 'Acción de vacante no disponible';end if;
  elsif p_action='application.move' then
   if not public.micro_ats_can(client,'people')then raise exception 'Candidaturas no autorizadas'using errcode='42501';end if;
   select *into a from public.micro_ats_applications where id=(p_data->>'id')::uuid and client_id=client for update;if not found then raise exception 'Postulación no disponible'using errcode='42501';end if;
   if (p_data->>'expected')::integer is distinct from a.revision then raise exception 'Otra persona actualizó esta candidatura'using errcode='40001';end if;
   select *into v from public.micro_ats_vacancies where id=a.vacancy_id;
   if not exists(select 1 from jsonb_array_elements_text(v.data->'stages')stage where stage=p_data->>'stage')then raise exception 'Etapa no configurada';end if;
   update public.micro_ats_applications set stage=p_data->>'stage',revision=revision+1,updated_at=now()where id=a.id;entity:=a.id;
   insert into public.micro_ats_events(client_id,entity_id,action,actor_id,details)values(client,a.id,'application.stage',auth.uid(),jsonb_build_object('from',a.stage,'to',p_data->>'stage','note',left(coalesce(p_data->>'note',''),2000)));result:=jsonb_build_object('id',a.id,'revision',a.revision+1);
  elsif p_action='record.save' then
   role_name:=case when p_data->>'kind'in('quote','content')then 'commercial'else 'records'end;
   if not public.micro_ats_can(client,role_name)then raise exception 'Registro no autorizado'using errcode='42501';end if;
   if p_data->>'kind'='reference'and coalesce((p_data->'data'->>'consent')::boolean,false) is not true then raise exception 'Registra la autorización para verificar referencias';end if;
   if p_data->>'id'is null then insert into public.micro_ats_records(client_id,vacancy_id,application_id,profile_version_id,kind,data,created_by)values(client,nullif(p_data->>'vacancyId','')::uuid,nullif(p_data->>'applicationId','')::uuid,coalesce((select ap.profile_version_id from public.micro_ats_applications ap where ap.id=nullif(p_data->>'applicationId','')::uuid and ap.client_id=client),(select vv.profile_version_id from public.micro_ats_vacancies vv where vv.id=nullif(p_data->>'vacancyId','')::uuid and vv.client_id=client)),p_data->>'kind',p_data->'data',auth.uid())returning id into entity;
   else select *into r from public.micro_ats_records where id=(p_data->>'id')::uuid and client_id=client for update;if not found or r.kind<>p_data->>'kind'then raise exception 'Registro no disponible';end if;if r.revision is distinct from (p_data->>'expected')::integer then raise exception 'Conflicto de revisión'using errcode='40001';end if;insert into public.micro_ats_events(client_id,entity_id,action,actor_id,details)values(client,r.id,'record.previous',auth.uid(),jsonb_build_object('revision',r.revision,'kind',r.kind,'data',r.data));update public.micro_ats_records set data=(p_data->'data')||case when r.kind='presentation'and p_data->'candidateIds'is null then jsonb_build_object('candidates',coalesce(r.data->'candidates','[]'))else '{}'::jsonb end,shared_with_client=false,revision=revision+1,updated_at=now()where id=r.id;entity:=r.id;end if;
  if p_data->>'kind'='presentation'and p_data->'candidateIds'is not null then
    if jsonb_typeof(p_data->'candidateIds')is distinct from 'array'or jsonb_array_length(p_data->'candidateIds')not between 1 and 100 then raise exception 'Selecciona entre una y cien postulaciones';end if;
    if exists(select 1 from jsonb_array_elements_text(p_data->'candidateIds')x where not exists(select 1 from public.micro_ats_applications ap where ap.id=x::uuid and ap.client_id=client and (nullif(p_data->>'vacancyId','')is null or ap.vacancy_id=(p_data->>'vacancyId')::uuid)))then raise exception 'Una postulación no pertenece a este proceso'using errcode='42501';end if;
    select jsonb_agg(jsonb_build_object('applicationId',ap.id,'name',cp.name,'profileVersion',ap.profile_version_id))into safe from public.micro_ats_applications ap join public.micro_ats_candidates cp on cp.id=ap.candidate_id where ap.id in(select x::uuid from jsonb_array_elements_text(p_data->'candidateIds')x)and ap.client_id=client;
    update public.micro_ats_records set data=data||jsonb_build_object('candidates',safe),shared_with_client=false where id=entity;
   end if;
  elsif p_action='record.share' then
   if not public.micro_ats_can(client,'manage')then raise exception 'No puedes autorizar esta entrega'using errcode='42501';end if;
   update public.micro_ats_records set shared_with_client=coalesce((p_data->>'shared')::boolean,false)where id=(p_data->>'id')::uuid and client_id=client and kind='presentation'returning id into entity;if not found then raise exception 'Presentación no disponible';end if;
  elsif p_action='hire.create' then
   if not public.micro_ats_can(client,'hire')then raise exception 'Contrataciones no autorizadas'using errcode='42501';end if;
   select *into a from public.micro_ats_applications where id=(p_data->>'applicationId')::uuid and client_id=client for update;if not found then raise exception 'Postulación no disponible';end if;
   select *into v from public.micro_ats_vacancies where id=a.vacancy_id for update;
   select count(*)into filled from public.micro_ats_hires where vacancy_id=v.id;if filled>=v.positions then raise exception 'Ya se cubrieron las posiciones solicitadas';end if;
   if length(coalesce(p_data->>'conditions',''))<10 then raise exception 'Documenta condiciones y confirmación humana';end if;
   insert into public.micro_ats_hires(client_id,application_id,vacancy_id,starts_at,guarantee_ends,conditions,replacement_for,created_by)values(client,a.id,v.id,(p_data->>'startsAt')::date,nullif(p_data->>'guaranteeEnds','')::date,p_data->>'conditions',nullif(p_data->>'replacementFor','')::uuid,auth.uid())returning id into entity;
   update public.micro_ats_applications set stage='Contratado',revision=revision+1,updated_at=now()where id=a.id;
   update public.micro_ats_vacancies set status=case when filled+1=positions then 'filled'else 'partially_filled'end,updated_at=now()where id=v.id;
  elsif p_action='hire.status' then if not public.micro_ats_can(client,'hire')then raise exception 'Seguimiento no autorizado'using errcode='42501';end if;update public.micro_ats_hires set status=p_data->>'status'where id=(p_data->>'id')::uuid and client_id=client returning id into entity;
  else raise exception 'Acción no disponible';end if;
 end if;
 if client is not null then insert into public.micro_ats_events(client_id,entity_id,action,actor_id,details)values(client,entity,p_action,auth.uid(),jsonb_build_object('revision',next_revision));end if;
 perform public.micro_audit('ats.'||p_action,org,entity::text,jsonb_build_object('client_id',client));
 return coalesce(result,jsonb_build_object('id',entity,'ok',true));
end $$;
create function public.micro_ats_snapshot(p_workspace uuid,p_client uuid default null,p_vacancy uuid default null)returns jsonb language plpgsql set search_path=''as $$declare result jsonb;begin
 if not public.micro_can_workspace(p_workspace,'microtalento')then raise exception 'Espacio no habilitado'using errcode='42501';end if;
 select jsonb_build_object(
 'clients',coalesce((select jsonb_agg(to_jsonb(x))from(select *from public.micro_ats_clients where workspace_id=p_workspace and (p_client is null or id=p_client)order by updated_at desc limit 500)x),'[]'),
 'vacancies',coalesce((select jsonb_agg(to_jsonb(x)-'link_hash'-'link_secret'-'last_write_data')from(select *from public.micro_ats_vacancies where workspace_id=p_workspace and (p_client is null or client_id=p_client)and(p_vacancy is null or id=p_vacancy)order by created_at desc limit 500)x),'[]'),
 'profiles',coalesce((select jsonb_agg(to_jsonb(x))from(select p.*from public.micro_ats_profile_versions p join public.micro_ats_vacancies v on v.id=p.vacancy_id where v.workspace_id=p_workspace and(p_client is null or v.client_id=p_client)and(p_vacancy is null or v.id=p_vacancy)order by p.created_at desc limit 500)x),'[]'),
 'templates',coalesce((select jsonb_agg(to_jsonb(t)||jsonb_build_object('versions',(select jsonb_agg(to_jsonb(tv)order by tv.revision desc)from public.micro_ats_template_versions tv where tv.template_id=t.id)))from public.micro_ats_templates t where workspace_id=p_workspace),'[]'),
 'applications',coalesce((select jsonb_agg(to_jsonb(x)-'recovery_hash'-'request_key')from(select *from public.micro_ats_applications where workspace_id=p_workspace and(p_client is null or client_id=p_client)and(p_vacancy is null or vacancy_id=p_vacancy)order by created_at desc limit 500)x),'[]'),
 'candidates',coalesce((select jsonb_agg(to_jsonb(x))from(select *from public.micro_ats_candidates p where workspace_id=p_workspace and exists(select 1 from public.micro_ats_applications a where a.candidate_id=p.id and(p_client is null or a.client_id=p_client)and(p_vacancy is null or a.vacancy_id=p_vacancy))order by created_at desc limit 500)x),'[]'),
 'records',coalesce((select jsonb_agg(to_jsonb(x))from(select r.*from public.micro_ats_records r join public.micro_ats_clients c on c.id=r.client_id where c.workspace_id=p_workspace and(p_client is null or r.client_id=p_client)and(p_vacancy is null or r.vacancy_id=p_vacancy)order by r.updated_at desc limit 500)x),'[]'),
 'hires',coalesce((select jsonb_agg(to_jsonb(x))from(select h.*from public.micro_ats_hires h join public.micro_ats_clients c on c.id=h.client_id where c.workspace_id=p_workspace and(p_client is null or h.client_id=p_client)and(p_vacancy is null or h.vacancy_id=p_vacancy))x),'[]'),
 'events',coalesce((select jsonb_agg(to_jsonb(x))from(select e.*from public.micro_ats_events e join public.micro_ats_clients c on c.id=e.client_id where c.workspace_id=p_workspace and(p_client is null or e.client_id=p_client)order by e.created_at desc limit 100)x),'[]'),
 'members',coalesce((select jsonb_agg(to_jsonb(m))from public.micro_ats_members m join public.micro_ats_clients c on c.id=m.client_id where c.workspace_id=p_workspace and(p_client is null or c.id=p_client)),'[]'),
 'workspaceRoles',coalesce((select jsonb_agg(to_jsonb(m))from public.micro_ats_workspace_roles m where workspace_id=p_workspace),'[]'),
 'settings',(select to_jsonb(s)from public.micro_ats_settings s),
 'metrics',jsonb_build_object(
 'clients',(select count(*)from public.micro_ats_clients where workspace_id=p_workspace and(p_client is null or id=p_client)),
 'vacancies',(select count(*)from public.micro_ats_vacancies where workspace_id=p_workspace and(p_client is null or client_id=p_client)),
 'openVacancies',(select count(*)from public.micro_ats_vacancies where workspace_id=p_workspace and status in('authorized','sourcing','selection','presentation','hiring','partially_filled')and(p_client is null or client_id=p_client)),
 'positions',(select coalesce(sum(positions),0)from public.micro_ats_vacancies where workspace_id=p_workspace and(p_client is null or client_id=p_client)and(p_vacancy is null or id=p_vacancy)),
 'applications',(select count(*)from public.micro_ats_applications where workspace_id=p_workspace and(p_client is null or client_id=p_client)and(p_vacancy is null or vacancy_id=p_vacancy)),
 'hires',(select count(*)from public.micro_ats_hires h join public.micro_ats_vacancies v on v.id=h.vacancy_id where v.workspace_id=p_workspace and(p_client is null or h.client_id=p_client)and(p_vacancy is null or h.vacancy_id=p_vacancy)),
 'scheduledInterviews',(select count(*)from public.micro_ats_records r join public.micro_ats_clients c on c.id=r.client_id where c.workspace_id=p_workspace and r.kind='interview'and r.data->>'status'='Programada'and(p_client is null or r.client_id=p_client)),
 'activeGuarantees',(select count(*)from public.micro_ats_hires h join public.micro_ats_clients c on c.id=h.client_id where c.workspace_id=p_workspace and h.guarantee_ends>=current_date and(p_client is null or h.client_id=p_client)),
 'pendingActivities',(select count(*)from public.micro_ats_records r join public.micro_ats_clients c on c.id=r.client_id where c.workspace_id=p_workspace and r.kind='activity'and r.data->>'status'<>'Completada'and(p_client is null or r.client_id=p_client))))into result;
 return result||jsonb_build_object('limitedTo',500);
end $$;
revoke all on function public.micro_ats_command(uuid,text,jsonb),public.micro_ats_snapshot(uuid,uuid,uuid)from public,anon,authenticated;
grant execute on function public.micro_ats_command(uuid,text,jsonb),public.micro_ats_snapshot(uuid,uuid,uuid)to authenticated;
notify pgrst,'reload schema';
commit;
