-- Extensión aditiva para el archivo de Escultista. No modifica Microtalento.
begin;
alter table public.blog_posts add column if not exists categories text[] not null default '{}';
alter table public.blog_posts add column if not exists body_format text not null default 'text' check(body_format in ('text','html'));
alter table public.blog_posts add column if not exists cover_image_url text check(cover_image_url is null or (length(cover_image_url)<=2000 and cover_image_url ~ '^https://[^[:space:]]+$'));
alter table public.blog_posts add column if not exists import_key text unique;
-- El archivo original contiene un slug de 191 caracteres, un resumen de 467 y un cuerpo de 85 KB.
alter table public.blog_posts drop constraint if exists blog_posts_slug_check;
alter table public.blog_posts add constraint blog_posts_slug_check check(length(slug) between 1 and 240 and slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$');
alter table public.blog_posts drop constraint if exists blog_posts_excerpt_check;
alter table public.blog_posts add constraint blog_posts_excerpt_check check(length(btrim(excerpt)) between 1 and 600);
alter table public.blog_posts drop constraint if exists blog_posts_body_check;
alter table public.blog_posts add constraint blog_posts_body_check check(length(btrim(body)) between 1 and 200000);
update public.blog_posts set categories=array[category] where cardinality(categories)=0;
grant select(categories,body_format,cover_image_url) on public.blog_posts to anon;
-- Los permisos editoriales y el aislamiento existentes siguen aplicándose a las columnas nuevas.
notify pgrst,'reload schema';
commit;
