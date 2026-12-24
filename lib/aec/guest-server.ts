import { createHash, createHmac, randomBytes } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { AccessError } from "@/lib/micro-id-server";
import { courseDefinition, publicCourse, type AecCourse } from "./schema";
import type { LearningRecord } from "./learning";
export const guestHeaders = {
  "Cache-Control": "private, no-store, max-age=0",
  "Referrer-Policy": "no-referrer",
  "X-Content-Type-Options": "nosniff",
  "Cross-Origin-Resource-Policy": "same-origin",
  Vary: "Cookie, Authorization",
};
export const learningCookieName = "mr_aec_learning";
export function sameLearningOrigin(request: Request) {
  const url = new URL(request.url);
  const host = request.headers.get("host");
  if (host && /^[a-zA-Z0-9.:[\]-]+$/.test(host)) url.host = host;
  if (
    request.headers.get("x-forwarded-proto")?.split(",")[0].trim() === "https"
  )
    url.protocol = "https:";
  if (request.headers.get("origin") !== url.origin)
    throw new AccessError(
      "Realiza esta operación desde la página del curso.",
      403,
    );
  if (!request.headers.get("content-type")?.startsWith("application/json"))
    throw new AccessError("Envía una operación del curso válida.", 415);
}
export function learningCookie(request: Request, value: string, clear = false) {
  const secure =
    new URL(request.url).protocol === "https:" ||
    request.headers.get("x-forwarded-proto") === "https";
  return `${learningCookieName}=${clear ? "" : value}; HttpOnly; SameSite=Lax; Path=/api/aec/participante; Max-Age=${clear ? 0 : 7776000}${secure ? "; Secure" : ""}`;
}
export const learningToken = (request: Request) => {
  const raw = request.headers
    .get("cookie")
    ?.split(";")
    .map((v) => v.trim())
    .find((v) => v.startsWith(learningCookieName + "="))
    ?.slice(learningCookieName.length + 1);
  return raw && /^[A-Za-z0-9_-]{43}$/.test(raw) ? raw : null;
};
export const randomLearningToken = () => randomBytes(32).toString("base64url");
export const sessionHash = (token: string) =>
  createHash("sha256").update(token).digest("hex");
