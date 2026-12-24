-- Solo lectura: no consulta nombres ni reflexiones.
select count(*)=7 as siete_tablas,coalesce(bool_and(relrowsecurity),false)as rls_completo from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public'and c.relkind='r'and left(c.relname,10)='micro_aec_';
select enabled,release_id is not null as fuente_incorporada from public.micro_aec_settings;
select grantee,table_name,privilege_type from information_schema.role_table_grants where table_schema='public'and left(table_name,10)='micro_aec_'and grantee in('anon','authenticated')and privilege_type<>'SELECT';
-- La tercera consulta debe devolver cero filas. Inicialmente ambas opciones son falsas.
