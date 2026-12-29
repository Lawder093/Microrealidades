"use client";
import { useState } from "react";
import { AgencyAgenda } from "./agenda";
import { CandidateDocuments } from "./documents";
import type { AtsRow } from "@/lib/ats/schema";
import {
  recordDefinitions,
  fieldLabels,
  recordFieldOptions,
} from "@/lib/ats/records";
import styles from "./ats.module.css";
import { str, object } from "./helpers";
import type { AgencyWorkspaceModel } from "./use-workspace";
export function AgencyRecordsPanel({ model }: { model: AgencyWorkspaceModel }) {
  const {
    session,
    snapshot,
    clientId,
    setClient,
    vacancyId,
    applicationId,
    setApplication,
    setNotice,
    busy,
    recordKind: requestedKind,
    setRecordKind,
    recordDraft,
    setRecordDraft,
    selected,
    perform,
    mutate,
    capabilities,
    allApplications,
    applications,
    records,
    name,
    exportRecord,
  } = model;
  const [editing, setEditing] = useState<AtsRow | null>(null);
  const permittedKinds = Object.keys(recordDefinitions).filter((k) =>
    k === "quote" || k === "content"
      ? capabilities.commercial
      : capabilities.records ||
        (k === "activity" && capabilities.tasks) ||
        (k === "presentation" && capabilities.shared),
  ) as Array<keyof typeof recordDefinitions>;
  const recordKind = permittedKinds.includes(requestedKind)
    ? requestedKind
    : (permittedKinds[0] ?? "activity");
  const writable =
    recordKind === "quote" || recordKind === "content"
      ? capabilities.commercial
      : capabilities.records;
  return (
    <>
      <h4>Operación, seguimiento y entregables</h4>
      {capabilities.shared && !capabilities.documents && (
        <CandidateDocuments readOnly />
      )}
      <AgencyAgenda records={records} currentUser={session?.user.id ?? ""} />
      <label>
        Área
        <select
          value={recordKind}
          onChange={(e) => {
            setRecordKind(e.target.value as typeof recordKind);
            setRecordDraft({});
            setEditing(null);
          }}
        >
          {Object.entries(recordDefinitions)
            .filter(([k]) => permittedKinds.includes(k as typeof recordKind))
            .map(([k, v]) => (
              <option value={k} key={k}>
                {v.label}
              </option>
            ))}
        </select>
      </label>
      {clientId && writable ? (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            try {
              await mutate("record.save", {
                clientId,
                ...(editing
                  ? { id: editing.id, expected: editing.revision }
                  : {}),
                vacancyId: vacancyId || null,
                applicationId: applicationId || null,
                kind: recordKind,
                data: recordDraft,
                ...(recordKind === "presentation" &&
                (!editing || selected.length || applicationId)
                  ? {
                      candidateIds: selected.length
                        ? selected
                        : applicationId
                          ? [applicationId]
                          : [],
                    }
                  : {}),
              });
              setEditing(null);
              setRecordDraft({});
            } catch {}
          }}
        >
          <p>
            {recordKind === "quote"
              ? "Importes, impuestos y pagos se registran manualmente conforme a lo aprobado. No se realizan cobros ni facturación fiscal."
              : recordKind === "interview"
                ? "Registra evidencia concreta. Las valoraciones y recomendaciones son humanas."
                : recordKind === "reference"
                  ? "Solo registrar verificaciones expresamente autorizadas. La falta de respuesta no implica mala conducta."
                  : ""}
          </p>
          <label>
            Postulación asociada
            <select
              value={applicationId}
              onChange={(e) => setApplication(e.target.value)}
            >
              <option value="">Sin postulación individual</option>
              {applications.map((a) => (
                <option key={a.id} value={a.id}>
                  {name(a)}
                </option>
              ))}
            </select>
          </label>
          <div className={styles.formGrid}>
            {recordDefinitions[recordKind].fields.map((key) => (
              <label key={key} className={styles.field}>
                {fieldLabels[key] ?? key}
                {recordFieldOptions(recordKind, key) ? (
                  <select
                    aria-label={fieldLabels[key] ?? key}
                    value={str(recordDraft[key])}
                    onChange={(e) =>
                      setRecordDraft((d) => ({ ...d, [key]: e.target.value }))
                    }
                  >
                    <option value="">Seleccionar</option>
                    {recordFieldOptions(recordKind, key)!.map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                  </select>
                ) : [
                    "status",
                    "modality",
                    "title",
                    "interviewer",
                    "dueAt",
                    "scheduledAt",
                    "plannedAt",
                    "assignee",
                    "priority",
                    "startsAt",
                    "validUntil",
                    "presentedAt",
                    "publishedAt",
                  ].includes(key) ? (
                  <input
                    type={key.endsWith("At") ? "datetime-local" : "text"}
                    required={key === "title"}
                    value={str(recordDraft[key])}
                    onChange={(e) =>
                      setRecordDraft((d) => ({
                        ...d,
                        [key]: e.target.value,
                      }))
                    }
                  />
                ) : (
                  <textarea
                    rows={2}
                    value={str(recordDraft[key])}
                    onChange={(e) =>
                      setRecordDraft((d) => ({
                        ...d,
                        [key]: e.target.value,
                      }))
                    }
                  />
                )}
              </label>
            ))}
          </div>
          {recordKind === "presentation" && (
            <p>
              Se incluirán {selected.length || Number(Boolean(applicationId))}{" "}
              postulaciones seleccionadas desde Candidaturas. Revisa la síntesis
              y los datos antes de autorizar su lectura al cliente.
            </p>
          )}
          {recordKind === "reference" && (
            <label className={styles.check}>
              <input
                type="checkbox"
                required
                checked={recordDraft.consent === true}
                onChange={(e) =>
                  setRecordDraft((d) => ({
                    ...d,
                    consent: e.target.checked,
                  }))
                }
              />
              Existe autorización documentada para verificar esta referencia
            </label>
          )}
          <button disabled={busy}>
            {editing ? "Guardar revisión de " : "Guardar "}
            {recordDefinitions[recordKind].label.toLowerCase()}
          </button>
          {editing && (
            <button
              type="button"
              onClick={() => {
                setEditing(null);
                setRecordDraft({});
              }}
            >
              Cancelar edición
            </button>
          )}
        </form>
      ) : (
        <p>
          Selecciona un cliente para agregar registros. Los documentos
          compartidos contigo aparecen abajo.
        </p>
      )}
      {records
        .filter((r) => r.kind === recordKind)
        .map((r) => (
          <details key={r.id}>
            <summary>
              {str(object(r.data).title)} · {str(object(r.data).status)}
            </summary>
            <dl>
              {Object.entries(object(r.data)).map(([k, v]) => (
                <div key={k}>
                  <dt>{fieldLabels[k] ?? k}</dt>
                  <dd>
                    {Array.isArray(v)
                      ? v
                          .map((x) =>
                            typeof x === "object" ? str(x.name) : str(x),
                          )
                          .join(" · ")
                      : str(v)}
                  </dd>
                </div>
              ))}
            </dl>
            <div className={styles.actions}>
              <button onClick={() => exportRecord(r)}>Descargar PDF</button>
              {r.kind === "activity" &&
                object(r.data).assignee === session?.user.id && (
                  <label>
                    Avance de mi tarea
                    <select
                      value={str(object(r.data).status)}
                      onChange={(e) =>
                        perform("task.progress", {
                          id: r.id,
                          expected: r.revision,
                          status: e.target.value,
                          evidence: str(object(r.data).evidence),
                        })
                      }
                    >
                      {[
                        "Pendiente",
                        "En curso",
                        "Bloqueada",
                        "En revisión",
                        "Completada",
                      ].map((s) => (
                        <option key={s}>{s}</option>
                      ))}
                    </select>
                  </label>
                )}
              {writable && (
                <button
                  onClick={() => {
                    setClient(str(r.client_id));
                    setApplication(str(r.application_id));
                    setEditing(r);
                    setRecordDraft(
                      Object.fromEntries(
                        Object.entries(object(r.data)).filter(
                          ([, v]) =>
                            typeof v === "string" || typeof v === "boolean",
                        ),
                      ) as Record<string, string | boolean>,
                    );
                    setNotice(
                      "Edición preparada. La revisión anterior quedará en la bitácora y se retirará cualquier entrega al cliente hasta nueva autorización.",
                    );
                  }}
                >
                  Editar registro
                </button>
              )}
              {writable && (
                <button
                  onClick={() => {
                    setEditing(null);
                    setClient(str(r.client_id));
                    setRecordDraft(
                      Object.fromEntries(
                        Object.entries(object(r.data)).filter(
                          ([, v]) =>
                            typeof v === "string" || typeof v === "boolean",
                        ),
                      ) as Record<string, string | boolean>,
                    );
                    setNotice(
                      "Copia preparada como registro nuevo; el original se conserva.",
                    );
                  }}
                >
                  Duplicar como nuevo registro
                </button>
              )}
              {r.kind === "presentation" && capabilities.manage && (
                <button
                  onClick={() =>
                    perform("record.share", {
                      clientId: r.client_id,
                      id: r.id,
                      shared: !r.shared_with_client,
                    })
                  }
                >
                  {r.shared_with_client
                    ? "Retirar acceso del cliente"
                    : "Autorizar lectura al cliente asignado"}
                </button>
              )}
            </div>
          </details>
        ))}
      <h4>Contrataciones y garantías</h4>
      {snapshot?.hires.map((h) => (
        <div className={styles.row} key={h.id}>
          <p>
            {name(allApplications.find((a) => a.id === h.application_id) ?? h)}{" "}
            · Ingreso {str(h.starts_at)} · Garantía{" "}
            {str(h.guarantee_ends) || "No configurada"}
          </p>
          <label>
            Seguimiento
            <select
              value={str(h.status)}
              onChange={(e) =>
                perform("hire.status", {
                  clientId: h.client_id,
                  id: h.id,
                  status: e.target.value,
                })
              }
            >
              {[
                "registered",
                "active_guarantee",
                "followup",
                "guarantee_finished",
                "replacement_requested",
                "replacement_in_progress",
                "concluded",
              ].map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
        </div>
      ))}
    </>
  );
}
