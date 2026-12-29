-- Supabase puede conceder EXECUTE a authenticated mediante privilegios por defecto.
-- Una revocación de PUBLIC/anon no elimina esa concesión independiente.
-- Solo afecta funciones de los módulos nuevos; no modifica datos ni Auth.
begin;
do $$ declare f record; begin
 for f in select p.oid::regprocedure as identity from pg_proc p
 join pg_namespace n on n.oid=p.pronamespace
 where n.nspname='public' and p.prokind='f'
 and (left(p.proname,15)='micro_research_' or left(p.proname,10)='micro_aec_') loop
  execute format('revoke all on function %s from public,anon,authenticated',f.identity);
  execute format('grant execute on function %s to service_role',f.identity);
 end loop;
end $$;
grant execute on function public.micro_research_enabled(),public.micro_research_access_role(),public.micro_research_can(uuid,boolean),public.micro_research_campaign_can(uuid),public.micro_research_version_can(uuid),public.micro_research_command(text,jsonb),public.micro_research_snapshot(uuid),public.micro_research_dataset(uuid,uuid,integer,integer,boolean,timestamptz,timestamptz),public.micro_research_metrics(jsonb),public.micro_research_review_context(uuid),public.micro_research_export_audit(uuid,uuid,text,integer,text),public.micro_research_analysis_current(uuid),public.micro_research_bank_usage(uuid) to authenticated;
grant execute on function public.micro_aec_staff_role(),public.micro_aec_own(uuid),public.micro_aec_state(),public.micro_aec_command(text,jsonb),public.micro_aec_admin_state(),public.micro_aec_editor(text,jsonb) to authenticated;
notify pgrst,'reload schema';
commit;
