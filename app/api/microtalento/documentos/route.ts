import { z } from "zod";
import { createHash } from "node:crypto";
import { workspaceAccess } from "@/lib/ecosystem-server";
import {
  AccessError,
  accessFailure,
  identityRest,
  identityRpc,
} from "@/lib/micro-id-server";
import {
  supabaseRest,
  supabaseStorageDownload,
  supabaseStorageUpload,
  supabaseStorageRemove,
  supabaseUrl,
} from "@/lib/supabase-rest";
import { noStore, requireAts, sameOrigin } from "@/lib/ats/server";
import { agencyPdf } from "@/lib/ats/pdf";
import { talentCatalogPresentation } from "@/lib/talent-catalog";
export async function GET(request: Request) {
  try {
    requireAts();
    const { token, workspace } = await workspaceAccess(request);
    const u = new URL(request.url),
      evaluation = u.searchParams.get("evaluation"),
      document = u.searchParams.get("document"),
      application = u.searchParams.get("application");
    if (evaluation) {
      const rows = await identityRest<
        Array<{ id: string; client_id: string; session_id: string }>
      >(
        token,
        `micro_ats_applications?id=eq.${z.string().uuid().parse(evaluation)}&workspace_id=eq.${workspace.id}&select=id,client_id,session_id`,
      );
      const app = rows[0];
      if (
        !app?.session_id ||
        !(await identityRpc<boolean>(token, "micro_ats_can", {
          p_client: app.client_id,
          p_permission: "results",
        }))
      )
        throw new AccessError("Reporte no disponible.", 404);
      const sessions = await supabaseRest<
        Array<{
          codigo: string;
          estado: string;
          candidato_nombre: string;
          resultados: Record<string, unknown>;
          pdf_path: string | null;
          pdf_hash: string | null;
          finalizado_en: string;
        }>
      >(
        `sesiones_evaluacion?id=eq.${app.session_id}&workspace_id=eq.${workspace.id}&select=codigo,estado,candidato_nombre,resultados,pdf_path,pdf_hash,finalizado_en`,
      );
      const s = sessions[0];
      if (!s || s.estado !== "completado" || !s.resultados)
        throw new AccessError(
          "La evaluación aún no tiene resultados finales.",
          409,
        );
      let bytes: ArrayBuffer | Uint8Array | undefined;
      if (s.pdf_path) {
        try {
          const file = await supabaseStorageDownload(s.pdf_path);
          if (
            !s.pdf_hash ||
            createHash("sha256").update(Buffer.from(file)).digest("hex") ===
              s.pdf_hash
          )
            bytes = file;
        } catch {
          /* El resultado guardado se conserva. */
        }
      }
      if (!bytes) {
        const clinical = s.resultados.clinicalResult as
          | {
              resultadosPorPrueba?: Array<{
                pruebaId: string;
                porcentaje?: number;
                interpretacionTecnica?: string;
              }>;
            }
          | undefined;
        const lines = [
          `Folio: ${s.codigo}`,
          `Persona: ${s.candidato_nombre}`,
          `Postulación: ${app.id}`,
          `Entrega: ${s.finalizado_en}`,
          ...(clinical?.resultadosPorPrueba ?? []).flatMap((r) => [
            talentCatalogPresentation.find(
              (t) => t.id === "clinical-" + r.pruebaId,
            )?.name ?? r.pruebaId,
            r.porcentaje == null
              ? "Consultar perfil descriptivo guardado"
              : `Resultado guardado: ${r.porcentaje}`,
            r.interpretacionTecnica ?? "",
          ]),
          "Síntesis operativa reconstruida desde resultados guardados; no se recalificó ni modificó el histórico.",
          "Instrumentos experimentales. Interpretación contextual y decisión humana; no constituye diagnóstico ni idoneidad automática.",
        ];
        bytes = agencyPdf("Reporte individual de evaluación", lines);
      }
      return new Response(bytes as BodyInit, {
        headers: {
          ...noStore,
          "Content-Type": "application/pdf",
          "Content-Disposition": `attachment; filename="microtalento-${s.codigo}.pdf"`,
          "X-Content-Type-Options": "nosniff",
        },
      });
    }
    if (document) {
      if (
        !(await identityRpc<boolean>(token, "micro_ats_document_scope", {
          p_document: z.string().uuid().parse(document),
          p_workspace: workspace.id,
        }))
      )
        throw new AccessError("Documento no disponible.", 404);
      const rows = await identityRest<
        Array<{ path: string; client_id: string }>
      >(
        token,
        `micro_ats_documents?id=eq.${z.string().uuid().parse(document)}&select=path,client_id`,
      );
      if (!rows[0]) throw new AccessError("Documento no disponible.", 404);
      const base = process.env.SUPABASE_URL ?? supabaseUrl,
        key =
          process.env.SUPABASE_SERVICE_ROLE_KEY ??
          process.env.SUPABASE_SECRET_KEY;
      if (!base || !key) throw new AccessError("Storage no configurado.", 503);
      const r = await fetch(`${base}/storage/v1/object/sign/${rows[0].path}`, {
        method: "POST",
        headers: {
          apikey: key,
          authorization: `Bearer ${key}`,
          "content-type": "application/json",
        },
        body: JSON.stringify({ expiresIn: 60 }),
        cache: "no-store",
      });
      if (!r.ok)
        throw new AccessError("No se pudo preparar el acceso al archivo.", 503);
      const d = await r.json();
      return Response.json(
        {
          url:
            base.replace(/\/$/, "") +
            "/storage/v1/" +
            String(d.signedURL ?? d.signedUrl).replace(/^\//, ""),
          expiresIn: 60,
        },
        { headers: noStore },
      );
    }
    return Response.json(
      await identityRpc(token, "micro_ats_document_list", {
        p_workspace: workspace.id,
        p_application: application
          ? z.string().uuid().parse(application)
          : null,
      }),
      { headers: noStore },
    );
  } catch (e) {
    return e instanceof z.ZodError
      ? Response.json(
          { error: "Identificador inválido." },
          { status: 400, headers: noStore },
        )
      : accessFailure(e);
  }
}
export async function POST(request: Request) {
  let uploaded: string | undefined;
  try {
    requireAts();
    sameOrigin(request);
    const { token, workspace } = await workspaceAccess(request);
    if (request.headers.get("content-type")?.includes("application/json")) {
      const b = await request.json();
      if (
        !(await identityRpc<boolean>(token, "micro_ats_document_scope", {
          p_document: z.string().uuid().parse(b.id),
          p_workspace: workspace.id,
        }))
      )
        throw new AccessError("Documento no disponible.", 404);
      await identityRpc(token, "micro_ats_document_share", {
        p_document: z.string().uuid().parse(b.id),
        p_shared: z.boolean().parse(b.shared),
      });
      return Response.json({ ok: true }, { headers: noStore });
    }
    if (Number(request.headers.get("content-length") ?? 0) > 3100000)
      throw new AccessError("El archivo supera el límite de 3 MB.", 413);
    const f = await request.formData(),
      file = f.get("file"),
      client = z.string().uuid().parse(f.get("clientId")),
      application = f.get("applicationId")
        ? z.string().uuid().parse(f.get("applicationId"))
        : null,
      vacancy = f.get("vacancyId")
        ? z.string().uuid().parse(f.get("vacancyId"))
        : null;
    const clients = await identityRest<Array<{ id: string }>>(
      token,
      `micro_ats_clients?id=eq.${client}&workspace_id=eq.${workspace.id}&select=id`,
    );
    if (!clients.length)
      throw new AccessError("Cliente no disponible en este espacio.", 404);
    if (
      !(await identityRpc<boolean>(token, "micro_ats_can", {
        p_client: client,
        p_permission: "documents",
      }))
    )
      throw new AccessError("Documentos no autorizados.");
    if (!(file instanceof File) || file.size < 1 || file.size > 3000000)
      throw new AccessError("Selecciona un archivo de hasta 3 MB.", 400);
    const bytes = new Uint8Array(await file.arrayBuffer());
    const valid =
      file.type === "application/pdf"
        ? Buffer.from(bytes.slice(0, 5)).toString() === "%PDF-"
        : file.type === "image/png"
          ? bytes[0] === 137 &&
            bytes[1] === 80 &&
            bytes[2] === 78 &&
            bytes[3] === 71
          : file.type === "image/jpeg"
            ? bytes[0] === 255 && bytes[1] === 216
            : false;
    if (!valid)
      throw new AccessError(
        "El contenido no corresponde a un PDF, PNG o JPEG permitido.",
        400,
      );
    uploaded = `microtalento-ats/${client}/${crypto.randomUUID()}`;
    await supabaseStorageUpload(uploaded, bytes as BodyInit, file.type, false);
    const id = await identityRpc(token, "micro_ats_document_register", {
      p_client: client,
      p_application: application,
      p_vacancy: vacancy,
      p_name: file.name.replace(/[\r\n\/\\]/g, "_").slice(0, 240),
      p_path: uploaded,
      p_mime: file.type,
      p_size: file.size,
    });
    uploaded = undefined;
    return Response.json({ id }, { status: 201, headers: noStore });
  } catch (e) {
    if (uploaded) {
      try {
        await supabaseStorageRemove(
          "microtalento-ats",
          uploaded.slice("microtalento-ats/".length),
        );
      } catch {
        /* No eliminar archivos ajenos; el posible huérfano queda para inventario. */
      }
    }
    return e instanceof z.ZodError
      ? Response.json(
          { error: "Datos de archivo inválidos." },
          { status: 400, headers: noStore },
        )
      : accessFailure(e);
  }
}
