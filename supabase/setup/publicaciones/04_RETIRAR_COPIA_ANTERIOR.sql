-- OPCIONAL: solo si ejecutaste la importación que fue retirada.
-- Ejecutar manualmente en SQL Editor de Microrealidades.
-- Se conservan todas las publicaciones propias que no pertenecen a aquella copia.
begin;
do $$
begin
  if to_regclass('public.blog_posts') is null then return; end if;
  if exists(select 1 from information_schema.columns where table_schema='public' and table_name='blog_posts' and column_name='import_key') then
    execute $cleanup$
      delete from public.blog_posts
      where import_key like 'escultista:%'
        and source_url ~* '^https?://(www\.)?escultista\.org(/|$)'
    $cleanup$;
  end if;
end;
$$;
notify pgrst,'reload schema';
commit;
