import { AccessError, identityUser } from "@/lib/micro-id-server";
import { courseDefinition } from "./schema";
export const aecEnabled = () => process.env.AEC_COURSE_ENABLED === "true";
export const aecHeaders = {
  "Cache-Control": "private, no-store",
  "Referrer-Policy": "no-referrer",
  "X-Content-Type-Options": "nosniff",
  Vary: "Authorization",
};
export async function aecRpc<T>(
  token: string,
  name: string,
  data: Record<string, unknown> = {},
) {
  const url = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL,
    key =
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) throw new AccessError("Micro ID no está configurado.", 503);
  const r = await fetch(url + "/rest/v1/rpc/" + name, {
    method: "POST",
    headers: {
      apikey: key,
      Authorization: "Bearer " + token,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(data),
    cache: "no-store",
  });
  if (!r.ok) {
    const e = await r.json().catch(() => ({}));
    throw new AccessError(
      e.message ?? "No se pudo completar el registro formativo.",
      e.code === "40001" || e.code === "23505"
        ? 409
        : e.code === "42501" || r.status === 403
          ? 403
          : r.status === 404
            ? 503
            : 400,
    );
  }
  return (await r.json()) as T;
}
export async function aecBody(request: Request) {
  const chunks: Uint8Array[] = [];
  const reader = request.body?.getReader();
  let n = 0;
  if (!reader) throw new AccessError("Falta la operación.", 400);
  while (true) {
    const r = await reader.read();
    if (r.done) break;
    n += r.value.length;
    if (n > 1900000) {
      await reader.cancel();
      throw new AccessError("El archivo excede el límite permitido.", 413);
    }
    chunks.push(r.value);
  }
  const data = new Uint8Array(n);
  let offset = 0;
  for (const chunk of chunks) {
    data.set(chunk, offset);
    offset += chunk.length;
  }
  try {
    return JSON.parse(new TextDecoder().decode(data));
  } catch {
    throw new AccessError("JSON inválido.", 400);
  }
}
export const requireAec = () => {
  if (!aecEnabled())
    throw new AccessError(
      "El curso experimental todavía no está habilitado.",
      404,
    );
};
export function aecError(error: unknown) {
  return Response.json(
    {
      error:
        error instanceof Error
          ? error.message
          : "No se pudo guardar. El avance confirmado permanece protegido.",
    },
    {
      status: error instanceof AccessError ? error.status : 400,
      headers: aecHeaders,
    },
  );
}
export { identityUser, courseDefinition };
