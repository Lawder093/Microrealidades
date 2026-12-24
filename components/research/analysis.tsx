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
import { useMicrohubAuth } from "@/components/microhub-auth-provider";
import type {
  ResearchSnapshot,
  ResearchCommand,
  ResearchRequest,
  SavedResearchAnalysis,
  ResearchMetrics,
} from "@/lib/research/client-types";
import type { ResearchAnalysis } from "@/lib/research/statistics";
import {
  saveResearchFile,
  formatResearchNumber,
  researchDate,
} from "./client-utils";
import styles from "./research.module.css";
export function ResearchAnalysisPanel({
  snapshot,
  command,
  request,
}: {
  snapshot: ResearchSnapshot;
  command: ResearchCommand;
  request: ResearchRequest;
}) {
  const { authFetch } = useMicrohubAuth(),
    [campaignId, setCampaign] = useState(""),
    [versionId, setVersion] = useState(""),
    [analysis, setAnalysis] = useState<ResearchAnalysis | null>(null),
    [error, setError] = useState(""),
    [pending, setPending] = useState(false),
    [page, setPage] = useState(0),
    [pageSize, setPageSize] = useState(100),
    [from, setFrom] = useState(""),
    [to, setTo] = useState(""),
    [lastExport, setLastExport] = useState(""),
    [qualitative, setQualitative] = useState(false),
    [authorization, setAuthorization] = useState(""),
    [protocols, setProtocols] = useState<ResearchMetrics | null>(null);
  const campaign =
      snapshot.campaigns.find((c) => c.id === campaignId) ??
      snapshot.campaigns[0],
    versions = snapshot.versionCatalog.filter((v) =>
      campaign?.configuration.versionIds.includes(v.id),
    ),
    version = versions.find((v) => v.id === versionId) ?? versions[0];
  async function run(action: () => Promise<void>) {
    setPending(true);
    setError("");
    try {
      await action();
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "No se pudo calcular el análisis.",
      );
    } finally {
      setPending(false);
    }
  }
  async function download(format: string) {
    if (!campaign || !version) return;
    await run(async () => {
      const response = await authFetch(
        `/api/investigacion/admin?view=export&format=${format}&campaignId=${campaign.id}&versionId=${version.id}&page=${page}&pageSize=${pageSize}${from ? "&from=" + encodeURIComponent(new Date(from).toISOString()) : ""}${to ? "&to=" + encodeURIComponent(new Date(to).toISOString()) : ""}`,
      );
      if (!response.ok) {
        const data = await response.json();
        throw Error(data.error);
      }
      const extension = ["dictionary", "json", "versions"].includes(format)
        ? "json"
        : format === "report"
          ? "md"
          : "csv";
      saveResearchFile(
        await response.blob(),
        `microrealidades-${format}-v${version.version}-pagina-${page + 1}.${extension}`,
      );
      setLastExport(
        `Descargada la página ${page + 1}. Los datos se exportan por lotes de ${pageSize}; JSON incluye el total, el alcance y si existen más páginas.`,
      );
    });
  }
  return (
    <div>
      <section className={styles.panel}>
        <h2>Análisis por campaña y versión</h2>
        <p>
          Solo se incluyen aplicaciones completadas y autorizadas. Las
          exclusiones son decisiones documentadas; no se aplican automáticamente
          por respuestas desfavorables, rapidez o patrones repetidos.
        </p>
        <div className={styles.grid}>
          <ResearchField className={styles.field}>
            Campaña para análisis
            <select
              value={campaign?.id ?? ""}
              onChange={(e) => {
                setCampaign(e.target.value);
                setVersion("");
                setAnalysis(null);
                setPage(0);
              }}
            >
              {snapshot.campaigns.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </ResearchField>
          <ResearchField className={styles.field}>
            Versión para análisis
            <select
              value={version?.id ?? ""}
              onChange={(e) => {
                setVersion(e.target.value);
                setAnalysis(null);
                setPage(0);
              }}
            >
              {versions.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.name} · versión {v.version}
                </option>
              ))}
            </select>
          </ResearchField>
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!campaign || !version) return;
            const form = new FormData(e.currentTarget);
            void run(async () => {
              const period = Object.fromEntries(
                ["from", "to"].flatMap((key) => {
                  const value = form.get(key);
                  return value
                    ? [[key, new Date(String(value)).toISOString()]]
                    : [];
                }),
              );
              const result = await command({
                action: "analyze",
                campaignId: campaign.id,
                versionId: version.id,
                ...period,
              });
              setAnalysis(result.result as ResearchAnalysis);
            });
          }}
        >
          <div className={styles.grid}>
            <ResearchField className={styles.field}>
              Cierres desde (opcional)
              <input
                type="datetime-local"
                name="from"
                value={from}
                onChange={(e) => {
                  setFrom(e.target.value);
                  setPage(0);
                  setAnalysis(null);
                }}
              />
            </ResearchField>
            <ResearchField className={styles.field}>
              Cierres hasta (opcional)
              <input
                type="datetime-local"
                name="to"
                value={to}
                onChange={(e) => {
                  setTo(e.target.value);
                  setPage(0);
                  setAnalysis(null);
                }}
              />
            </ResearchField>
          </div>
          <button
            type="submit"
            className={styles.button}
            disabled={pending || !version}
          >
            Calcular y guardar análisis
          </button>
        </form>
        {campaign?.status === "active" && (
          <p className={styles.notice}>
            La campaña está en curso. Un resultado parcial puede cambiar y no
            debe utilizarse para condicionar una intervención o decidir
            exclusiones.
          </p>
        )}
        {error && (
          <p role="alert" className={`${styles.notice} ${styles.error}`}>
            {error}
          </p>
        )}
      </section>
      {analysis && (
        <section
          className={styles.panel}
          aria-labelledby="research-analysis-title"
        >
          <h2 id="research-analysis-title">Resultados reproducibles</h2>
          <p className={styles.muted}>
            {analysis.algorithm} · campaña {analysis.scope.campaignId} · versión{" "}
            {analysis.scope.versionId}
          </p>
          <div className={styles.stats}>
            {[
              ["Protocolos recibidos", analysis.nReceived],
              ["Incluidos", analysis.nIncluded],
              ["Excluidos por decisión humana", analysis.nExcluded],
              [
                "Patrones repetidos para revisión",
                analysis.quality.repeatedPatterns,
              ],
            ].map(([name, value]) => (
              <div className={styles.metric} key={String(name)}>
                <span>{name}</span>
                <strong>{value}</strong>
              </div>
            ))}
          </div>
          {analysis.dimensions.map((d) => (
            <article key={d.id} className={styles.listItem}>
              <h3>{d.name}</h3>
              <p>
                N completo de la dimensión: {d.n}. N de la puntuación
                descriptiva: {d.summary.n}. Omisiones en la dimensión:{" "}
                {d.omitted}.
              </p>
              <div className={styles.tableWrap}>
                <table className={styles.table}>
                  <caption>Descriptivos de la puntuación configurada</caption>
                  <thead>
                    <tr>
                      <th>Media</th>
                      <th>Mediana</th>
                      <th>DE muestral</th>
                      <th>Varianza</th>
                      <th>Asimetría corregida</th>
                      <th>Exceso de curtosis corregido</th>
                      <th>Alfa</th>
                      <th>KR-20</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      {[
                        d.summary.mean,
                        d.summary.median,
                        d.summary.sd,
                        d.summary.variance,
                        d.summary.skewness,
                        d.summary.kurtosisExcess,
                        d.alpha,
                        d.kr20,
                      ].map((v, j) => (
                        <td key={j}>{formatResearchNumber(v, 4)}</td>
                      ))}
                    </tr>
                  </tbody>
                </table>
              </div>
              <p className={styles.notice}>{d.reliabilityNote}</p>
              {d.histogram.length > 0 && (
                <div className={styles.chart}>
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={d.histogram.map((b) => ({
                        ...b,
                        interval:
                          formatResearchNumber(b.from) +
                          "–" +
                          formatResearchNumber(b.to),
                      }))}
                      accessibilityLayer
                    >
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="interval" />
                      <YAxis allowDecimals={false} />
                      <Tooltip />
                      <Bar
                        dataKey="count"
                        name="Frecuencia observada"
                        fill="#25749c"
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
              <div className={styles.tableWrap}>
                <table className={styles.table}>
                  <caption>
                    Comportamiento de reactivos y sensibilidad de consistencia
                    interna
                  </caption>
                  <thead>
                    <tr>
                      <th>Reactivo</th>
                      <th>N observado</th>
                      <th>Omisiones</th>
                      <th>Media ajustada</th>
                      <th>DE</th>
                      <th>Dificultad objetiva</th>
                      <th>r ítem-resto</th>
                      <th>N de r</th>
                      <th>Alfa al retirar</th>
                      <th>Suelo</th>
                      <th>Techo</th>
                    </tr>
                  </thead>
                  <tbody>
                    {d.itemStats.map((item) => (
                      <tr key={item.id}>
                        <td>
                          {item.id}
                          <p>{item.prompt}</p>
                          {item.reverse && (
                            <span className={styles.tag}>
                              Inverso recodificado
                            </span>
                          )}
                        </td>
                        <td>{item.n}</td>
                        <td>{item.missing}</td>
                        <td>{formatResearchNumber(item.mean)}</td>
                        <td>{formatResearchNumber(item.sd)}</td>
                        <td>{formatResearchNumber(item.difficulty, 4)}</td>
                        <td>
                          {formatResearchNumber(item.correctedItemTotal, 4)}
                        </td>
                        <td>{item.correlationN}</td>
                        <td>{formatResearchNumber(item.alphaIfDeleted, 4)}</td>
                        <td>{formatResearchNumber(item.floorPercent)} %</td>
                        <td>{formatResearchNumber(item.ceilingPercent)} %</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {d.itemStats.map((item) => (
                <details key={item.id} className={styles.listItem}>
                  <summary>
                    {item.id}: alternativas, distractores y discriminación
                  </summary>
                  <p>
                    Discriminación entre grupos extremos:{" "}
                    {formatResearchNumber(item.discrimination.value, 4)}. N:{" "}
                    {item.discrimination.n}. {item.discrimination.reason}
                  </p>
                  <div className={styles.tableWrap}>
                    <table className={styles.table}>
                      <caption>
                        Frecuencias originales; no se recodifica la respuesta
                        almacenada
                      </caption>
                      <thead>
                        <tr>
                          <th>Respuesta</th>
                          <th>Frecuencia</th>
                          <th>Porcentaje de observados</th>
                        </tr>
                      </thead>
                      <tbody>
                        {item.frequencies.map((f, j) => (
                          <tr key={j}>
                            <td>{String(f.value)}</td>
                            <td>{f.count}</td>
                            <td>{formatResearchNumber(f.percent)} %</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {item.distractors.length > 0 && (
                    <ul>
                      {item.distractors.map((option) => (
                        <li key={option.id}>
                          {option.label}: {option.count} respuestas,{" "}
                          {formatResearchNumber(option.percent)} %.{" "}
                          {option.correct
                            ? "Alternativa de la clave."
                            : "Distractor para revisión."}
                        </li>
                      ))}
                    </ul>
                  )}
                </details>
              ))}
              <details>
                <summary>
                  Matriz de correlaciones de Pearson y N por par
                </summary>
                <div className={styles.tableWrap}>
                  <table className={styles.table}>
                    <thead>
                      <tr>
                        <th>Par</th>
                        <th>r</th>
                        <th>N disponible</th>
                      </tr>
                    </thead>
                    <tbody>
                      {d.correlationMatrix.flat().map((pair, j) => (
                        <tr key={j}>
                          <td>
                            {pair.a} / {pair.b}
                          </td>
                          <td>{formatResearchNumber(pair.r, 4)}</td>
                          <td>{pair.n}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </details>
            </article>
          ))}
          <h3>Completitud de reactivos</h3>
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Reactivo</th>
                  <th>Omisiones</th>
                  <th>N incluido</th>
                </tr>
              </thead>
              <tbody>
                {analysis.missing.map((m) => (
                  <tr key={m.id}>
                    <td>{m.id}</td>
                    <td>
                      {m.count ?? "No disponible sin consultar contenido"}
                    </td>
                    <td>{m.denominator}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <h3>Características agregadas de la muestra</h3>
          <p>
            Solo se muestran las variables opcionales autorizadas por esta
            campaña. Evita difundir celdas pequeñas que permitan identificar
            indirectamente a una persona.
          </p>
          {analysis.sample.length ? (
            analysis.sample.map((variable) => (
              <div key={variable.variable}>
                <h4>{variable.variable}</h4>
                <p>
                  N: {variable.n} · No informados: {variable.missing}
                </p>
                <ul>
                  {variable.frequencies.map((f) => (
                    <li key={f.value}>
                      {f.value}: {f.count}
                    </li>
                  ))}
                </ul>
              </div>
            ))
          ) : (
            <p>
              No se recopilaron variables demográficas autorizadas en esta
              cohorte.
            </p>
          )}
          <h3>Métodos y limitaciones</h3>
          <ul>
            {analysis.warnings.map((w) => (
              <li key={w}>{w}</li>
            ))}
          </ul>
          <p className={styles.notice}>
            Omega, AFE/AFC, análisis paralelo, correlaciones policóricas, TRI,
            Rasch, DIF, invarianza y normas no están implementados. No se
            muestran valores estimados ni se declara validación por superar un
            coeficiente.
          </p>
        </section>
      )}
      <section className={styles.panel}>
        <h2>Decisiones de inclusión</h2>
        <p>
          Estas decisiones conservan su historial y no borran respuestas.
          Documenta un criterio previsto por el protocolo; no excluyas
          resultados únicamente por ser desfavorables.
        </p>
        <button
          className={styles.secondary}
          type="button"
          disabled={!campaign || !version || pending}
          onClick={() =>
            void run(async () => {
              setProtocols(
                await request<ResearchMetrics>(
                  "?view=metrics&campaignId=" +
                    campaign!.id +
                    "&versionId=" +
                    version!.id,
                ),
              );
            })
          }
        >
          Consultar protocolos para revisión humana
        </button>
        {protocols?.sessions
          .filter(
            (s) =>
              s.campaign_id === campaign?.id &&
              s.version_id === version?.id &&
              s.status === "completed",
          )
          .map((s) => (
            <article className={styles.listItem} key={s.id}>
              <p>
                Pseudónimo {s.participant_id} ·{" "}
                {s.excluded
                  ? "Excluido por decisión documentada"
                  : "Sin exclusión manual"}
              </p>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const data = new FormData(e.currentTarget);
                  void run(async () => {
                    await command({
                      action: "exclusion.save",
                      sessionId: s.id,
                      excluded: !s.excluded,
                      reason: data.get("reason"),
                    });
                    setAnalysis(null);
                    setProtocols(
                      await request<ResearchMetrics>(
                        "?view=metrics&campaignId=" +
                          campaign!.id +
                          "&versionId=" +
                          version!.id,
                      ),
                    );
                  });
                }}
              >
                <ResearchField className={styles.field}>
                  Motivo de la decisión para {s.participant_id}
                  <textarea
                    name="reason"
                    minLength={10}
                    maxLength={3000}
                    required
                  />
                </ResearchField>
                <button className={styles.secondary} disabled={pending}>
                  {s.excluded
                    ? "Reincorporar con motivo"
                    : "Registrar exclusión con motivo"}
                </button>
              </form>
            </article>
          ))}
        {protocols?.sessionsTruncated && (
          <p>
            Se muestran hasta 500 protocolos; utiliza periodos más reducidos en
            el panel de actividad para revisar la cohorte completa.
          </p>
        )}
      </section>
      <section className={styles.panel}>
        <h2>Exportación científica</h2>
        <p>
          Se aplican las fechas de cierre seleccionadas en esta pantalla. Sin
          fechas se incluye la campaña y versión completas, respetando retiros y
          exclusiones documentadas.
        </p>
        <p>
          Las bases contienen pseudónimos de campaña, sin nombres, correos ni
          códigos de recuperación. Las preguntas abiertas se excluyen por
          defecto. Un pseudónimo no garantiza anonimato si el contenido o las
          variables permiten identificar indirectamente a alguien.
        </p>
        <ResearchField className={styles.field}>
          Página de datos (tamaño del lote configurable)
          <input
            type="number"
            min="1"
            max="10001"
            value={page + 1}
            onChange={(e) => setPage(Math.max(0, Number(e.target.value) - 1))}
          />
        </ResearchField>
        <ResearchField className={styles.field}>
          Protocolos por lote
          <input
            type="number"
            min="1"
            max="500"
            value={pageSize}
            onChange={(e) => {
              setPageSize(Math.max(1, Math.min(500, Number(e.target.value))));
              setPage(0);
            }}
          />
        </ResearchField>
        <div className={styles.toolbar}>
          {[
            ["raw", "CSV original"],
            ["recoded", "CSV recodificado"],
            ["json", "JSON y procedencia"],
            ["dictionary", "Diccionario de variables"],
            ["versions", "Historial de versiones"],
            ["report", "Informe técnico de pilotaje"],
          ].map(([format, name]) => (
            <button
              type="button"
              className={styles.secondary}
              disabled={!version || pending}
              key={format}
              onClick={() => void download(format)}
            >
              {name}
            </button>
          ))}
        </div>
        <p role="status">{lastExport}</p>
        <details>
          <summary>Exportar respuestas cualitativas tras revisión</summary>
          <p className={styles.notice}>
            Los textos libres pueden incluir datos identificables. Revisa la
            autorización, el consentimiento y el contenido antes de compartir el
            archivo. La plataforma no interpreta ni anonimiza automáticamente
            testimonios.
          </p>
          <label className={styles.check}>
            <input
              type="checkbox"
              checked={qualitative}
              onChange={(e) => setQualitative(e.target.checked)}
            />
            Confirmo la revisión de la autorización para exportar este contenido
          </label>
          <ResearchField className={styles.field}>
            Fundamento de la exportación cualitativa
            <textarea
              value={authorization}
              onChange={(e) => setAuthorization(e.target.value)}
              minLength={30}
            />
          </ResearchField>
          <button
            type="button"
            className={styles.secondary}
            disabled={
              !qualitative ||
              authorization.trim().length < 30 ||
              pending ||
              !version
            }
            onClick={() =>
              void run(async () => {
                const response = await authFetch("/api/investigacion/admin", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    action: "export.qualitative",
                    campaignId: campaign!.id,
                    versionId: version!.id,
                    approved: true,
                    authorization,
                    ...(from ? { from: new Date(from).toISOString() } : {}),
                    ...(to ? { to: new Date(to).toISOString() } : {}),
                    page,
                    pageSize,
                  }),
                });
                if (!response.ok) throw Error((await response.json()).error);
                saveResearchFile(
                  await response.blob(),
                  "respuestas-cualitativas-revisadas.csv",
                );
              })
            }
          >
            Descargar cualitativas revisadas
          </button>
        </details>
      </section>
      <section className={styles.panel}>
        <h2>Análisis guardados del instrumento seleccionado</h2>
        {snapshot.analyses.length ? (
          <div className={styles.list}>
            {snapshot.analyses.map((a) => (
              <article key={a.id} className={styles.listItem}>
                <p>
                  {a.method} · {researchDate(a.createdAt)}
                </p>
                <p className={styles.muted}>
                  Campaña {a.campaignId} · versión {a.versionId}
                </p>
                <button
                  type="button"
                  className={styles.secondary}
                  onClick={() =>
                    void run(async () => {
                      const saved = await request<SavedResearchAnalysis>(
                        "?view=analysis&id=" + a.id,
                      );
                      setAnalysis(saved.result);
                    })
                  }
                >
                  Consultar análisis guardado
                </button>
              </article>
            ))}
          </div>
        ) : (
          <p>No hay análisis guardados para este instrumento.</p>
        )}
      </section>
    </div>
  );
}
