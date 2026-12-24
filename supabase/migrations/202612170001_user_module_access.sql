-- Asignaciones individuales. No modifica baterías, aplicaciones, respuestas ni PDF.
begin;
create table public.micro_user_access (
 workspace_id uuid not null references public.micro_workspaces(id),
 user_id uuid not null references auth.users(id),
 modules text[] not null default '{}', tools text[] not null default '{}',
 updated_by uuid references auth.users(id), updated_at timestamptz not null default now(),
 primary key(workspace_id,user_id),
 check(cardinality(modules)<=40 and array_position(modules,null) is null),
 check(tools <@ array['microtalento.laboratory']::text[] and array_position(tools,null) is null)
);
alter table public.micro_user_access enable row level security;
revoke all on public.micro_user_access from public,anon,authenticated;
grant select on public.micro_user_access to authenticated;
grant all on public.micro_user_access to service_role;
create policy access_scoped_read on public.micro_user_access for select to authenticated
 using(public.micro_identity_active() and (user_id=auth.uid() or public.micro_is_root() or exists(
  select 1 from public.micro_workspaces w where w.id=workspace_id and public.micro_is_org_admin(w.organization_id))));

-- Conserva las asignaciones institucionales anteriores, incluso si el servicio
-- está suspendido: su vigencia se sigue comprobando al acceder. No concede Laboratorio.
insert into public.micro_user_access(workspace_id,user_id,modules)
select w.id,m.user_id,array(select distinct cm.module_id from public.micro_contracts c
 join public.micro_contract_modules cm on cm.contract_id=c.id where c.organization_id=w.organization_id)
from public.micro_workspaces w join public.micro_memberships m on m.organization_id=w.organization_id
where m.role in ('professional','institution_admin') and (m.role='institution_admin' or exists(
 select 1 from public.micro_workspace_memberships wm where wm.workspace_id=w.id and wm.user_id=m.user_id));

create function public.micro_workspace_service(p_workspace uuid,p_module text) returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.micro_workspaces w where w.id=p_workspace and w.is_active
 and public.micro_has_module(w.organization_id,p_module) and (public.micro_is_org_admin(w.organization_id)
 or exists(select 1 from public.micro_workspace_memberships wm where wm.workspace_id=w.id and wm.user_id=auth.uid())));
$$;
create or replace function public.micro_can_workspace(p_workspace uuid,p_module text) returns boolean
language sql stable security definer set search_path='' as $$
 select public.micro_workspace_service(p_workspace,p_module) and (public.micro_is_root() or exists(
  select 1 from public.micro_user_access a where a.workspace_id=p_workspace and a.user_id=auth.uid() and p_module=any(a.modules)));
$$;
create function public.micro_can_tool(p_workspace uuid,p_module text,p_tool text) returns boolean
language sql stable security definer set search_path='' as $$
 select p_module='microtalento' and p_tool='laboratory' and (public.micro_is_root() or (
  public.micro_workspace_service(p_workspace,p_module) and exists(select 1 from public.micro_user_access a
  where a.workspace_id=p_workspace and a.user_id=auth.uid() and 'microtalento.laboratory'=any(a.tools))));
$$;
drop policy micro_module_read on public.micro_modules;
create policy micro_module_read on public.micro_modules for select to authenticated using(
 public.micro_identity_active() and (public.micro_is_root() or exists(select 1 from public.micro_workspaces w
 where public.micro_can_workspace(w.id,micro_modules.id) or public.micro_can_tool(w.id,micro_modules.id,'laboratory'))));

