import { workspaceAccess } from "@/lib/ecosystem-server";
import {
  identityRest,
  accessFailure,
  AccessError,
} from "@/lib/micro-id-server";
import { supabaseRest } from "@/lib/supabase-rest";
import { isUuid } from "@/lib/ecosystem";
import { evaluationPresentation } from "@/lib/evaluation-presentation";
import {
  assignmentTestId,
  type BatteryAssignment,
} from "@/lib/psychometric-battery";
import { candidateProgress } from "@/lib/candidate-progress";
import { getBatteryItems } from "@/lib/psychometric-battery-public";

/** Autorizar la fila mediante RLS ANTES de leer el borrador de servidor. */
export async function GET(request: Request) {
  try {
    const { token, workspace } = await workspaceAccess(request);
    const id = new URL(request.url).searchParams.get("sessionId") ?? "";
    if (!isUuid(id)) throw new AccessError("Aplicación inválida.", 400);
    const rows = await identityRest<
      Array<{
        id: string;
        codigo: string;
        estado: string;
        iniciado_en: string | null;
        finalizado_en: string | null;
        pdf_path: string | null;
        respuestas: Record<string, unknown> | null;
        baterias: {
          pruebas: BatteryAssignment[];
          tiempo_total_min: number;
        } | null;
      }>
    >(
      token,
      `sesiones_evaluacion?workspace_id=eq.${workspace.id}&id=eq.${id}&select=id,codigo,estado,iniciado_en,finalizado_en,pdf_path,respuestas,baterias!sesiones_evaluacion_bateria_id_fkey(pruebas,tiempo_total_min)&limit=1`,
    );
    const session = rows[0];
    if (!session)
      throw new AccessError("Aplicación no disponible en este espacio.", 404);
    const drafts = await supabaseRest<
      Array<{ responses: Record<string, unknown>; updated_at: string }>
    >(
      `micro_candidate_drafts?session_id=eq.${session.id}&select=responses,updated_at&limit=1`,
    );
    const testIds = (session.baterias?.pruebas ?? []).map(assignmentTestId);
    // La entrega conserva valores canónicos; el borrador conserva los valores
    // opacos de su presentación. No validar uno contra el formato del otro.
    const items =
      session.estado === "completado"
        ? getBatteryItems(testIds)
        : (await evaluationPresentation(testIds, session.id)).items;
    const responses =
      session.estado === "completado"
        ? (session.respuestas ?? {})
        : (drafts[0]?.responses ?? {});
    const started = Date.parse(session.iniciado_en ?? "");
    return Response.json(
      {
        code: session.codigo,
        state: session.estado,
        ...candidateProgress(items, responses),
        lastSavedAt: drafts[0]?.updated_at ?? null,
        completedAt: session.finalizado_en,
        reportStatus:
          session.estado !== "completado"
            ? "not_submitted"
            : session.pdf_path
              ? "registered"
              : "on_request",
        timeLimitElapsed:
          Number.isFinite(started) &&
          Date.now() - started >=
            (session.baterias?.tiempo_total_min ?? 240) * 60_000,
      },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    return accessFailure(error);
  }
}
