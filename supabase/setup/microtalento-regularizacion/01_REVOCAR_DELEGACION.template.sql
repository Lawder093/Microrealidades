-- PROPUESTA. NO ejecutar sin aprobar el inventario, respaldar y comprobar actividad.
-- No cambia propietarios, ámbitos, enlaces, respuestas, resultados o documentos.
-- Sustituir SOLO el JSON de configuración con el manifiesto privado aprobado.
begin;
set local lock_timeout='5s';
set local statement_timeout='30s';
do $regularization$
declare
 configuration jsonb := '{"workspace_id":null,"owner_id":null,"grantee_id":null,"expected_owner_sessions":null,"expected_grantee_sessions":null,"reason":null}'::jsonb;
 workspace uuid:=(configuration->>'workspace_id')::uuid;
 v_owner uuid:=(configuration->>'owner_id')::uuid;
 grantee uuid:=(configuration->>'grantee_id')::uuid;
 org uuid; before_rows jsonb; after_rows jsonb; previous_delegation jsonb; affected integer;
begin
 if workspace is null or v_owner is null or grantee is null or v_owner=grantee
   or configuration->>'expected_owner_sessions' is null or configuration->>'expected_grantee_sessions' is null
   or coalesce(length(btrim(configuration->>'reason')),0) not between 10 and 500 then
  raise exception 'Completa el manifiesto aprobado. No se ejecutó la regularización.';
 end if;
 -- Un proceso de despliegue debe comprobar además tráfico web/presencia. Esta
 -- condición es deliberadamente conservadora y no equivale a un contador en vivo.
 if exists(select 1 from public.micro_candidate_drafts where updated_at>now()-interval '30 minutes')
   or exists(select 1 from public.sesiones_evaluacion where estado='en_progreso' and iniciado_en>now()-interval '3 hours') then
  raise exception 'Hay actividad reciente de candidatos; posponer la operación';
 end if;
 select organization_id into org from public.micro_workspaces where id=workspace and is_active for update;
 if to_regclass('public.micro_user_access') is null then
  raise exception 'Instalar y verificar antes la migración aprobada de accesos individuales';
 end if;
 if org is null or not exists(select 1 from public.micro_profiles where user_id=v_owner and is_active)
   or not exists(select 1 from public.micro_memberships where organization_id=org and user_id=v_owner and is_active)
   or not exists(select 1 from public.micro_workspace_memberships where workspace_id=workspace and user_id=v_owner)
   or not exists(select 1 from public.micro_user_access where workspace_id=workspace and user_id=v_owner and 'microtalento'=any(modules))
   or not public.micro_service_active(org,'microtalento',workspace) then
  raise exception 'Cuenta titular o espacio no operativo';
 end if;
 if (select count(*) from public.sesiones_evaluacion s where s.workspace_id=workspace and s.reclutador_id=v_owner)<>(configuration->>'expected_owner_sessions')::integer
   or (select count(*) from public.sesiones_evaluacion s where s.workspace_id=workspace and s.reclutador_id=grantee)<>(configuration->>'expected_grantee_sessions')::integer then
  raise exception 'El inventario cambió; repetir respaldo y revisión';
 end if;
 select to_jsonb(d) into previous_delegation from public.micro_talent_delegations d
  where d.workspace_id=workspace and d.owner_id=v_owner and d.grantee_id=grantee and d.is_active for update;
 if previous_delegation is null then raise exception 'Delegación activa no encontrada; no modificar otra'; end if;
 select jsonb_object_agg(s.id,md5(to_jsonb(s)::text)) into before_rows from public.sesiones_evaluacion s where s.workspace_id=workspace;
 update public.micro_talent_delegations d set is_active=false,reason=configuration->>'reason'
  where d.workspace_id=workspace and d.owner_id=v_owner and d.grantee_id=grantee and d.is_active;
 get diagnostics affected=row_count;
 if affected<>1 then raise exception 'Se esperaba exactamente una delegación'; end if;
 insert into public.micro_admin_events(organization_id,action,entity_id,details)
 values(org,'regularization.delegation_revoked',workspace::text,jsonb_build_object('previous',previous_delegation,'reason',configuration->>'reason','sessions_before',before_rows));
 select jsonb_object_agg(s.id,md5(to_jsonb(s)::text)) into after_rows from public.sesiones_evaluacion s where s.workspace_id=workspace;
 if before_rows is distinct from after_rows then raise exception 'Una aplicación cambió: revertir toda la transacción'; end if;
end $regularization$;
commit;