export async function guestRpc<T>(
  name: string,
  data: Record<string, unknown> = {},
) {
  const url = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL,
    key =
      process.env.SUPABASE_SERVICE_ROLE_KEY ?? process.env.SUPABASE_SECRET_KEY;
  if (!url || !key)
    throw new AccessError("El almacenamiento remoto no está configurado.", 503);
  let r: Response;
  try {
    r = await fetch(url + "/rest/v1/rpc/" + name, {
      method: "POST",
      headers: {
        apikey: key,
        Authorization: "Bearer " + key,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(data),
      cache: "no-store",
      signal: AbortSignal.timeout(4500),
    });
  } catch {
    throw new AccessError(
      "No se pudo confirmar el avance. Reintenta cuando regrese la conexión.",
      503,
    );
  }
  if (!r.ok) {
    const e = await r.json().catch(() => ({}));
    throw new AccessError(
      r.status === 404
        ? "Falta la preparación del almacenamiento AEC."
        : e.code === "40001"
          ? "El avance cambió en otra pestaña; actualiza antes de reintentar."
          : e.code === "42501"
            ? "No tienes acceso a ese registro."
            : "No se pudo confirmar la operación del curso.",
      e.code === "40001"
        ? 409
        : r.status === 404
          ? 503
          : e.code === "42501"
            ? 403
            : 400,
    );
  }
  return (await r.json()) as T;
}
export type PrivateGuest = {
  record: LearningRecord;
  definition: AecCourse;
  releaseId: string;
  priorCommand: unknown | null;
};
export type CourseSource = {
  releaseId: string;
  definition: AecCourse;
  remote: boolean;
};
export const courseFingerprint = (course: AecCourse) =>
  createHash("sha256").update(JSON.stringify(course)).digest("hex");
export async function fileCourse(): Promise<CourseSource | null> {
  const file =
    process.env.AEC_COURSE_FILE ??
    path.join(process.cwd(), "content/aec/course.json");
  try {
    const data = courseDefinition.parse(
      JSON.parse(await readFile(file, "utf8")),
    );
    return {
      releaseId: "file:" + courseFingerprint(data),
      definition: data,
      remote: false,
    };
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw new AccessError(
      "El contenido del curso necesita corregirse en el editor administrativo.",
      503,
    );
  }
}
export async function currentCourse(): Promise<CourseSource | null> {
  if (process.env.AEC_FORCE_LOCAL !== "true") {
    try {
      const value = await guestRpc<{
        releaseId: string;
        definition: unknown;
      } | null>("micro_aec_guest_current");
      if (value)
        return {
          releaseId: value.releaseId,
          definition: courseDefinition.parse(value.definition),
          remote: true,
        };
    } catch {}
  }
  return fileCourse();
}
export async function courseForRelease(
  releaseId: string,
): Promise<CourseSource> {
  const file = await fileCourse();
  if (file?.releaseId === releaseId) return file;
  if (/^file:[a-f0-9]{64}$/.test(releaseId)) {
    try {
      const archived = courseDefinition.parse(
        JSON.parse(
          await readFile(
            path.join(
              process.cwd(),
              "content/aec/versions",
              releaseId.slice(5) + ".json",
            ),
            "utf8",
          ),
        ),
      );
      if ("file:" + courseFingerprint(archived) === releaseId)
        return { releaseId, definition: archived, remote: false };
    } catch {}
    throw new AccessError(
      "No se pudo cargar la versión original de tu avance. Conserva el registro descargable y contacta al responsable del curso.",
      503,
    );
  }
  const url = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL,
    key =
      process.env.SUPABASE_SERVICE_ROLE_KEY ?? process.env.SUPABASE_SECRET_KEY;
  if (!url || !key || !/^[-a-f0-9]{36}$/i.test(releaseId))
    throw new AccessError(
      "No se pudo cargar la versión guardada del curso.",
      503,
    );
  const r = await fetch(
    url + "/rest/v1/micro_aec_releases?select=id,definition&id=eq." + releaseId,
    {
      headers: { apikey: key, Authorization: "Bearer " + key },
      cache: "no-store",
    },
  );
  if (!r.ok)
    throw new AccessError("No se pudo cargar la versión del curso.", 503);
  const rows = await r.json();
  if (!rows[0]) throw new AccessError("Esta versión no está disponible.", 404);
  return {
    releaseId,
    definition: courseDefinition.parse(rows[0].definition),
    remote: false,
  };
}
export const publicSource = (source: CourseSource) => ({
  course: publicCourse(source.definition),
  releaseId: source.releaseId,
  mode: source.remote ? ("remote" as const) : ("local" as const),
  storageNotice: source.remote
    ? "Tu nombre y el avance confirmado se guardan de forma privada en Microrealidades. Este navegador conserva una sesión de aprendizaje; no necesitas una cuenta."
    : "Tu nombre y avance se guardan únicamente en este navegador. No aparecerán en el seguimiento remoto del administrador. Descarga tu registro antes de borrar los datos del navegador o usar un equipo compartido.",
});
export async function learningRate(request: Request, action: string) {
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY ?? process.env.SUPABASE_SECRET_KEY;
  if (!key) return;
  const ip =
      process.env.VERCEL === "1"
        ? (request.headers.get("x-vercel-forwarded-for") ?? "shared").split(
            ",",
          )[0]
        : "local",
    bucket = createHmac("sha256", key)
      .update(
        "aec:" +
          action +
          ":" +
          new Date().toISOString().slice(0, 10) +
          ":" +
          ip,
      )
      .digest("hex");
  const allowed = await guestRpc<boolean>("micro_aec_guest_rate", {
    p_key: bucket,
    p_limit: action === "start" ? 150 : 300,
    p_seconds: action === "start" ? 3600 : 60,
  });
  if (!allowed)
    throw new AccessError(
      "Espera un momento antes de volver a intentarlo.",
      429,
    );
}
