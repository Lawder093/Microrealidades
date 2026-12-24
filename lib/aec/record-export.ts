import { completedModules, type LearningRecord } from "./learning";
import type { PublicAecCourse } from "./schema";
import { communities } from "./program";
const escape = (v: unknown) =>
  String(v ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ]!,
  );
export function learningExport(
  record: LearningRecord,
  course: PublicAecCourse,
  mode: "local" | "remote",
) {
  return {
    kind: "registro_formativo_no_certificacion",
    storage:
      mode === "local"
        ? "guardado_en_navegador_no_verificado_remotamente"
        : "registro_remoto_confirmado",
    exportedAt: new Date().toISOString(),
    course: {
      releaseId: record.releaseId,
      title: course.title,
      version: course.version,
      sourceFile: course.sourceFile,
      sourceSha256: course.sourceSha256,
    },
    participant: {
      id: record.id,
      name: record.name,
      startedAt: record.startedAt,
      completedAt: record.completedAt,
    },
    completedModules: completedModules(course, record),
    selected: record.selected,
    mastered: record.mastered,
    responses: record.attempts,
    cases: record.cases,
  };
}
export function learningHtml(
  record: LearningRecord,
  course: PublicAecCourse,
  mode: "local" | "remote",
) {
  return `<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Registro formativo AEC</title><style>body{font:18px/1.6 Dubai,Arial,sans-serif;max-width:850px;margin:40px auto;padding:24px;color:#101114;background:#F1EFE8}h1{line-height:1.1}h2{color:#25749C}small{display:block}.note{border-left:4px solid #F4B827;padding:18px}pre{white-space:pre-wrap}button{padding:12px;background:#25749C;color:#FAFAFA;border:0}@media print{button{display:none}body{margin:0;background:white}}</style><body><p>MICROREALIDADES · Psicología, Tecnología y Comunalidad</p><h1>Registro formativo AEC</h1><h2>${escape(record.name)}</h2><p>${escape(course.title)} · versión ${escape(course.version)}</p><p>Inicio: ${escape(record.startedAt)}<br>Finalización: ${escape(record.completedAt ?? "En curso")}</p><p>${record.mastered.length} actividades comprendidas. Comunidades: ${escape(record.selected.map((c) => communities.find((v) => v.id === c)?.name ?? c).join(", "))}.</p>${record.cases.map((c) => `<section><h2>${escape(communities.find((v) => v.id === c.community)?.name)}</h2><h3>Caso práctico</h3><pre>${escape(c.reflection)}</pre><h3>Reflexión final</h3><pre>${escape(c.finalReflection || "Incluida en la reflexión del caso.")}</pre><p>${escape(c.review ?? "Pendiente de revisión educativa.")}</p></section>`).join("")}<p class="note">Este registro no constituye una certificación oficial, una medición validada de competencia profesional ni una autorización para trabajar con menores.</p><small>${mode === "local" ? "Avance guardado en el navegador; no verificado ni recibido por el administrador remoto." : "Avance confirmado en el registro privado de Microrealidades."}</small><small>Identificador de registro: ${escape(record.id)}</small><button onclick="window.print()">Imprimir o guardar como PDF</button></body></html>`;
}
