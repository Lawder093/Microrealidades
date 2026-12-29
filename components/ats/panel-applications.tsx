"use client";
import { useEffect, useRef } from "react";
import { defaultStages } from "@/lib/ats/schema";
import { downloadAgencyFile } from "@/lib/ats/pdf";
import styles from "./ats.module.css";
import { CandidateDocuments } from "./documents";
import { str, object, value } from "./helpers";
import type { AgencyWorkspaceModel } from "./use-workspace";
export function AgencyApplicationsPanel({
  model,
}: {
  model: AgencyWorkspaceModel;
}) {
  const {
    workspaceFetch,
    capabilities,
    snapshot,
    setView,
    setClient,
    setVacancy,
    setApplication,
    setError,
    setNotice,
    busy,
    query,
    setQuery,
    board,
    setBoard,
    selected,
    setSelected,
    bulkStage,
    setBulkStage,
    load,
    perform,
    allVacancies,
    candidates,
    applications,
    application,
    stages,
    name,
    move,
  } = model;
  const openApplication = (id: string) => {
    const a = applications.find((a) => a.id === id);
    if (!a) return;
    setClient(str(a.client_id));
    setVacancy(str(a.vacancy_id));
    setApplication(id);
  };
  const boardRef = useRef<HTMLDivElement>(null);
  const firstPopulatedStage = stages.find((stage) =>
    applications.some((a) => a.stage === stage),
  );
  useEffect(() => {
    if (!board || !firstPopulatedStage) return;
    const frame = requestAnimationFrame(() => {
      boardRef.current
        ?.querySelector<HTMLElement>('[data-populated="true"]')
        ?.scrollIntoView({
          block: "nearest",
          inline: "center",
          behavior: "instant",
        });
    });
    return () => cancelAnimationFrame(frame);
  }, [board, firstPopulatedStage]);
  return (
    <>
      <div className={styles.actions}>
        <label>
          Buscar persona o identificador
          <input value={query} onChange={(e) => setQuery(e.target.value)} />
        </label>
        <button aria-pressed={board} onClick={() => setBoard((v) => !v)}>
          {board ? "Ver tabla" : "Ver tablero"}
        </button>
      </div>
      <p>
        Los movimientos registran una decisión humana. No se descarta ni
        contrata automáticamente por las puntuaciones.
      </p>
      {board && (
        <p>
          {applications.length} postulaciones en el tablero. Desliza
          horizontalmente para recorrer las etapas; cada candidatura también
          puede moverse con su selector.
        </p>
      )}
      {board ? (
        <div className={styles.board} ref={boardRef} data-ats-board>
          {stages.map((stage) => (
            <section
              key={stage}
              data-populated={applications.some((a) => a.stage === stage)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                const a = applications.find(
                  (a) => a.id === e.dataTransfer.getData("text/plain"),
                );
                if (a)
                  void move(a, stage)
                    .then(load)
                    .catch((e) => setError(e.message));
              }}
            >
              <h5>
                {stage} · {applications.filter((a) => a.stage === stage).length}
              </h5>
              {applications
                .filter((a) => a.stage === stage)
                .map((a) => (
                  <article
                    draggable
                    key={a.id}
                    onDragStart={(e) =>
                      e.dataTransfer.setData("text/plain", a.id)
                    }
                  >
                    <button onClick={() => openApplication(a.id)}>
                      {name(a)}
                    </button>
                    <p>{a.id.slice(0, 8)}</p>
                    <label>
                      Mover a
                      <select
                        value={str(a.stage)}
                        onChange={(e) =>
                          void move(a, e.target.value)
                            .then(load)
                            .catch((e) => setError(e.message))
                        }
                      >
                        {stages.map((s) => (
                          <option key={s}>{s}</option>
                        ))}
                      </select>
                    </label>
                  </article>
                ))}
            </section>
          ))}
        </div>
      ) : (
        <div className={styles.tableWrap}>
          <table>
            <caption>{applications.length} postulaciones visibles</caption>
            <thead>
              <tr>
                <th>Seleccionar</th>
                <th>Persona</th>
                <th>Etapa</th>
                <th>Evaluación</th>
                <th>Expediente</th>
              </tr>
            </thead>
            <tbody>
              {applications.map((a) => (
                <tr key={a.id}>
                  <td>
                    <input
                      aria-label={"Seleccionar " + name(a)}
                      type="checkbox"
                      checked={selected.includes(a.id)}
                      onChange={(e) =>
                        setSelected((s) =>
                          e.target.checked
                            ? [...s, a.id]
                            : s.filter((id) => id !== a.id),
                        )
                      }
                    />
                  </td>
                  <td>
                    <span>{name(a)}</span>
                    <small>{a.id}</small>
                  </td>
                  <td>
                    <select
                      aria-label={"Etapa de " + name(a)}
                      value={str(a.stage)}
                      onChange={(e) =>
                        void move(a, e.target.value)
                          .then(load)
                          .catch((e) => setError(e.message))
                      }
                    >
                      {(
                        (object(
                          allVacancies.find((v) => v.id === a.vacancy_id)?.data,
                        ).stages as string[]) ?? defaultStages
                      ).map((s) => (
                        <option key={s}>{s}</option>
                      ))}
                    </select>
                  </td>
                  <td>
                    {a.session_id
                      ? (snapshot?.assessmentIndex?.[a.id]?.status ??
                        "Sin acceso al resultado")
                      : "No requerida"}
                  </td>
                  <td>
                    <button onClick={() => openApplication(a.id)}>Abrir</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <div className={styles.actions}>
        <label>
          Movimiento masivo autorizado
          <select
            value={bulkStage}
            onChange={(e) => setBulkStage(e.target.value)}
          >
            <option value="">Selecciona etapa</option>
            {stages.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
        <button
          disabled={!selected.length || !bulkStage || busy}
          onClick={async () => {
            let count = 0;
            try {
              for (const a of applications.filter((a) =>
                selected.includes(a.id),
              )) {
                await move(a, bulkStage);
                count++;
              }
              setSelected([]);
            } catch (e) {
              setError((e as Error).message);
            } finally {
              setNotice(`${count} movimientos registrados.`);
              await load();
            }
          }}
        >
          Mover {selected.length} seleccionados
        </button>
      </div>
      {application && (
        <section className={styles.dossier}>
          <h4>{name(application)}</h4>
          <p>Postulación: {application.id}</p>
          <p>
            Contacto declarado:{" "}
            {str(
              candidates.find((c) => c.id === application.candidate_id)
                ?.contact,
            )}{" "}
            · Pendiente de verificación independiente
          </p>
          <p>Perfil aplicado: {str(application.profile_version_id)}</p>
          <button
            onClick={() => {
              setClient(str(application.client_id));
              setVacancy(str(application.vacancy_id));
              setView("records");
            }}
          >
            Entrevista, evidencias y seguimiento
          </button>
          {application.session_id != null && capabilities.results && (
            <button
              onClick={async () => {
                const r = await workspaceFetch(
                  "/api/microtalento/documentos?evaluation=" + application.id,
                );
                if (!r.ok) {
                  const d = await r.json();
                  setError(d.error);
                  return;
                }
                downloadAgencyFile(
                  `reporte-${application.id}.pdf`,
                  await r.arrayBuffer(),
                  "application/pdf",
                );
              }}
            >
              Descargar reporte de evaluación
            </button>
          )}
          {capabilities.documents && (
            <CandidateDocuments
              applicationId={application.id}
              clientId={str(application.client_id)}
              vacancyId={str(application.vacancy_id)}
            />
          )}
          {capabilities.hire && (
            <form
              className={styles.formGrid}
              onSubmit={(e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget);
                perform("hire.create", {
                  clientId: application.client_id,
                  applicationId: application.id,
                  startsAt: value(f, "startsAt"),
                  guaranteeEnds: value(f, "guaranteeEnds"),
                  conditions: value(f, "conditions"),
                });
              }}
            >
              <h5>
                Registrar contratación confirmada por una persona responsable
              </h5>
              <label className={styles.field}>
                Fecha de ingreso
                <input type="date" name="startsAt" required />
              </label>
              <label className={styles.field}>
                Garantía pactada hasta
                <input type="date" name="guaranteeEnds" />
              </label>
              <label className={styles.field}>
                Condiciones y evidencia de confirmación
                <textarea name="conditions" required minLength={10} />
              </label>
              <button disabled={busy}>Registrar contratación</button>
            </form>
          )}
        </section>
      )}
    </>
  );
}
