"use client";
import { ResearchField } from "./field";
import { useState } from "react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
} from "recharts";
import { stageLabels } from "@/lib/research/schema";
import type {
  ResearchMetrics,
  ResearchSnapshot,
} from "@/lib/research/client-types";
import { formatResearchNumber, researchDate } from "./client-utils";
import styles from "./research.module.css";
export function ResearchOverview({
  snapshot,
  metrics,
  onFilter,
  pending,
}: {
  snapshot: ResearchSnapshot;
  metrics: ResearchMetrics | null;
  onFilter: (query: string) => Promise<void>;
  pending: boolean;
}) {
  const [error, setError] = useState("");
  return (
    <div>
      <section className={styles.panel}>
        <h2>Actividad de investigación</h2>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setError("");
            try {
              const data = new FormData(e.currentTarget),
                q = new URLSearchParams();
              for (const [key, value] of data.entries()) {
                if (!value) continue;
                q.set(
                  key,
                  key === "from" || key === "to"
                    ? new Date(String(value)).toISOString()
                    : String(value),
                );
              }
              await onFilter(q.toString());
            } catch (error) {
              setError(
                error instanceof Error
                  ? error.message
                  : "No se pudieron aplicar los filtros.",
              );
            }
          }}
        >
          <div className={`${styles.grid} ${styles.three}`}>
            <ResearchField className={styles.field}>
              Desde
              <input type="datetime-local" name="from" />
            </ResearchField>
            <ResearchField className={styles.field}>
              Hasta
              <input type="datetime-local" name="to" />
            </ResearchField>
            <ResearchField className={styles.field}>
              Filtrar instrumento
              <select name="instrumentId">
                <option value="">Todos los autorizados</option>
                {snapshot.instruments.map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.title}
                  </option>
                ))}
              </select>
            </ResearchField>
            <ResearchField className={styles.field}>
              Filtrar campaña
              <select name="campaignId">
                <option value="">Todas las autorizadas</option>
                {snapshot.campaigns.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </ResearchField>
            <ResearchField className={styles.field}>
              Versión del instrumento seleccionado
              <select name="versionId">
                <option value="">Todas las versiones</option>
                {snapshot.versions.map((v) => (
                  <option key={v.id} value={v.id}>
                    Versión {v.version}
                  </option>
                ))}
              </select>
            </ResearchField>
            <ResearchField className={styles.field}>
              Área de psicología
              <select name="area">
                <option value="">Todas las áreas</option>
                {[...new Set(snapshot.instruments.map((i) => i.area))].map(
                  (a) => (
                    <option key={a} value={a}>
                      {a}
                    </option>
                  ),
                )}
              </select>
            </ResearchField>
            <ResearchField className={styles.field}>
              Etapa de desarrollo
              <select name="stage">
                <option value="">Todas las etapas</option>
                {Object.entries(stageLabels).map(([id, name]) => (
                  <option key={id} value={id}>
                    {name}
                  </option>
                ))}
              </select>
            </ResearchField>
          </div>
          <button className={styles.button} type="submit" disabled={pending}>
            Aplicar filtros de actividad
          </button>
        </form>
        {error && <p role="alert">{error}</p>}
      </section>
      <p className={styles.muted}>
        Los contadores de etapas describen el estado actual de los instrumentos
        accesibles. Los filtros se aplican a la actividad de aplicaciones; no
        reconstruyen estados históricos del instrumento.
      </p>
      <div className={styles.stats}>
        {[
          ["Instrumentos accesibles", snapshot.instruments.length],
          [
            "En construcción",
            snapshot.instruments.filter((i) =>
              [
                "theory",
                "construct",
                "operationalization",
                "dimensions",
                "items",
              ].includes(i.stage),
            ).length,
          ],
          [
            "En pilotaje",
            snapshot.instruments.filter((i) => i.stage === "pilot").length,
          ],
          [
            "Requieren revisión técnica",
            snapshot.instruments.filter((i) =>
              ["expert_review", "modification"].includes(i.stage),
            ).length,
          ],
          [
            "Publicados de forma controlada",
            snapshot.instruments.filter((i) => i.stage === "published").length,
          ],
        ].map(([name, value]) => (
          <div className={styles.metric} key={String(name)}>
            <span>{name}</span>
            <strong>{value}</strong>
          </div>
        ))}
      </div>
      {metrics ? (
        <>
          <p className={styles.muted}>
            Última actualización: {researchDate(metrics.generatedAt)}. El
            seguimiento se renueva cada 30 segundos mientras esta vista
            permanezca visible. Un guion indica que todavía no hay datos
            suficientes para calcular el indicador.
          </p>
          <div className={styles.stats}>
            {[
              ["Campañas abiertas ahora", metrics.activeCampaigns],
              ["Invitaciones generadas", metrics.invitations],
              ["Aperturas de navegador registradas", metrics.openings],
              ["Instrumentos iniciados", metrics.totals.started],
              ["Instrumentos completados", metrics.totals.completed],
              ["Abandonos confirmados", metrics.totals.abandoned],
              ["Retirados por consentimiento", metrics.totals.withdrawn],
              [
                "Protocolos completos no excluidos",
                metrics.totals.eligible_protocols,
              ],
              ["Pseudónimos de campaña", metrics.totals.participants],
              [
                "Finalización sobre iniciados",
                metrics.totals.completionRate === null
                  ? "—"
                  : formatResearchNumber(metrics.totals.completionRate) + " %",
              ],
              [
                "Duración media completada",
                metrics.totals.average_seconds === null
                  ? "—"
                  : formatResearchNumber(metrics.totals.average_seconds / 60) +
                    " min",
              ],
            ].map(([name, value]) => (
              <div className={styles.metric} key={String(name)}>
                <span>{name}</span>
                <strong>{value}</strong>
              </div>
            ))}
          </div>
          <p className={styles.notice}>
            Una apertura no es una persona ni un intento. Los pseudónimos son
            únicos dentro de su campaña y no identifican personas entre
            campañas. La duración es tiempo transcurrido de servidor e incluye
            pausas. Un protocolo no excluido no equivale a un instrumento
            validado.
          </p>
          <section className={styles.panel}>
            <h2>Evolución de las aplicaciones</h2>
            {metrics.timeline.length ? (
              <div className={styles.chart}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={metrics.timeline.map((row) => ({
                      ...row,
                      date: new Date(row.day).toLocaleDateString("es-MX"),
                    }))}
                    accessibilityLayer
                  >
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="date" />
                    <YAxis allowDecimals={false} />
                    <Tooltip />
                    <Bar dataKey="started" name="Iniciados" fill="#25749c" />
                    <Bar
                      dataKey="completed"
                      name="Completadas de la cohorte de inicio"
                      fill="#dd316d"
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <p>No hay aplicaciones iniciadas en el periodo seleccionado.</p>
            )}
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <caption>
                  Aplicaciones por instrumento y versión, sin mezclar
                  puntuaciones
                </caption>
                <thead>
                  <tr>
                    <th>Instrumento</th>
                    <th>Versión</th>
                    <th>Aplicaciones creadas</th>
                    <th>Completadas</th>
                  </tr>
                </thead>
                <tbody>
                  {metrics.byVersion.map((v) => (
                    <tr key={v.version_id}>
                      <td>{v.title}</td>
                      <td>{v.version}</td>
                      <td>{v.applications}</td>
                      <td>{v.completed}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
          <section className={styles.panel}>
            <h2>Recepción de protocolos</h2>
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <caption>
                  Seguimiento seudonimizado; las respuestas se consultan
                  mediante exportación autorizada
                </caption>
                <thead>
                  <tr>
                    <th>Pseudónimo de campaña</th>
                    <th>Estado</th>
                    <th>Recibidas</th>
                    <th>Inicio</th>
                    <th>Cierre</th>
                    <th>Decisión de inclusión</th>
                  </tr>
                </thead>
                <tbody>
                  {metrics.sessions.map((s) => (
                    <tr key={s.id}>
                      <td>{s.participant_id}</td>
                      <td>{s.status}</td>
                      <td>{s.answered}</td>
                      <td>{researchDate(s.started_at)}</td>
                      <td>{researchDate(s.completed_at)}</td>
                      <td>
                        {s.excluded
                          ? "Exclusión documentada"
                          : "Sin exclusión manual"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {metrics.sessionsTruncated && (
              <p className={styles.notice}>
                Se muestran las 500 aplicaciones más recientes. Filtra el
                periodo o utiliza la exportación paginada para consultar el
                conjunto completo.
              </p>
            )}
          </section>
        </>
      ) : (
        <p role="status">Cargando métricas reales del laboratorio…</p>
      )}
    </div>
  );
}
