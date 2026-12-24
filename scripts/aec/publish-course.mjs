// Publicación explícita en el entorno elegido; no se ejecuta durante QA ni despliegue.
import { readFile, stat } from "node:fs/promises";
const [file, origin, confirmation] = process.argv.slice(2),
  token = process.env.AEC_ADMIN_ACCESS_TOKEN;
if (!file || !origin || confirmation !== "--confirm-rights" || !token)
  throw Error(
    "Uso: AEC_ADMIN_ACCESS_TOKEN=<JWT privado del administrador> node scripts/aec/publish-course.mjs curso-revisado.json https://entorno-de-pruebas --confirm-rights",
  );
const url = new URL("/api/aec", origin);
if (
  url.protocol !== "https:" &&
  !["localhost", "127.0.0.1"].includes(url.hostname)
)
  throw Error("Se requiere HTTPS fuera de localhost");
if ((await stat(file)).size > 1800000) throw Error("Archivo demasiado grande");
const definition = JSON.parse(await readFile(file, "utf8"));
const r = await fetch(url, {
  method: "POST",
  headers: {
    Authorization: "Bearer " + token,
    "Content-Type": "application/json",
  },
  body: JSON.stringify({
    action: "release.publish",
    definition,
    rightsConfirmed: true,
  }),
});
if (!r.ok) throw Error((await r.json()).error ?? "No se publicó");
const result = await r.json();
console.log("Versión registrada, sin activación automática: " + result.id);
