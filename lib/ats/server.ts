import {
  createHash,
  createHmac,
  randomBytes,
  createCipheriv,
  createDecipheriv,
} from "node:crypto";
import { AccessError, identityRpc } from "@/lib/micro-id-server";
export const atsEnabled = () => process.env.MICROTALENTO_ATS_ENABLED === "true";
export function requireAts() {
  if (!atsEnabled())
    throw new AccessError(
      "La ampliación de agencia todavía no está activada.",
      404,
    );
}
export function atsHash(text: string) {
  return createHash("sha256").update(text).digest("hex");
}
export function atsToken() {
  return randomBytes(32).toString("base64url");
}
function linkKey() {
  const secret = process.env.MICROTALENTO_ATS_TOKEN_SECRET;
  if (!secret || secret.length < 32)
    throw new AccessError(
      "Falta configurar el secreto estable de la agencia.",
      503,
    );
  return createHash("sha256")
    .update("ats-link-seal-v1:" + secret)
    .digest();
}
export function sealLink(token: string) {
  const iv = randomBytes(12),
    cipher = createCipheriv("aes-256-gcm", linkKey(), iv);
  return Buffer.concat([
    iv,
    cipher.update(token, "utf8"),
    cipher.final(),
    cipher.getAuthTag(),
  ]).toString("base64url");
}
export function openLink(sealed: string) {
  const bytes = Buffer.from(sealed, "base64url");
  if (bytes.length < 29)
    throw new AccessError("No se pudo recuperar la liga.", 409);
  const cipher = createDecipheriv(
    "aes-256-gcm",
    linkKey(),
    bytes.subarray(0, 12),
  );
  cipher.setAuthTag(bytes.subarray(-16));
  return Buffer.concat([
    cipher.update(bytes.subarray(12, -16)),
    cipher.final(),
  ]).toString("utf8");
}
export function privateRecovery(link: string, key: string) {
  const secret = process.env.MICROTALENTO_ATS_TOKEN_SECRET;
  if (!secret || secret.length < 32)
    throw new AccessError(
      "Falta configurar la recuperación segura de postulaciones.",
      503,
    );
  return createHmac("sha256", secret)
    .update("ats-recovery-v1:" + link + ":" + key)
    .digest("base64url");
}
export function atsRate(request: Request) {
  const secret = process.env.MICROTALENTO_ATS_TOKEN_SECRET;
  if (!secret || secret.length < 32)
    throw new AccessError(
      "El canal público necesita configuración segura.",
      503,
    );
  return createHmac("sha256", secret)
    .update(
      "rate:" +
        new URL(request.url).pathname +
        ":" +
        (request.headers.get("x-forwarded-for")?.split(",")[0] ?? "unknown"),
    )
    .digest("hex");
}
export function sameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  const url = new URL(request.url),
    host = request.headers.get("host");
  // Mismo criterio de proxy que AEC y Laboratorio: Next puede usar una URL interna.
  const protocol =
    request.headers.get("x-forwarded-proto")?.split(",")[0].trim() === "https"
      ? "https:"
      : url.protocol;
  const expectedOrigin =
    host && /^[a-zA-Z0-9.:[\]-]+$/.test(host)
      ? new URL(`${protocol}//${host}`).origin
      : url.origin;
  if (!origin || origin !== expectedOrigin)
    throw new AccessError("Solicitud desde un origen no autorizado.");
}
export async function atsCommand(
  token: string,
  workspace: string,
  action: string,
  data: Record<string, unknown>,
) {
  try {
    return await identityRpc<Record<string, unknown>>(
      token,
      "micro_ats_command",
      { p_workspace: workspace, p_action: action, p_data: data },
    );
  } catch (e) {
    if (
      e instanceof AccessError &&
      /revisión|primero|actualizó|recarga/i.test(e.message)
    )
      throw new AccessError(e.message, 409);
    throw e;
  }
}
export const noStore = {
  "Cache-Control": "private, no-store",
  "Referrer-Policy": "no-referrer",
};
export function readAtsCookie(request: Request) {
  const part = request.headers
    .get("cookie")
    ?.split(";")
    .map((s) => s.trim())
    .find((s) => s.startsWith("micro_ats_recovery="));
  return part
    ? decodeURIComponent(part.slice("micro_ats_recovery=".length))
    : "";
}
export function privateCookie(name: string, value: string, days = 30) {
  return `${name}=${encodeURIComponent(value)}; Path=/; Max-Age=${days * 86400}; HttpOnly; SameSite=Lax${process.env.NODE_ENV === "production" ? "; Secure" : ""}`;
}
