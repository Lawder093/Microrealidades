-- SOLO LECTURA. Ejecutar primero en un entorno de pruebas.
select 'micro_is_root' requisito,to_regprocedure('public.micro_is_root()') is not null disponible
union all select 'micro_identity_active',to_regprocedure('public.micro_identity_active()') is not null
union all select 'micro_has_editorial',to_regprocedure('public.micro_has_editorial(text)') is not null
union all select 'micro_audit',to_regprocedure('public.micro_audit(text,uuid,text,jsonb)') is not null
union all select 'public.blog_posts',to_regclass('public.blog_posts') is not null;
select tablename from pg_tables where schemaname='public' and left(tablename,15)='micro_research_' order by tablename;
select id,public,file_size_limit from storage.buckets where id='microrealidades-research';
-- Si ya hay entidades del laboratorio, revisar las migraciones instaladas antes de continuar.