create function public.micro_access_set(p_workspace uuid,p_user uuid,p_modules text[],p_tools text[] default '{}') returns jsonb
language plpgsql security definer set search_path='' as $$
declare org uuid; root_access boolean:=public.micro_is_root(); old_tools text[];
begin
 select organization_id into org from public.micro_workspaces where id=p_workspace;
 if not public.micro_identity_active() or org is null or (not root_access and not public.micro_is_org_admin(org)) then
  raise exception 'Asignación no autorizada' using errcode='42501'; end if;
 if not root_access and p_user=auth.uid() then raise exception 'Tus accesos requieren otro administrador' using errcode='42501'; end if;
 if not exists(select 1 from public.micro_memberships m where m.organization_id=org and m.user_id=p_user and m.is_active
  and (m.role='institution_admin' or exists(select 1 from public.micro_workspace_memberships wm where wm.workspace_id=p_workspace and wm.user_id=p_user))) then
  raise exception 'Asigna primero una membresía activa en este espacio' using errcode='42501'; end if;
 if p_modules is null or p_tools is null or cardinality(p_modules)>40 or array_position(p_modules,null) is not null
  or array_position(p_tools,null) is not null or not p_tools <@ array['microtalento.laboratory']::text[]
  or (select count(distinct x) from unnest(p_modules)x)<>cardinality(p_modules)
  or (select count(distinct x) from unnest(p_tools)x)<>cardinality(p_tools)
  or exists(select 1 from unnest(p_modules)x where not exists(select 1 from public.micro_modules where id=x)) then
  raise exception 'Selecciona accesos válidos y sin repetir'; end if;
 if cardinality(p_modules)+cardinality(p_tools)>0 and not exists(select 1 from public.micro_memberships
  where organization_id=org and user_id=p_user and role in ('professional','institution_admin')) then
  raise exception 'Las herramientas requieren una membresía profesional'; end if;
 if not root_access and exists(select 1 from unnest(p_modules)x where not public.micro_workspace_service(p_workspace,x)) then
  raise exception 'Solo puedes asignar módulos habilitados para esta institución' using errcode='42501'; end if;
 -- Serializa guardados del mismo usuario y espacio sin permitir perder asignaciones.
 perform id from public.micro_workspaces where id=p_workspace for update;
 select tools into old_tools from public.micro_user_access where workspace_id=p_workspace and user_id=p_user;
 if not root_access and p_tools is distinct from coalesce(old_tools,'{}') then
  raise exception 'Solo superadministración asigna o retira Laboratorio' using errcode='42501'; end if;
 insert into public.micro_user_access(workspace_id,user_id,modules,tools,updated_by)
 values(p_workspace,p_user,p_modules,p_tools,auth.uid()) on conflict(workspace_id,user_id)
 do update set modules=excluded.modules,tools=excluded.tools,updated_by=excluded.updated_by,updated_at=now();
 perform public.micro_audit('access.assign',org,p_user::text,jsonb_build_object('workspace_id',p_workspace,'modules',p_modules,'tools',p_tools));
 return jsonb_build_object('workspace_id',p_workspace,'user_id',p_user,'modules',p_modules,'tools',p_tools);
end $$;
create function public.micro_access_snapshot(p_org uuid default null) returns jsonb
language plpgsql security definer set search_path='' as $$
begin
 if not public.micro_is_root() and not public.micro_is_org_admin(p_org) then raise exception 'Administración no autorizada' using errcode='42501'; end if;
 return jsonb_build_object(
  'assignments',coalesce((select jsonb_agg(to_jsonb(a)) from public.micro_user_access a join public.micro_workspaces w on w.id=a.workspace_id
   where public.micro_is_root() or w.organization_id=p_org),'[]'),
  'workspace_memberships',coalesce((select jsonb_agg(to_jsonb(m)) from public.micro_workspace_memberships m join public.micro_workspaces w on w.id=m.workspace_id
   where public.micro_is_root() or w.organization_id=p_org),'[]'),
  'assignable_modules',coalesce((select jsonb_agg(jsonb_build_object('workspace_id',w.id,'module_id',md.id))
   from public.micro_workspaces w cross join public.micro_modules md where w.organization_id=p_org and public.micro_workspace_service(w.id,md.id)),'[]'));
end $$;

create or replace function public.micro_context() returns jsonb
language plpgsql security definer set search_path='' as $$
declare identity_data jsonb; root_access boolean;
begin
 identity_data:=public.micro_session_touch(); root_access:=public.micro_is_root();
 return identity_data||jsonb_build_object(
 'permissions',jsonb_build_object('superadmin',root_access,'author',public.micro_has_editorial('write'),'editor',public.micro_has_editorial('publish')),
 'organizations',coalesce((select jsonb_agg(jsonb_build_object('id',o.id,'name',o.name,'status',o.status,'role',m.role)) from public.micro_organizations o
  join public.micro_memberships m on m.organization_id=o.id where m.user_id=auth.uid() and m.is_active),'[]'),
 'workspaces',coalesce((select jsonb_agg(to_jsonb(w)) from public.micro_workspaces w join public.micro_memberships m on m.organization_id=w.organization_id
  where m.user_id=auth.uid() and m.is_active and (m.role='institution_admin' or exists(select 1 from public.micro_workspace_memberships where workspace_id=w.id and user_id=auth.uid()))),'[]'),
 'modules',coalesce((select jsonb_agg(to_jsonb(md)) from public.micro_modules md where root_access or exists(select 1 from public.micro_workspaces w
  where public.micro_can_workspace(w.id,md.id) or public.micro_can_tool(w.id,md.id,'laboratory'))),'[]'),
 'access',coalesce((select jsonb_agg(jsonb_build_object('workspace_id',w.id,'module_id',md.id,'allowed',true))
  from public.micro_workspaces w cross join public.micro_modules md where public.micro_can_workspace(w.id,md.id)),'[]'),
 'tool_access',coalesce((select jsonb_agg(jsonb_build_object('workspace_id',w.id,'module_id','microtalento','tool_id','laboratory','allowed',true))
  from public.micro_workspaces w where public.micro_can_tool(w.id,'microtalento','laboratory') and (root_access or public.micro_workspace_service(w.id,'microtalento'))),'[]'));
