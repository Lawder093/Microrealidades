import { z } from "zod";
import { AccessError, accessFailure } from "@/lib/micro-id-server";
import { supabaseRest } from "@/lib/supabase-rest";
import { applicationSchema, leadSchema } from "@/lib/ats/schema";
import {
  atsHash,
  atsRate,
  noStore,
  privateCookie,
  privateRecovery,
  readAtsCookie,
  requireAts,
  sameOrigin,
} from "@/lib/ats/server";
import { candidateEvaluationPath } from "@/lib/evaluation-links";
const rpc = <T>(action: string, data: Record<string, unknown>) =>
  supabaseRest<T>("rpc/micro_ats_public", {
    method: "POST",
    body: JSON.stringify({ p_action: action, p_data: data }),
  });
export async function GET(request: Request) {
  try {
    requireAts();
    const u = new URL(request.url),
      slug = u.searchParams.get("slug"),
      token = u.searchParams.get("token");
    if (token && !/^[\w-]{43}$/.test(token))
      throw new AccessError("Proceso no disponible.", 404);
    const action =
      u.searchParams.get("action") === "configuration"
        ? "configuration"
        : token || slug
          ? "job"
          : "listing";
    const data = await rpc(
      action,
      token ? { tokenHash: atsHash(token) } : slug ? { slug } : {},
    );
    return Response.json(data, { headers: noStore });
  } catch (e) {
    return e instanceof AccessError
      ? accessFailure(e)
      : Response.json(
          {
            error:
              "El proceso no está disponible. No se ha enviado información.",
          },
          { status: 503, headers: noStore },
        );
  }
}
type IntakeResult = {
  received: boolean;
  applicationId: string;
  stage: string;
  hasAssessments: boolean;
  legacy?: {
    code: string;
    access: string;
    resume?: string;
    status: string;
    completedAt: string | null;
  } | null;
};
export async function POST(request: Request) {
  try {
    requireAts();
    sameOrigin(request);
    if (Number(request.headers.get("content-length") ?? 0) > 40000)
      throw new AccessError("Solicitud demasiado extensa.", 413);
    const body = await request.json();
    if (!body || JSON.stringify(body).length > 40000)
      throw new AccessError("Solicitud inválida.", 400);
    if (body.action === "forget")
      return Response.json(
        { ok: true },
        {
          headers: {
            ...noStore,
            "Set-Cookie":
              "micro_ats_recovery=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax" +
              (process.env.NODE_ENV === "production" ? "; Secure" : ""),
          },
        },
      );
    if (body.action === "lead") {
      const data = leadSchema.parse(body.data);
      const result = await rpc("lead", { ...data, rateKey: atsRate(request) });
      return Response.json(result, { headers: noStore });
    }
    let recovery: string, result: IntakeResult;
    if (body.action === "apply") {
      const slug = body.slug
        ? z
            .string()
            .regex(/^[a-z0-9-]{1,160}$/)
            .parse(body.slug)
        : null;
      const token = slug
          ? slug
          : z
              .string()
              .regex(/^[\w-]{43}$/)
              .parse(body.token),
        data = applicationSchema.parse(body.data);
      recovery = privateRecovery(token, data.requestKey);
      let tokenHash = atsHash(token);
      if (slug) {
        const jobs = await supabaseRest<Array<{ link_hash: string }>>(
          `micro_ats_vacancies?slug=eq.${slug}&public_enabled=eq.true&select=link_hash&limit=1`,
        );
        if (!jobs[0]?.link_hash)
          throw new AccessError("Proceso no disponible.", 404);
        tokenHash = jobs[0].link_hash;
      }
      const optional = z
        .array(z.string().max(100))
        .max(8)
        .parse(body.optional ?? []);
      result = await rpc<IntakeResult>("apply", {
        ...data,
        optional,
        tokenHash,
        recoveryHash: atsHash(recovery),
        rateKey: atsRate(request),
      });
    } else if (body.action === "resume") {
      recovery = z
        .string()
        .regex(/^[\w-]{43}$/)
        .parse(body.recovery || readAtsCookie(request));
      result = await rpc<IntakeResult>("resume", {
        recoveryHash: atsHash(recovery),
      });
    } else throw new AccessError("Acción no reconocida.", 400);
    const headers = new Headers(noStore);
    headers.append("Set-Cookie", privateCookie("micro_ats_recovery", recovery));
    if (result.legacy?.resume)
      headers.append(
        "Set-Cookie",
        privateCookie(
          `sb01_resume_${result.legacy.code.replace(/[^A-Z0-9_-]/g, "_")}`,
          result.legacy.resume,
          1,
        ),
      );
    return Response.json(
      {
        received: result.received,
        applicationId: result.applicationId,
        stage: result.stage,
        hasAssessments: result.hasAssessments,
        recoveryCode: recovery,
        evaluationPath:
          result.legacy?.status === "completado"
            ? null
            : result.legacy
              ? candidateEvaluationPath(
                  result.legacy.code,
                  result.legacy.access,
                )
              : null,
        completedAt: result.legacy?.completedAt ?? null,
      },
      { headers },
    );
  } catch (e) {
    if (e instanceof z.ZodError)
      return Response.json(
        { error: "Revisa tu contacto y las confirmaciones requeridas." },
        { status: 400, headers: noStore },
      );
    if (e instanceof AccessError) return accessFailure(e);
    return Response.json(
      {
        error:
          "No se pudo confirmar el registro. Conserva esta página y reintenta; no necesitas volver a enviar tus datos desde otro enlace.",
      },
      { status: 503, headers: noStore },
    );
  }
}
