-- SOLO LECTURA. No consulta nombres, respuestas ni credenciales.
select relname tabla,relrowsecurity rls_activo
from pg_class join pg_namespace n on n.oid=relnamespace
where n.nspname='public' and relkind='r' and left(relname,15)='micro_research_' order by relname;
select count(*)=28 as veintiocho_tablas,coalesce(bool_and(relrowsecurity),false)as todas_con_rls
from pg_class join pg_namespace n on n.oid=relnamespace
where n.nspname='public' and relkind='r' and left(relname,15)='micro_research_';
select enabled,allow_real_data from public.micro_research_settings;
select not public as almacenamiento_privado,file_size_limit from storage.buckets where id='microrealidades-research';
select not has_function_privilege('anon','public.micro_research_public(text,jsonb)','EXECUTE') as anon_sin_rpc_privilegiada,
 not has_function_privilege('authenticated','public.micro_research_public(text,jsonb)','EXECUTE') as usuarios_sin_rpc_privilegiada,
 has_function_privilege('service_role','public.micro_research_public(text,jsonb)','EXECUTE') as servidor_con_rpc;
select grantee,table_name,privilege_type from information_schema.role_table_grants
where table_schema='public'and left(table_name,15)='micro_research_'and grantee in('anon','authenticated')and privilege_type<>'SELECT';
-- Última consulta: cero filas. Antes de activar: enabled=false, allow_real_data=false.
