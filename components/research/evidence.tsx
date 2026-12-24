"use client";
import { ResearchField } from "./field";
import { useState } from "react";
import {
  stageLabels,
  expertCriteria,
  expertCriteriaLabels,
} from "@/lib/research/schema";
import type {
  ResearchSnapshot,
  ResearchCommand,
  ResearchVersion,
} from "@/lib/research/client-types";
import { ResearchPreview } from "./preview";
import { formatResearchNumber, researchDate } from "./client-utils";
import styles from "./research.module.css";
export function ResearchVersions({
  snapshot,
  command,
}: {
  snapshot: ResearchSnapshot;
  command: ResearchCommand;
}) {
  const instrument = snapshot.instrument!,
    [reason, setReason] = useState(""),
    [error, setError] = useState(""),
    [pending, setPending] = useState(false),
    [preview, setPreview] = useState<{
      version: ResearchVersion;
      opener: HTMLElement;
    } | null>(null),
    [publishReason, setPublishReason] = useState("");
  const run = async (action: () => Promise<void>) => {
    setPending(true);
    setError("");
    try {
      await action();
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "No se pudo completar la operación.",
      );
    } finally {
      setPending(false);
    }
  };
  return (
    <section className={styles.panel}>
      <h2>Versiones inmutables</h2>
      <p>
        Sellar una versión congela sus reactivos, instrucciones, reglas de
        puntuación y datos de procedencia. Los cambios posteriores se realizan
        en el borrador y generan una versión diferente.
      </p>
      {instrument.canWrite && (
        <>
          <ResearchField className={styles.field}>
            Motivo de la nueva versión
            <textarea
              value={reason}
              minLength={10}
              maxLength={3000}
              onChange={(e) => setReason(e.target.value)}
            />
          </ResearchField>
          <button
            type="button"
            className={styles.button}
            disabled={pending || reason.trim().length < 10}
            onClick={() =>
              void run(async () => {
                await command({
                  action: "instrument.freeze",
                  id: instrument.id,
                  expected: instrument.lockVersion,
                  reason,
                });
                setReason("");
              })
            }
          >
            Sellar versión para pilotaje
          </button>
        </>
      )}
      {error && (
        <p role="alert" className={`${styles.notice} ${styles.error}`}>
          {error}
        </p>
      )}
      <div className={styles.list}>
        {snapshot.versions.map((version) => (
          <article className={styles.listItem} key={version.id}>
            <h3>Versión {version.version}</h3>
            <p>
              {researchDate(version.createdAt)} ·{" "}
              {version.definition.items.length} reactivos
            </p>
            <p>{version.reason}</p>
            <p className={styles.muted}>SHA-256: {version.hash}</p>
            <div className={styles.toolbar}>
              <button
                type="button"
                className={styles.secondary}
                onClick={(e) =>
                  setPreview({ version, opener: e.currentTarget })
                }
              >
                Previsualizar versión {version.version}
              </button>
              {instrument.canWrite && (
                <button
                  type="button"
                  className={styles.secondary}
                  disabled={pending}
                  onClick={() =>
                    void run(async () => {
                      await command({
                        action: "instrument.save",
                        id: instrument.id,
                        expected: instrument.lockVersion,
                        definition: version.definition,
                      });
                    })
                  }
                >
                  Recuperar como nuevo borrador
                </button>
              )}
            </div>
            {snapshot.role === "root" && (
              <details>
                <summary>Publicación controlada de esta versión</summary>
                <p>
                  Publicar comparte una ficha informativa. No acredita validez
                  ni sustituye la revisión científica para usos concretos.
                </p>
                <ResearchField className={styles.field}>
                  Fundamento de la revisión para publicación
                  <textarea
                    value={publishReason}
                    minLength={40}
                    maxLength={3000}
                    onChange={(e) => setPublishReason(e.target.value)}
                  />
                </ResearchField>
                <button
                  type="button"
                  className={styles.secondary}
                  disabled={pending || publishReason.trim().length < 40}
                  onClick={() =>
                    void run(async () => {
                      await command({
                        action: "instrument.publish",
                        id: instrument.id,
                        expected: instrument.lockVersion,
                        versionId: version.id,
                        reason: publishReason,
                      });
                      setPublishReason("");
                    })
                  }
                >
                  Publicar ficha experimental revisada
                </button>
              </details>
            )}
          </article>
        ))}
      </div>
      {snapshot.versions.length === 0 && (
        <p>Todavía no hay versiones selladas.</p>
      )}
      {preview && (
        <ResearchPreview
          definition={preview.version.presentation}
          opener={preview.opener}
          versionId={preview.version.id}
          onClose={() => setPreview(null)}
        />
      )}
    </section>
  );
}
export function ResearchEvidence({
  snapshot,
  command,
}: {
  snapshot: ResearchSnapshot;
  command: ResearchCommand;
}) {
  const instrument = snapshot.instrument!,
    [error, setError] = useState(""),
    [pending, setPending] = useState(false);
  async function run(action: () => Promise<void>) {
    setPending(true);
    setError("");
    try {
      await action();
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "No se pudo guardar la evidencia.",
      );
    } finally {
      setPending(false);
    }
  }
  return (
    <section className={styles.panel}>
      <h2>Ciclo científico y repositorio de evidencia</h2>
      <p>
        Etapa actual:{" "}
        <strong>
          {stageLabels[instrument.stage as keyof typeof stageLabels] ??
            instrument.stage}
        </strong>
        . Las etapas documentan trabajo realizado; no producen una declaración
        automática de validez.
      </p>
      {instrument.canWrite && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const data = new FormData(e.currentTarget);
            void run(async () => {
              await command({
                action: "instrument.stage",
                id: instrument.id,
                expected: instrument.lockVersion,
                stage: data.get("stage"),
                reason: data.get("reason"),
              });
            });
          }}
        >
          <div className={styles.grid}>
            <ResearchField className={styles.field}>
              Nueva etapa científica
              <select
                name="stage"
                defaultValue={
                  instrument.stage === "published"
                    ? "adequacy"
                    : instrument.stage
                }
              >
                {Object.entries(stageLabels)
                  .filter(([id]) => id !== "published")
                  .map(([id, label]) => (
                    <option key={id} value={id}>
                      {label}
                    </option>
                  ))}
              </select>
            </ResearchField>
            <ResearchField className={styles.field}>
              Decisión metodológica de cambio de etapa
              <textarea
                name="reason"
                minLength={10}
                required
                maxLength={3000}
              />
            </ResearchField>
          </div>
          <button type="submit" className={styles.secondary} disabled={pending}>
            Registrar cambio de etapa
          </button>
        </form>
      )}
      {instrument.canWrite && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const form = e.currentTarget,
              data = new FormData(form);
            void run(async () => {
              await command({
                action: "evidence.add",
                instrumentId: instrument.id,
                versionId: data.get("versionId") || null,
                kind: data.get("kind"),
                title: data.get("title"),
                body: data.get("body"),
                reference: data.get("reference"),
              });
              form.reset();
            });
          }}
        >
          <h3>Añadir evidencia o decisión</h3>
          <div className={styles.grid}>
            <ResearchField className={styles.field}>
              Título de evidencia
              <input name="title" required minLength={3} maxLength={250} />
            </ResearchField>
            <ResearchField className={styles.field}>
              Tipo de evidencia
              <select name="kind">
                <option value="theory">Fundamentación teórica</option>
                <option value="method">Método</option>
                <option value="expert">Revisión especializada</option>
                <option value="pilot">Pilotaje</option>
                <option value="validity">
                  Evidencia para interpretaciones y usos
                </option>
                <option value="limitation">Limitación</option>
                <option value="change">Decisión de cambio</option>
                <option value="ethics">Ética y consentimiento</option>
              </select>
            </ResearchField>
            <ResearchField className={styles.field}>
              Versión relacionada
              <select name="versionId">
                <option value="">Documento general del instrumento</option>
                {snapshot.versions.map((v) => (
                  <option key={v.id} value={v.id}>
                    Versión {v.version}
                  </option>
                ))}
              </select>
            </ResearchField>
            <ResearchField className={styles.field}>
              DOI, PMID, ISBN o referencia verificable
              <input name="reference" maxLength={1500} />
            </ResearchField>
            <ResearchField className={`${styles.field} ${styles.full}`}>
              Contenido y limitaciones de la evidencia
              <textarea name="body" required minLength={10} maxLength={20000} />
            </ResearchField>
          </div>
          <button type="submit" className={styles.button} disabled={pending}>
            Guardar evidencia con trazabilidad
          </button>
        </form>
      )}
      {error && <p role="alert">{error}</p>}
      <div className={styles.list}>
        {snapshot.evidence.map((e) => (
          <article key={e.id} className={styles.listItem}>
            <span className={styles.tag}>{e.kind}</span>
            <h3>{e.title}</h3>
            <p style={{ whiteSpace: "pre-wrap" }}>{e.body}</p>
            {e.reference && <p>Referencia: {e.reference}</p>}
            <p className={styles.muted}>
              {researchDate(e.created_at)} · versión {e.version_id ?? "general"}
            </p>
          </article>
        ))}
      </div>
      {snapshot.evidence.length === 0 && (
        <p>No hay documentos de evidencia registrados para este instrumento.</p>
      )}
    </section>
  );
}
export function ResearchExpertReview({
  snapshot,
  command,
  onDirty,
}: {
  snapshot: ResearchSnapshot;
  command: ResearchCommand;
  onDirty: (dirty: boolean) => void;
}) {
  const [versionId, setVersion] = useState(""),
    [ratings, setRatings] = useState<Record<string, Record<string, number>>>(
      {},
    ),
    [comments, setComments] = useState<Record<string, string>>({}),
    [notes, setNotes] = useState(""),
    [selected, setSelected] = useState(0),
    [error, setError] = useState(""),
    [pending, setPending] = useState(false),
    [invite, setInvite] = useState(""),
    [changed, setChanged] = useState(false);
  const mark = () => {
    setChanged(true);
    onDirty(true);
  };
  const clean = () => {
    setChanged(false);
    onDirty(false);
  };
  const version =
      snapshot.versions.find((v) => v.id === versionId) ?? snapshot.versions[0],
    item = version?.definition.items[selected];
  async function run(action: () => Promise<void>) {
    setPending(true);
    setError("");
    try {
      await action();
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "No se pudo guardar la revisión.",
      );
    } finally {
      setPending(false);
    }
  }
  return (
    <section className={styles.panel}>
      <h2>Revisión por especialistas</h2>
      <ResearchField className={styles.field}>
        Versión para revisión
        <select
          value={version?.id ?? ""}
          onChange={(e) => {
            if (
              changed &&
              !window.confirm("¿Descartar la revisión no guardada?")
            )
              return;
            clean();
            setVersion(e.target.value);
            setRatings({});
            setComments({});
            setNotes("");
            setSelected(0);
          }}
        >
          {snapshot.versions.map((v) => (
            <option key={v.id} value={v.id}>
              Versión {v.version}
            </option>
          ))}
        </select>
      </ResearchField>
      {snapshot.instrument?.canWrite && version && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const data = new FormData(e.currentTarget);
            void run(async () => {
              const result = await command({
                action: "review.invite",
                instrumentId: snapshot.instrument!.id,
                versionId: version.id,
                userId: data.get("userId"),
              });
              setInvite(
                new URL(String(result.path), window.location.origin).toString(),
              );
            });
          }}
        >
          <ResearchField className={styles.field}>
            Identificador Micro ID del especialista
            {snapshot.accounts.length ? (
              <select name="userId">
                {snapshot.accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name || a.email}
                  </option>
                ))}
              </select>
            ) : (
              <input name="userId" required pattern="[a-fA-F0-9-]{36}" />
            )}
          </ResearchField>
          <p className={styles.muted}>
            El especialista debe tener una cuenta confirmada. La invitación solo
            puede aceptarla ese Micro ID y no concede administración ni acceso a
            respuestas.
          </p>
          <button type="submit" className={styles.secondary} disabled={pending}>
            Generar invitación de revisión especializada
          </button>
          {invite && (
            <ResearchField className={styles.field}>
              Enlace privado para el especialista
              <input
                readOnly
                value={invite}
                onFocus={(e) => e.currentTarget.select()}
              />
            </ResearchField>
          )}
        </form>
      )}
      {version && item ? (
        <>
          <p className={styles.notice}>
            Valoración 1–5: 1 = criterio no satisfecho; 5 = criterio plenamente
            satisfecho. No se presupone una valoración inicial. Documenta
            conflictos de interés y limitaciones en las observaciones.
          </p>
          <ResearchField className={styles.field}>
            Reactivo para revisión
            <select
              value={selected}
              onChange={(e) => setSelected(Number(e.target.value))}
            >
              {version.definition.items.map((i, j) => (
                <option key={i.id} value={j}>
                  {j + 1}. {i.prompt.slice(0, 100)}
                </option>
              ))}
            </select>
          </ResearchField>
          <article className={styles.listItem}>
            <h3>
              {item.id}: {item.prompt}
            </h3>
            <ul>
              {item.options.map((o) => (
                <li key={o.id}>{o.label}</li>
              ))}
            </ul>
            <div className={styles.grid}>
              {expertCriteria.map((criterion) => (
                <ResearchField className={styles.field} key={criterion}>
                  {expertCriteriaLabels[criterion]}
                  <select
                    value={ratings[item.id]?.[criterion] ?? ""}
                    onChange={(e) => {
                      mark();
                      const value = Number(e.target.value);
                      setRatings((current) => ({
                        ...current,
                        [item.id]: { ...current[item.id], [criterion]: value },
                      }));
                    }}
                  >
                    <option value="" disabled>
                      Sin valorar
                    </option>
                    {[1, 2, 3, 4, 5].map((n) => (
                      <option key={n} value={n}>
                        {n}
                      </option>
                    ))}
                  </select>
                </ResearchField>
              ))}
            </div>
            <ResearchField className={styles.field}>
              Observaciones de {item.id}
              <textarea
                value={comments[item.id] ?? ""}
                maxLength={3000}
                onChange={(e) => {
                  mark();
                  setComments((current) => ({
                    ...current,
                    [item.id]: e.target.value,
                  }));
                }}
              />
            </ResearchField>
          </article>
          <ResearchField className={styles.field}>
            Observaciones generales y conflictos de interés
            <textarea
              value={notes}
              maxLength={15000}
              onChange={(e) => {
                mark();
                setNotes(e.target.value);
              }}
            />
          </ResearchField>
          <div className={styles.toolbar}>
            <button
              type="button"
              className={styles.secondary}
              disabled={pending}
              onClick={() =>
                void run(async () => {
                  await command({
                    action: "review.save",
                    versionId: version.id,
                    ratings,
                    comments,
                    notes,
                    final: false,
                  });
                  clean();
                })
              }
            >
              Guardar borrador de revisión
            </button>
            <button
              type="button"
              className={styles.button}
              disabled={pending}
              onClick={() =>
                void run(async () => {
                  await command({
                    action: "review.save",
                    versionId: version.id,
                    ratings,
                    comments,
                    notes,
                    final: true,
                  });
                  clean();
                })
              }
            >
              Enviar revisión completa
            </button>
          </div>
          <h3>Revisiones registradas</h3>
          <div className={styles.list}>
            {snapshot.reviews
              .filter((r) => r.version_id === version.id)
              .map((r) => (
                <article key={r.id} className={styles.listItem}>
                  <p>
                    Revisor {r.reviewer_id} · revisión {r.revision} ·{" "}
                    {r.status === "draft" ? "Borrador" : "Enviada"} ·{" "}
                    {researchDate(r.created_at)}
                  </p>
                  <p>{r.notes}</p>
                  {r.reviewer_id === snapshot.userId && (
                    <button
                      type="button"
                      className={styles.secondary}
                      onClick={() => {
                        mark();
                        setRatings(structuredClone(r.ratings));
                        setComments(structuredClone(r.comments));
                        setNotes(r.notes);
                      }}
                    >
                      Recuperar como nueva revisión
                    </button>
                  )}
                </article>
              ))}
          </div>
          {snapshot.instrument?.canWrite && (
            <details>
              <summary>Indicadores de contenido y acuerdo</summary>
              <p className={styles.muted}>
                Se utiliza únicamente la última revisión enviada de cada
                especialista. Los borradores no se incluyen. V de Aiken requiere
                al menos tres valoraciones con escala común 1–5. No se calculan
                intervalos ni se declara validez automáticamente.
              </p>
              <div className={styles.tableWrap}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th>Reactivo</th>
                      <th>Criterio</th>
                      <th>N especialistas</th>
                      <th>V de Aiken</th>
                      <th>Acuerdo exacto</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(snapshot.reviewSummaries[version.id] ?? []).flatMap((i) =>
                      i.criteria.map((c) => (
                        <tr key={i.id + c.criterion}>
                          <td>{i.id}</td>
                          <td>
                            {
                              expertCriteriaLabels[
                                c.criterion as (typeof expertCriteria)[number]
                              ]
                            }
                          </td>
                          <td>{c.n}</td>
                          <td>{formatResearchNumber(c.aikenV, 4)}</td>
                          <td>{formatResearchNumber(c.exactAgreement, 4)}</td>
                        </tr>
                      )),
                    )}
                  </tbody>
                </table>
              </div>
            </details>
          )}
        </>
      ) : (
        <p>Sella una versión antes de solicitar o realizar la revisión.</p>
      )}
      {error && (
        <p role="alert" className={`${styles.notice} ${styles.error}`}>
          {error}
        </p>
      )}
    </section>
  );
}
