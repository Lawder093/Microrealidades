import { createHash, createHmac, randomInt } from "node:crypto";
import { isIP } from "node:net";
import {
  AccessError,
  identityRpc,
  identityRest,
  identityUser,
} from "@/lib/micro-id-server";
import { supabaseRest, SupabaseRestError } from "@/lib/supabase-rest";
import {
  instrumentDefinition,
  publicInstrument,
  type InstrumentDefinition,
  type ResearchAnswers,
} from "@/lib/research/schema";

export const researchHeaders = {
  "Cache-Control": "private, no-store, max-age=0",
  "Referrer-Policy": "no-referrer",
  "X-Robots-Tag": "noindex, nofollow, noarchive",
  "X-Content-Type-Options": "nosniff",
  Vary: "Authorization, Cookie",
};
export const researchEnabled = () =>
  process.env.RESEARCH_LAB_ENABLED === "true";
export function requireResearchFlag() {
  if (!researchEnabled())
    throw new AccessError("Laboratorio no disponible.", 404);
}
export function researchSecret() {
  const secret = process.env.RESEARCH_TOKEN_SECRET;
  if (!secret || secret.length < 32)
    throw new AccessError(
      "Falta configurar el secreto privado de invitaciones y protección del laboratorio.",
      503,
    );
  return secret;
}
export const tokenHash = (value: string) =>
  createHash("sha256").update(value).digest("hex");
export function canonicalJson(input: unknown): string {
  if (input === null || typeof input !== "object") return JSON.stringify(input);
  if (Array.isArray(input))
    return "[" + input.map(canonicalJson).join(",") + "]";
  return (
    "{" +
    Object.entries(input as Record<string, unknown>)
      .filter(([, v]) => v !== undefined)
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
      .map(([k, v]) => JSON.stringify(k) + ":" + canonicalJson(v))
      .join(",") +
    "}"
  );
}
export const scientificHash = (input: unknown) =>
  tokenHash(canonicalJson(input));
export const invitationToken = (id: string, campaignId: string) =>
  createHmac("sha256", researchSecret())
    .update(`invitation:${campaignId}:${id}`)
    .digest("base64url");
export const privateCampaignToken = (id: string) =>
  createHmac("sha256", researchSecret())
    .update(`private-campaign:${id}`)
    .digest("base64url");
export const recoveryForBegin = (slug: string, key: string) =>
  createHmac("sha256", researchSecret())
    .update(`participant:${slug}:${key}`)
    .digest("base64url");
