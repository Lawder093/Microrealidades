-- Solo lectura. Ejecutar después de 202612170001_user_module_access.sql.
begin transaction read only;
select 'Asignaciones con RLS' comprobacion,
 exists(select 1 from pg_class c join pg_namespace n on n.oid=c.relnamespace
 where n.nspname='public' and c.relname='micro_user_access' and c.relrowsecurity) correcto
union all select 'Clientes sin INSERT directo',not has_table_privilege('authenticated','public.micro_user_access','INSERT')
union all select 'Clientes sin UPDATE directo',not has_table_privilege('authenticated','public.micro_user_access','UPDATE')
union all select 'Clientes sin DELETE directo',not has_table_privilege('authenticated','public.micro_user_access','DELETE')
union all select 'RPC de asignación disponible',to_regprocedure('public.micro_access_set(uuid,uuid,text[],text[])') is not null
union all select 'RPC de asignación privada para anon',not has_function_privilege('anon','public.micro_access_set(uuid,uuid,text[],text[])','EXECUTE')
union all select 'RPC de herramientas disponible',to_regprocedure('public.micro_can_tool(uuid,text,text)') is not null
union all select 'Ámbito de prototipos presente',exists(select 1 from information_schema.columns where table_schema='public' and table_name='micro_lab_prototypes' and column_name='workspace_id' and is_nullable='YES')
union all select 'Ámbito de recursos presente',exists(select 1 from information_schema.columns where table_schema='public' and table_name='micro_lab_resources' and column_name='workspace_id' and is_nullable='YES')
union all select 'RLS de Laboratorio conservada',2=(select count(*) from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relname in ('micro_lab_prototypes','micro_lab_resources') and c.relrowsecurity);
commit;
