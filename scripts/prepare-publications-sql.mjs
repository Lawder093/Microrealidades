import { readFile, writeFile, mkdir } from "node:fs/promises";
import { createHash } from "node:crypto";

const output = "supabase/setup/publicaciones";
await mkdir(output, { recursive: true });
const files = [
  "202610280001_create_evaluaciones_pdf_bucket.sql",
  "202610290001_session_resumption_and_security_indexes.sql",
  "202610290002_idempotent_evaluation_rls.sql",
  "202611040001_super_root_and_editorial_blog.sql",
  "202611250001_micro_id.sql",
  "202611250002_ecosystem_organizations.sql",
  "202611250003_micro_admin.sql",
  "202611250004_microtalento_institutions.sql",
  "202611250005_editorial_workflow.sql",
  "202611280001_publications_archive.sql",
];
let schema = `-- MICROREALIDADES: pendientes de MicroID/MicroHub y Publicaciones.\n-- Pegar el CONTENIDO COMPLETO en SQL Editor del proyecto de Microrealidades.\n-- Instalación aditiva. No elimina datos. Requiere el Microtalento histórico ya instalado.\nbegin;\ndo $$ begin\n if to_regclass('public.baterias') is null or to_regclass('public.sesiones_evaluacion') is null or to_regclass('public.reclutadores') is null then\n  raise exception 'Este paquete requiere las tablas históricas de Microtalento. Detenerse y revisar el proyecto de Supabase seleccionado.';\n end if;\nend; $$;\n`;
for (const name of files) {
  const sql = await readFile(`supabase/migrations/${name}`, "utf8");
  schema += `\n-- ${name}\n${sql.replace(/^begin;\s*$/gim, "").replace(/^commit;\s*$/gim, "")}\n`;
}
schema +=
  "\nupdate storage.buckets set public=false where id='evaluaciones-pdf';\nnotify pgrst,'reload schema';\ncommit;\n";
await writeFile(`${output}/01_INSTALAR_PENDIENTES.sql`, schema);
await writeFile(
  `${output}/02_ASIGNAR_MI_CUENTA.sql`,
  await readFile("supabase/setup/02_asignar_super_root.sql", "utf8"),
);
const posts = JSON.parse(
  await readFile("content/escultista/posts.json", "utf8"),
);
if (
  posts.length !== 312 ||
  new Set(posts.map((p) => p.import_key)).size !== posts.length ||
  new Set(posts.map((p) => p.slug)).size !== posts.length
)
  throw new Error("Archivo duplicado o incompleto");
const payload = JSON.stringify(posts);
const delimiter = "$escultista_archive$";
if (payload.includes(delimiter))
  throw new Error("Delimitador SQL incompatible");
const seed = `-- 312 entradas PÚBLICAS de Escultista. Ejecutar después del archivo 01.\n-- Conserva autorías, fechas y fuente. Repetir NO duplica ni sobrescribe ediciones.\nbegin;\ncreate temporary table micro_import_archive on commit drop as\nselect * from jsonb_to_recordset(${delimiter}${payload}${delimiter}::jsonb) as p(id uuid,import_key text,slug text,title text,excerpt text,body text,body_format text,category text,categories text[],tags text[],author_name text,source_url text,cover_image_url text,color text,published_at timestamptz);\ndo $$ begin\n if exists(select 1 from micro_import_archive i join public.blog_posts b on b.slug=i.slug where b.import_key is distinct from i.import_key) then\n  raise exception 'Una ruta del archivo ya pertenece a otra entrada. No se importó nada; revisar las rutas antes de continuar.';\n end if;\nend; $$;\ninsert into public.blog_posts(id,import_key,slug,title,excerpt,body,body_format,category,categories,tags,author_name,source_url,cover_image_url,color,published_at,is_published,review_status)\nselect id,import_key,slug,title,excerpt,body,body_format,category,categories,tags,author_name,source_url,cover_image_url,color,published_at,true,'published' from micro_import_archive\non conflict(import_key) do nothing;\ndo $$ begin\n if (select count(*) from public.blog_posts where import_key in(select import_key from micro_import_archive))<>312 then raise exception 'La importación está incompleta'; end if;\nend; $$;\nselect count(*) as entradas_importadas from public.blog_posts where import_key in(select import_key from micro_import_archive);\nnotify pgrst,'reload schema';\ncommit;\n`;
await writeFile(`${output}/03_IMPORTAR_312_PUBLICACIONES.sql`, seed);
const verify = `-- Solo lectura. Ejecutar después de 01, 02 y 03.\nselect id,public from storage.buckets where id in('evaluaciones-pdf','microrealidades-editorial');\n-- Ambos buckets deben tener public = false.\nselect count(*) as entradas_escultista, count(*) filter(where is_published and not is_archived) as visibles from public.blog_posts where import_key like 'escultista:%';\n-- Se esperan 312 importadas en la primera instalación.\nselect u.email,a.is_super_root,a.is_active from public.microhub_admins a join auth.users u on u.id=a.user_id where a.is_super_root and a.is_active;\n-- Tu cuenta debe figurar una vez.\nselect relname,relrowsecurity from pg_class where oid in('public.blog_posts'::regclass,'public.baterias'::regclass,'public.sesiones_evaluacion'::regclass,'public.micro_profiles'::regclass);\n-- Todos los registros deben tener relrowsecurity = true.\nselect count(*) as baterias_conservadas from public.baterias;\nselect count(*) as aplicaciones_conservadas from public.sesiones_evaluacion;\n`;
await writeFile(`${output}/04_COMPROBAR.sql`, verify);
await writeFile(
  `${output}/manifest.json`,
  JSON.stringify(
    {
      source: "Escultista · 312 entradas públicas",
      migrations: files,
      posts: posts.length,
      schema_sha256: createHash("sha256").update(schema).digest("hex"),
      import_sha256: createHash("sha256").update(seed).digest("hex"),
    },
    null,
    2,
  ) + "\n",
);
console.log(
  `Paquete listo en ${output}: 10 migraciones y ${posts.length} entradas. No se conectó ni modificó Supabase.`,
);