export async function researchIdentity(request: Request) {
  requireResearchFlag();
  const identity = await identityUser(request);
  const role = await identityRpc<string | null>(
    identity.token,
    "micro_research_access_role",
  );
  if (!role)
    throw new AccessError(
      "Tu Micro ID no tiene autorización para investigación.",
    );
  return { ...identity, role };
}
/** Mismo JWT/RLS existente; conserva códigos de concurrencia sin cambiar el transporte legacy. */
export async function researchRpc<T>(
  token: string,
  name: string,
  data: Record<string, unknown> = {},
) {
  const url = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL,
    key =
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) throw new AccessError("Micro ID no está configurado.", 503);
  const response = await fetch(`${url}/rest/v1/rpc/${name}`, {
    method: "POST",
    headers: {
      apikey: key,
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(data),
    cache: "no-store",
  });
  if (!response.ok) {
    const detail = (await response.json().catch(() => ({}))) as {
      code?: string;
      message?: string;
    };
    throw new AccessError(
      detail.message ?? "Operación de investigación no autorizada.",
      detail.code === "40001" || detail.code === "23505"
        ? 409
        : response.status === 404
          ? 503
          : detail.code === "42501" || response.status === 403
            ? 403
            : 400,
    );
  }
  return (await response.json()) as T;
}
export async function researchBody(request: Request, max = 1800000) {
  const bytes = await cappedBody(request, max);
  try {
    return JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    throw new AccessError("Envía un documento JSON válido.", 400);
  }
}
export async function cappedBody(request: Request, max: number) {
  const reader = request.body?.getReader();
  if (!reader) return new Uint8Array();
  let size = 0;
  const chunks: Uint8Array[] = [];
  while (true) {
    const chunk = await reader.read();
    if (chunk.done) break;
    size += chunk.value.length;
    if (size > max) {
      await reader.cancel();
      throw new AccessError("La solicitud supera el tamaño permitido.", 413);
    }
    chunks.push(chunk.value);
  }
  const result = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    result.set(chunk, offset);
    offset += chunk.length;
  }
  return result;
}
export function researchFailure(error: unknown) {
  let status = 400,
    message =
      "No se pudo completar la operación. El avance recibido previamente permanece guardado.";
  if (error instanceof AccessError) {
    status = error.status;
    message = error.message;
  } else if (error instanceof SupabaseRestError) {
    status =
      error.code === "23505" || error.code === "40001"
        ? 409
        : error.code === "P0002"
          ? 404
          : error.code === "42501"
            ? 403
            : error.status >= 500
              ? 503
              : 400;
    message =
      error.code === "23505"
        ? "Esta invitación ya fue utilizada. No puede reasignarse a otra persona."
        : error.code === "40001"
          ? "Otra ventana guardó una revisión nueva. Recupera el avance del servidor antes de continuar."
          : error.code === "42501"
            ? "Campaña o recurso no autorizado para este acceso."
            : error.code === "P0002"
              ? "Campaña no encontrada."
              : message;
  } else if (error instanceof Error) {
    message = error.message.slice(0, 700);
  }
  return Response.json(
    { error: message },
    { status, headers: researchHeaders },
  );
}
export async function serviceResearch<T>(
  action: string,
  data: Record<string, unknown>,
) {
  return supabaseRest<T>("rpc/micro_research_public", {
    method: "POST",
    body: JSON.stringify({ p_action: action, p_data: data }),
  });
}
export async function researchRate(
  request: Request,
  action: string,
  scope: string,
) {
  let ip = "unattributed";
  if (process.env.VERCEL === "1") {
    const candidate = (
      request.headers.get("x-vercel-forwarded-for") ??
      request.headers.get("x-forwarded-for") ??
      ""
    )
      .split(",")[0]
      .trim();
    if (isIP(candidate)) ip = candidate;
  }
  const begin = action === "begin" || action === "recover",
    key = createHmac("sha256", researchSecret())
      .update(`${action}:${scope}:${ip}`)
      .digest("hex");
  const allowed = await supabaseRest<boolean>("rpc/micro_research_rate", {
    method: "POST",
    body: JSON.stringify({
      p_key: key,
      p_limit: action === "recover" ? 60 : 300,
      p_seconds: begin ? 3600 : 60,
    }),
  });
  if (!allowed)
    throw new AccessError(
      "Se alcanzó el límite temporal de solicitudes. Espera antes de intentar de nuevo.",
      429,
    );
}
/** Next conserva el host público y comunica HTTPS mediante el proxy de despliegue. */
export function researchOrigin(request: Request) {
  const url = new URL(request.url),
    host = request.headers.get("host");
  if (host && /^[a-zA-Z0-9.:[\]-]+$/.test(host)) url.host = host;
  if (
    request.headers.get("x-forwarded-proto")?.split(",")[0].trim() === "https"
  )
    url.protocol = "https:";
  return url.origin;
}
export function sameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  if (origin !== researchOrigin(request))
    throw new AccessError(
      "La operación debe realizarse desde la página de Microrealidades.",
    );
}
export function researchCookieName(slug: string) {
  return "mr_research_" + tokenHash(slug).slice(0, 24);
}
export function participantCapability(request: Request, slug: string) {
  const name = researchCookieName(slug),
    raw = request.headers
      .get("cookie")
      ?.split(";")
      .map((v) => v.trim())
      .find((v) => v.startsWith(name + "="))
      ?.slice(name.length + 1);
  return raw && /^[a-zA-Z0-9_-]{40,90}$/.test(raw) ? raw : null;
}
export function participantCookie(slug: string, capability: string) {
  return `${researchCookieName(slug)}=${capability}; HttpOnly; SameSite=Lax; Path=/; Max-Age=2592000${process.env.NODE_ENV === "production" ? "; Secure" : ""}`;
}
export type PrivateResearchSession = {
  id: string;
  versionId: string;
  status: string;
  revision: number;
  startedAt: string | null;
  completedAt: string | null;
  layout: { items: string[]; options: Record<string, string[]> };
  definition: InstrumentDefinition;
  definitionHash: string;
  version: number;
  responses: ResearchAnswers;
  result: unknown;
};
export type PrivateResearchState = {
  run: { id: string; state: string };
  participantId: string;
  campaign: {
    id: string;
    slug: string;
    name: string;
    synthetic: boolean;
    status: string;
    configuration: {
      feedback: string;
      demographics: Array<{ key: string; label: string; options: string[] }>;
    };
  };
  sessions: PrivateResearchSession[];
};
export async function privateResearchState(slug: string, capability: string) {
  return serviceResearch<PrivateResearchState>("load", {
    slug,
    recoveryHash: tokenHash(capability),
  });
}
export function publicResearchState(state: PrivateResearchState) {
  return {
    run: { id: state.run.id, state: state.run.state },
    participantId: state.participantId,
    campaign: {
      id: state.campaign.id,
      name: state.campaign.name,
      synthetic: state.campaign.synthetic,
      status: state.campaign.status,
    },
    sessions: state.sessions.map((s) => ({
      id: s.id,
      versionId: s.versionId,
      version: s.version,
      status: s.status,
      revision: s.revision,
      startedAt: s.startedAt,
      completedAt: s.completedAt,
      layout: s.layout,
      responses: s.responses,
      definition: publicInstrument(instrumentDefinition.parse(s.definition)),
      feedback:
        state.campaign.configuration.feedback === "authorized" &&
        s.status === "completed"
          ? ((s.result as { interpretations?: Array<{ text: string }> })
              ?.interpretations ?? [])
          : [],
    })),
  };
}
export async function privateVersion(token: string, id: string) {
  if (!/^[a-f0-9-]{36}$/i.test(id))
    throw new AccessError("Versión inválida.", 400);
  const rows = await identityRest<
    Array<{
      id: string;
      instrument_id: string;
      version: number;
      definition: unknown;
      definition_hash: string;
    }>
  >(
    token,
    `micro_research_versions?id=eq.${id}&select=id,instrument_id,version,definition,definition_hash&limit=1`,
  );
  if (!rows[0]) throw new AccessError("Versión no autorizada.", 404);
  return {
    ...rows[0],
    definition: instrumentDefinition.parse(rows[0].definition),
  };
}
export function frozenLayout(definition: InstrumentDefinition) {
  const shuffle = <T>(values: T[]) => {
    const result = [...values];
    for (let i = result.length - 1; i > 0; i--) {
      const j = randomInt(i + 1);
      [result[i], result[j]] = [result[j], result[i]];
    }
    return result;
  };
  // Se aleatoriza una vez por sesión, dentro de cada bloque. El orden se guarda en PostgreSQL.
  const items = definition.blocks.flatMap((block) => {
    const ids = definition.items
      .filter((i) => i.block === block.id)
      .map((i) => i.id);
    return definition.navigation.randomizeItems ? shuffle(ids) : ids;
  });
  return {
    items,
    options: Object.fromEntries(
      definition.items.map((i) => [
        i.id,
        definition.navigation.randomizeOptions &&
        !["likert", "semantic", "ranking"].includes(i.type)
          ? shuffle(i.options.map((o) => o.id))
          : i.options.map((o) => o.id),
      ]),
    ),
  };
}
