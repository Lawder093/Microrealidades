"use client";
import styles from "./ats.module.css";
import { str } from "./helpers";
import type { AgencyWorkspaceModel } from "./use-workspace";
export function AgencyOverviewPanel({
  model,
}: {
  model: AgencyWorkspaceModel;
}) {
  const { snapshot } = model;
  return (
    <>
      <dl className={styles.metrics}>
        {[
          ["Clientes", snapshot?.metrics.clients],
          ["Vacantes abiertas", snapshot?.metrics.openVacancies],
          ["Posiciones solicitadas", snapshot?.metrics.positions],
          [
            "Posiciones pendientes",
            Math.max(
              0,
              Number(snapshot?.metrics.positions ?? 0) -
                Number(snapshot?.metrics.hires ?? 0),
            ),
          ],
          ["Postulaciones", snapshot?.metrics.applications],
          ["Contrataciones", snapshot?.metrics.hires],
          ["Entrevistas programadas", snapshot?.metrics.scheduledInterviews],
          ["Garantías con vigencia", snapshot?.metrics.activeGuarantees],
          ["Actividades pendientes", snapshot?.metrics.pendingActivities],
          ["Evaluaciones pendientes", snapshot?.metrics.evaluationsPending],
          ["Evaluaciones iniciadas", snapshot?.metrics.evaluationsStarted],
          ["Evaluaciones completadas", snapshot?.metrics.evaluationsCompleted],
        ].map(([label, n]) => (
          <div key={str(label)}>
            <dt>{label}</dt>
            <dd>{n ?? "Sin datos"}</dd>
          </div>
        ))}
      </dl>
      <h4>Actividad reciente</h4>
      {snapshot?.events.length ? (
        <ol className={styles.timeline}>
          {snapshot.events.slice(0, 15).map((e) => (
            <li key={e.id}>
              <span>{str(e.action)}</span>
              <time>{new Date(str(e.created_at)).toLocaleString("es-MX")}</time>
            </li>
          ))}
        </ol>
      ) : (
        <p>Aún no hay actividad registrada en tus procesos.</p>
      )}
      <p>
        Las listas muestran hasta 500 registros por área. Los conteos del
        resumen se calculan en la base; una invitación o una apertura no
        equivale a una evaluación completada.
      </p>
    </>
  );
}