end $$;

-- El encabezado solicita un ámbito; el permiso se valida con el JWT en la BD.
-- No es una credencial ni permite elegir una institución ajena.
create function public.micro_lab_request_workspace() returns uuid
language sql stable set search_path='' as $$
 select case when (coalesce(nullif(current_setting('request.headers',true),''),'{}')::jsonb->>'x-microhub-workspace')
 ~* '^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$'
 then (current_setting('request.headers',true)::jsonb->>'x-microhub-workspace')::uuid else null end;
$$;
create function public.micro_lab_scope_allows(p_workspace uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select public.micro_is_root() or (p_workspace is not null and p_workspace=public.micro_lab_request_workspace()
 and public.micro_can_tool(p_workspace,'microtalento','laboratory'));
$$;
alter table public.micro_lab_prototypes add column workspace_id uuid references public.micro_workspaces(id);
alter table public.micro_lab_resources add column workspace_id uuid references public.micro_workspaces(id);
create index on public.micro_lab_prototypes(workspace_id);
create index on public.micro_lab_resources(workspace_id);
drop policy laboratory_root on public.micro_lab_prototypes;
create policy laboratory_root on public.micro_lab_prototypes for select to authenticated using(public.micro_is_root() or public.micro_lab_scope_allows(workspace_id));
drop policy laboratory_root on public.micro_lab_revisions;
create policy laboratory_root on public.micro_lab_revisions for select to authenticated using(public.micro_is_root() or exists(
 select 1 from public.micro_lab_prototypes p where p.id=prototype_id and public.micro_lab_scope_allows(p.workspace_id)));
drop policy laboratory_root on public.micro_lab_samples;
create policy laboratory_root on public.micro_lab_samples for select to authenticated using(public.micro_is_root() or exists(
 select 1 from public.micro_lab_prototypes p where p.id=prototype_id and public.micro_lab_scope_allows(p.workspace_id)));
drop policy laboratory_root on public.micro_lab_resources;
create policy laboratory_root on public.micro_lab_resources for select to authenticated using(public.micro_is_root() or public.micro_lab_scope_allows(workspace_id));
drop policy laboratory_root on public.micro_lab_resource_revisions;
create policy laboratory_root on public.micro_lab_resource_revisions for select to authenticated using(public.micro_is_root() or exists(
 select 1 from public.micro_lab_resources r where r.id=resource_id and public.micro_lab_scope_allows(r.workspace_id)));

revoke all on function public.micro_workspace_service(uuid,text),public.micro_can_tool(uuid,text,text),public.micro_access_set(uuid,uuid,text[],text[]),public.micro_access_snapshot(uuid),public.micro_lab_request_workspace(),public.micro_lab_scope_allows(uuid) from public,anon;
grant execute on function public.micro_workspace_service(uuid,text),public.micro_can_tool(uuid,text,text),public.micro_access_set(uuid,uuid,text[],text[]),public.micro_access_snapshot(uuid),public.micro_lab_request_workspace(),public.micro_lab_scope_allows(uuid) to authenticated;

create or replace function public.micro_lab_save(p_id uuid,p_expected integer,p_definition jsonb,p_reason text,p_source text default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare v_id uuid; v_revision integer; v_title text;
begin
 if not public.micro_lab_scope_allows(public.micro_lab_request_workspace()) then raise exception 'Laboratorio reservado a superadministración' using errcode='42501'; end if;
 if p_reason is null or length(btrim(p_reason)) not between 3 and 1000 then raise exception 'Documenta el motivo de revisión'; end if;
 v_title:=p_definition->>'title';
 if p_definition is null or jsonb_typeof(p_definition)<>'object' or v_title is null or length(v_title) not between 3 and 200 or jsonb_typeof(p_definition->'items') is distinct from 'array' then raise exception 'Prototipo inválido'; end if;
 if p_id is null then
   if p_expected<>0 or p_source is null or length(p_source)>100 then raise exception 'Origen inválido'; end if;
   insert into public.micro_lab_prototypes(source_test_id,title,current_revision,created_by,workspace_id)
     values(p_source,v_title,1,auth.uid(),public.micro_lab_request_workspace()) returning id into v_id;
   v_revision:=1;
 else
   select id,current_revision into v_id,v_revision from public.micro_lab_prototypes where id=p_id and not archived and public.micro_lab_scope_allows(workspace_id) for update;
   if not found then raise exception 'Prototipo no disponible'; end if;
   if p_expected is distinct from v_revision then raise exception 'Otra revisión se guardó primero. Recarga antes de guardar.' using errcode='40001'; end if;
   v_revision:=v_revision+1;
   update public.micro_lab_prototypes set title=v_title,current_revision=v_revision,updated_at=now() where id=v_id;
 end if;
 insert into public.micro_lab_revisions(prototype_id,revision,definition,reason,saved_by) values(v_id,v_revision,p_definition,btrim(p_reason),auth.uid());
 perform public.micro_audit('laboratory.revision',null,v_id::text,jsonb_build_object('revision',v_revision));
 return jsonb_build_object('id',v_id,'revision',v_revision);
end $$;

create or replace function public.micro_lab_archive(p_id uuid,p_expected integer,p_archived boolean)
returns void language plpgsql security definer set search_path='' as $$
begin
 if not public.micro_lab_scope_allows(public.micro_lab_request_workspace()) then raise exception 'Laboratorio reservado a superadministración' using errcode='42501'; end if;
 perform id from public.micro_lab_prototypes where id=p_id and current_revision=p_expected and public.micro_lab_scope_allows(workspace_id) for update;
 if not found then raise exception 'Recarga el prototipo antes de continuar'; end if;
 update public.micro_lab_prototypes set archived=p_archived,updated_at=now() where id=p_id;
 perform public.micro_audit('laboratory.archive',null,p_id::text,jsonb_build_object('archived',p_archived));
end $$;

create or replace function public.micro_lab_add_sample(p_prototype uuid,p_revision integer,p_kind text,p_label text,p_authorization text,p_responses jsonb)
returns uuid language plpgsql security definer set search_path='' as $$
declare v_id uuid; v_count integer;
begin
 if not public.micro_lab_scope_allows(public.micro_lab_request_workspace()) then raise exception 'Laboratorio reservado a superadministración' using errcode='42501'; end if;
 select jsonb_array_length(definition->'items') into v_count from public.micro_lab_revisions where prototype_id=p_prototype and revision=p_revision and exists(select 1 from public.micro_lab_prototypes p where p.id=p_prototype and public.micro_lab_scope_allows(p.workspace_id));
 if v_count is null or p_responses is null or jsonb_typeof(p_responses)<>'array' then raise exception 'Muestra inválida'; end if;
 if exists(select 1 from jsonb_array_elements(p_responses) r where jsonb_typeof(r)<>'array' or jsonb_array_length(r)<>v_count) then raise exception 'La muestra no corresponde a esta revisión'; end if;
 insert into public.micro_lab_samples(prototype_id,revision,kind,label,authorization_note,responses,created_by)
 values(p_prototype,p_revision,p_kind,p_label,p_authorization,p_responses,auth.uid()) returning id into v_id;
 perform public.micro_audit('laboratory.sample',null,v_id::text,jsonb_build_object('prototype',p_prototype,'revision',p_revision,'kind',p_kind,'rows',jsonb_array_length(p_responses)));
 return v_id;
end $$;

create or replace function public.micro_lab_resource_save(p_id uuid,p_expected integer,p_definition jsonb,p_reason text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare v_id uuid; v_revision integer; v_kind text;
begin
 if not public.micro_lab_scope_allows(public.micro_lab_request_workspace()) then raise exception 'Laboratorio reservado a superadministración' using errcode='42501'; end if;
 if p_reason is null or length(btrim(p_reason)) not between 3 and 1000 or p_definition->>'kind' not in ('profile','tool') then raise exception 'Recurso inválido o motivo pendiente'; end if;
 if p_id is null then
  if p_expected is distinct from 0 then raise exception 'Revisión inicial inválida'; end if;
  insert into public.micro_lab_resources(kind,title,current_revision,created_by,workspace_id) values(p_definition->>'kind',p_definition->>'title',1,auth.uid(),public.micro_lab_request_workspace()) returning id into v_id;
  v_revision:=1;
 else
  select id,current_revision,kind into v_id,v_revision,v_kind from public.micro_lab_resources where id=p_id and not archived and public.micro_lab_scope_allows(workspace_id) for update;
  if not found then raise exception 'Recurso no disponible'; end if;
  if p_expected is distinct from v_revision then raise exception 'Otra revisión se guardó primero. Recarga antes de guardar.' using errcode='40001'; end if;
  if p_definition->>'kind' is distinct from v_kind then raise exception 'No se puede cambiar el tipo del recurso'; end if;
  v_revision:=v_revision+1;
  update public.micro_lab_resources set title=p_definition->>'title',current_revision=v_revision,updated_at=now() where id=v_id;
 end if;
 insert into public.micro_lab_resource_revisions(resource_id,revision,definition,reason,saved_by) values(v_id,v_revision,p_definition,btrim(p_reason),auth.uid());
 perform public.micro_audit('laboratory.resource.revision',null,v_id::text,jsonb_build_object('revision',v_revision,'kind',p_definition->>'kind'));
 return jsonb_build_object('id',v_id,'revision',v_revision);
end $$;

create or replace function public.micro_lab_resource_archive(p_id uuid,p_expected integer,p_archived boolean)
returns void language plpgsql security definer set search_path='' as $$
begin
 if not public.micro_lab_scope_allows(public.micro_lab_request_workspace()) then raise exception 'Laboratorio reservado a superadministración' using errcode='42501'; end if;
 perform id from public.micro_lab_resources where id=p_id and current_revision=p_expected and public.micro_lab_scope_allows(workspace_id) for update;
 if not found or p_archived is null then raise exception 'Recarga el recurso antes de continuar'; end if;
 update public.micro_lab_resources set archived=p_archived,updated_at=now() where id=p_id;
 perform public.micro_audit('laboratory.resource.archive',null,p_id::text,jsonb_build_object('archived',p_archived));
end $$;

create or replace function public.micro_lab_usage(p_source text,p_items jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare v_result jsonb;
begin
 if not public.micro_lab_scope_allows(public.micro_lab_request_workspace()) then raise exception 'Laboratorio reservado a superadministración' using errcode='42501'; end if;
 if p_source is null or length(p_source)>100 or p_items is null or jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items)>100 then raise exception 'Instrumento inválido'; end if;
 with assigned as (
  select s.estado,s.respuestas from public.sesiones_evaluacion s join public.baterias b on b.id=s.bateria_id
  where public.micro_lab_scope_allows(s.workspace_id) and exists(select 1 from jsonb_array_elements(b.pruebas) a where coalesce(a->>'testId',a->>'prueba_id')='clinical-'||p_source)
 ) select jsonb_build_object(
  'sourceId',p_source,'created',count(*) filter(where estado='creado'),
  'started',count(*) filter(where estado='en_progreso'),'completed',count(*) filter(where estado='completado'),
  'blocked',count(*) filter(where estado='bloqueado'),
  'items',coalesce((select jsonb_agg(jsonb_build_object('id',item,'received',(select count(*) from assigned s where s.estado='completado' and s.respuestas ? item))) from jsonb_array_elements_text(p_items) item),'[]'::jsonb)
 ) into v_result from assigned;
 return v_result;
end $$;

create or replace function public.micro_lab_sample_index(p_prototype uuid,p_revision integer)
returns jsonb language plpgsql security definer set search_path='' as $$
declare v_definition jsonb; v_result jsonb;
begin
 if not public.micro_lab_scope_allows(public.micro_lab_request_workspace()) then raise exception 'Laboratorio reservado a superadministración' using errcode='42501'; end if;
 select definition into v_definition from public.micro_lab_revisions where prototype_id=p_prototype and revision=p_revision and exists(select 1 from public.micro_lab_prototypes p where p.id=p_prototype and public.micro_lab_scope_allows(p.workspace_id));
 if not found then raise exception 'Revisión no disponible'; end if;
 select coalesce(jsonb_agg(jsonb_build_object('id',s.id,'label',s.label,'kind',s.kind,'revision',s.revision,'created_at',s.created_at,'rows',jsonb_array_length(s.responses),
 'observed',case when s.revision=p_revision then (select jsonb_agg(jsonb_build_object('id',i.value->>'id','count',(select count(*) from jsonb_array_elements(s.responses) r where r->(i.ordinality::int-1) is not null and r->(i.ordinality::int-1)<>'null'::jsonb and r->>(i.ordinality::int-1)<>''))) from jsonb_array_elements(v_definition->'items') with ordinality i) else '[]'::jsonb end
 ) order by s.created_at desc),'[]'::jsonb) into v_result
 from (select * from public.micro_lab_samples where prototype_id=p_prototype order by created_at desc limit 200) s;
 return v_result;
end $$;

notify pgrst,'reload schema';
commit;
