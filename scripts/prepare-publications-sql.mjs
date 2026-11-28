import { readFile, writeFile, mkdir, rm } from "node:fs/promises";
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
// Retirar el antiguo archivo de importación: este paquete prepara únicamente la estructura.
await rm(`${output}/03_IMPORTAR_312_PUBLICACIONES.sql`, { force: true });
await rm(`${output}/04_COMPROBAR.sql`, { force: true });
const verify = `-- Solo lectura. Ejecutar después de 01 y 02.\nselect id,public from storage.buckets where id in('evaluaciones-pdf','microrealidades-editorial');\n-- Ambos buckets deben tener public = false.\nselect count(*) as publicaciones_propias from public.blog_posts;\n-- Un blog nuevo debe estar vacío. Las publicaciones propias existentes se conservan.\nselect u.email,a.is_super_root,a.is_active from public.microhub_admins a join auth.users u on u.id=a.user_id where a.is_super_root and a.is_active;\n-- Tu cuenta debe figurar una vez.\nselect relname,relrowsecurity from pg_class where oid in('public.blog_posts'::regclass,'public.baterias'::regclass,'public.sesiones_evaluacion'::regclass,'public.micro_profiles'::regclass);\n-- Todos los registros deben tener relrowsecurity = true.\nselect count(*) as baterias_conservadas from public.baterias;\nselect count(*) as aplicaciones_conservadas from public.sesiones_evaluacion;\n`;
await writeFile(`${output}/03_COMPROBAR.sql`, verify);
await writeFile(
  `${output}/manifest.json`,
  JSON.stringify(
    {
      source: "Microrealidades · estructura editorial sin contenido precargado",
      migrations: files,
      seeded_posts: 0,
      schema_sha256: createHash("sha256").update(schema).digest("hex"),
    },
    null,
    2,
  ) + "\n",
);
console.log(
  `Paquete listo en ${output}: ${files.length} migraciones; sin importar publicaciones. No se conectó ni modificó Supabase.`,
);
