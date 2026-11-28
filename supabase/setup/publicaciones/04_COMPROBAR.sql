-- Solo lectura. Ejecutar después de 01, 02 y 03.
select id,public from storage.buckets where id in('evaluaciones-pdf','microrealidades-editorial');
-- Ambos buckets deben tener public = false.
select count(*) as entradas_escultista, count(*) filter(where is_published and not is_archived) as visibles from public.blog_posts where import_key like 'escultista:%';
-- Se esperan 312 importadas en la primera instalación.
select u.email,a.is_super_root,a.is_active from public.microhub_admins a join auth.users u on u.id=a.user_id where a.is_super_root and a.is_active;
-- Tu cuenta debe figurar una vez.
select relname,relrowsecurity from pg_class where oid in('public.blog_posts'::regclass,'public.baterias'::regclass,'public.sesiones_evaluacion'::regclass,'public.micro_profiles'::regclass);
-- Todos los registros deben tener relrowsecurity = true.
select count(*) as baterias_conservadas from public.baterias;
select count(*) as aplicaciones_conservadas from public.sesiones_evaluacion;
