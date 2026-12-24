-- Solo lectura; no consulta nombres, respuestas ni reflexiones.
select count(*)=11 as once_tablas,coalesce(bool_and(relrowsecurity),false)as rls_completo
from pg_class c join pg_namespace n on n.oid=c.relnamespace
where n.nspname='public'and c.relkind='r'and left(c.relname,10)='micro_aec_';
select r.version as version_remota,count(g.id)as participantes
from public.micro_aec_releases r left join public.micro_aec_guests g on g.release_id=r.id
group by r.id,r.version order by r.version;
select grantee,table_name,privilege_type from information_schema.role_table_grants
where table_schema='public'and left(table_name,10)='micro_aec_'and grantee in('anon','authenticated')and privilege_type<>'SELECT';
-- Última consulta: cero filas. Si no hay versión remota, el piloto usa almacenamiento local.
