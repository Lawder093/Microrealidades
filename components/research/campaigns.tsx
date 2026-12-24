"use client";
import { ResearchField } from "./field";
/* eslint-disable @next/next/no-img-element -- QR SVG privado generado en servidor, no imagen remota. */
import { useEffect, useState } from "react";
import { useMicrohubAuth } from "@/components/microhub-auth-provider";
import {
  consentDefinition,
  demographicKeys,
  type ResearchConsent,
} from "@/lib/research/schema";
import type {
  ResearchSnapshot,
  ResearchCommand,
  ResearchRequest,
} from "@/lib/research/client-types";
import { saveResearchFile, researchDate } from "./client-utils";
import styles from "./research.module.css";
const consentLabels: Record<keyof ResearchConsent, string> = {
  title: "Título del consentimiento",
  responsible: "Responsable del proyecto",
  contact: "Contacto para dudas y derechos",
  purpose: "Propósito de la investigación",
  procedure: "Procedimiento y duración",
  risks: "Riesgos y molestias previsibles",
  voluntary: "Participación voluntaria",
  dataUse: "Uso y protección de los datos",
  withdrawal: "Procedimiento de retiro",
  retention: "Conservación y eliminación",
  ethicsReference: "Referencia de revisión ética o institucional",
};
const blankConsent = () =>
  Object.fromEntries(
    Object.keys(consentLabels).map((key) => [key, ""]),
  ) as ResearchConsent;
export function ResearchCampaigns({
  snapshot,
  command,
  request,
}: {
  snapshot: ResearchSnapshot;
  command: ResearchCommand;
  request: ResearchRequest;
}) {
  const { authFetch } = useMicrohubAuth(),
    [consent, setConsent] = useState<ResearchConsent>(blankConsent),
    [previousConsent, setPreviousConsent] = useState(""),
    [versions, setVersions] = useState<string[]>([]),
    [error, setError] = useState(""),
    [pending, setPending] = useState(false),
    [selected, setSelected] = useState(""),
    [link, setLink] = useState(""),
    [qr, setQr] = useState(""),
    [inviteLabel, setInviteLabel] = useState(""),
    [copied, setCopied] = useState(""),
    [demographics, setDemographics] = useState<
      Array<{
        key: (typeof demographicKeys)[number];
        label: string;
        options: string[];
      }>
    >([]);
  const campaign =
    snapshot.campaigns.find((c) => c.id === selected) ?? snapshot.campaigns[0];
  useEffect(
    () => () => {
      if (qr) URL.revokeObjectURL(qr);
    },
    [qr],
  );
  async function run(action: () => Promise<void>) {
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
  }
  async function copy(value: string) {
    setCopied("");
    try {
      await navigator.clipboard.writeText(value);
      setCopied("Texto copiado.");
    } catch {
      setError(
        "El navegador no permitió copiar. Puedes seleccionar y copiar el texto visible.",
      );
    }
  }
  async function showLink(invitationId?: string) {
    if (!campaign) return;
    const query = invitationId
      ? "invitationId=" + invitationId
      : "campaignId=" + campaign.id;
    const data = await request<{ link: string }>("?view=invitation&" + query);
    setLink(data.link);
    const response = await authFetch(
      "/api/investigacion/admin?view=qr&" + query,
    );
    if (!response.ok) {
      const error = await response.json();
      throw Error(error.error);
    }
    setQr(URL.createObjectURL(await response.blob()));
  }
  const invitationText =
    campaign && link
      ? `Hola. En Microrealidades estamos desarrollando nuevas herramientas de evaluación para profesionales y estudiantes de psicología. Te invitamos a participar voluntariamente en «${campaign.name}». Es un instrumento experimental y la participación está dirigida a personas adultas. ${campaign.synthetic ? "Esta campaña es una simulación: utiliza exclusivamente respuestas ficticias. " : ""}${campaign.configuration.objective}\n\nPuedes consultar el propósito y el consentimiento antes de decidir: ${link}\n\nLa participación no constituye un diagnóstico ni una decisión clínica o laboral.`
      : "";
  return (
    <div>
      {error && (
        <p role="alert" className={`${styles.notice} ${styles.error}`}>
          {error}
        </p>
      )}
      <details className={styles.panel}>
        <summary>Crear o revisar un consentimiento informado</summary>
        <p>
          Cada revisión genera una versión inmutable. Una campaña conserva el
          consentimiento exacto que fue aceptado.
        </p>
        <ResearchField className={styles.field}>
          Consentimiento anterior (opcional)
          <select
            value={previousConsent}
            onChange={(e) => {
              setPreviousConsent(e.target.value);
              const prior = snapshot.consents.find(
                (c) => c.id === e.target.value,
              );
              setConsent(
                prior ? structuredClone(prior.definition) : blankConsent(),
              );
            }}
          >
            <option value="">Crear un documento nuevo</option>
            {snapshot.consents.map((c) => (
              <option key={c.id} value={c.id}>
                {c.definition.title} · versión {c.version}
              </option>
            ))}
          </select>
        </ResearchField>
        <div className={styles.grid}>
          {(Object.keys(consentLabels) as Array<keyof ResearchConsent>).map(
            (key) => (
              <ResearchField className={styles.field} key={key}>
                {consentLabels[key]}
                <textarea
                  value={consent[key]}
                  maxLength={5000}
                  onChange={(e) =>
                    setConsent((current) => ({
                      ...current,
                      [key]: e.target.value,
                    }))
                  }
                />
              </ResearchField>
            ),
          )}
        </div>
        <button
          type="button"
          className={styles.button}
          disabled={pending}
          onClick={() =>
            void run(async () => {
              const parsed = consentDefinition.parse(consent);
              await command({
                action: "consent.create",
                definition: parsed,
                previousId: previousConsent || null,
              });
              setConsent(blankConsent());
              setPreviousConsent("");
            })
          }
        >
          Guardar versión del consentimiento
        </button>
      </details>
      <section className={styles.panel}>
        <h2>Nueva campaña de pilotaje</h2>
        <p className={styles.notice}>
          Inicialmente solo se aceptan participantes adultos.{" "}
          {snapshot.syntheticOnly
            ? "La recopilación real permanece bloqueada: esta instalación admite únicamente datos sintéticos."
            : "La activación real requiere el protocolo, las autorizaciones y el consentimiento correspondientes."}
        </p>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const form = new FormData(e.currentTarget);
            void run(async () => {
              await command({
                action: "campaign.create",
                configuration: {
                  name: String(form.get("name")),
                  objective: String(form.get("objective")),
                  population: String(form.get("population")),
                  modality: form.get("modality"),
                  versionIds: versions,
                  consentVersionId: form.get("consent"),
                  opensAt: new Date(String(form.get("opens"))).toISOString(),
                  closesAt: new Date(String(form.get("closes"))).toISOString(),
                  target: Number(form.get("target")),
                  retentionDays: Number(form.get("retention")),
                  feedback: form.get("feedback"),
                  synthetic:
                    snapshot.syntheticOnly || form.get("synthetic") === "on",
                  demographics,
                },
              });
            });
          }}
        >
          <div className={styles.grid}>
            <ResearchField className={styles.field}>
              Nombre de campaña
              <input name="name" required minLength={3} maxLength={200} />
            </ResearchField>
            <ResearchField className={styles.field}>
              Población destinataria
              <input
                name="population"
                required
                minLength={3}
                maxLength={3000}
              />
            </ResearchField>
            <ResearchField className={`${styles.field} ${styles.full}`}>
              Objetivo de investigación
              <textarea
                name="objective"
                required
                minLength={10}
                maxLength={6000}
              />
            </ResearchField>
            <ResearchField className={styles.field}>
              Modalidad de campaña
              <select name="modality">
                <option value="invitation">
                  Invitaciones individuales de un solo participante
                </option>
                <option value="private">
                  Privada con enlace compartido de campaña
                </option>
                <option value="open">Abierta mediante enlace público</option>
              </select>
            </ResearchField>
            <ResearchField className={styles.field}>
              Versión de consentimiento
              <select name="consent" required defaultValue="">
                <option value="" disabled>
                  Selecciona un consentimiento guardado
                </option>
                {snapshot.consents.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.definition.title} · versión {c.version}
                  </option>
                ))}
              </select>
            </ResearchField>
            <ResearchField className={styles.field}>
              Fecha y hora de apertura
              <input type="datetime-local" name="opens" required />
            </ResearchField>
            <ResearchField className={styles.field}>
              Fecha y hora de cierre
              <input type="datetime-local" name="closes" required />
            </ResearchField>
            <ResearchField className={styles.field}>
              Participantes objetivo
              <input
                type="number"
                name="target"
                min="1"
                max="100000"
                defaultValue={30}
                required
              />
            </ResearchField>
            <ResearchField className={styles.field}>
              Retención prevista en días
              <input
                type="number"
                name="retention"
                min="1"
                max="3650"
                defaultValue={90}
                required
              />
            </ResearchField>
            <ResearchField className={styles.field}>
              Resultados para participantes
              <select name="feedback">
                <option value="none">
                  No mostrar puntuaciones ni interpretación
                </option>
                <option value="authorized">
                  Solo retroalimentación expresamente aprobada en la versión
                </option>
              </select>
            </ResearchField>
            <label className={styles.check}>
              <input
                type="checkbox"
                name="synthetic"
                defaultChecked
                disabled={snapshot.syntheticOnly}
              />
              Campaña de datos sintéticos
            </label>
          </div>
          <fieldset>
            <legend>
              Instrumentos y versiones (una versión por instrumento)
            </legend>
            {snapshot.versionCatalog.length ? (
              snapshot.versionCatalog.map((v) => (
                <label className={styles.check} key={v.id}>
                  <input
                    type="checkbox"
                    checked={versions.includes(v.id)}
                    onChange={(e) =>
                      setVersions((current) =>
                        e.target.checked
                          ? [
                              ...current.filter(
                                (id) =>
                                  snapshot.versionCatalog.find(
                                    (entry) => entry.id === id,
                                  )?.instrumentId !== v.instrumentId,
                              ),
                              v.id,
                            ]
                          : current.filter((id) => id !== v.id),
                      )
                    }
                  />
                  {v.name} · versión {v.version} · {v.items} reactivos
                </label>
              ))
            ) : (
              <p>Primero guarda y sella una versión en el constructor.</p>
            )}
          </fieldset>
          <details>
            <summary>Variables sociodemográficas opcionales</summary>
            <p className={styles.muted}>
              No se solicitan nombres, correos ni teléfonos. Todas las variables
              pueden omitirse al participar.
            </p>
            {demographicKeys.map((key) => {
              const existing = demographics.find((d) => d.key === key);
              return (
                <div className={styles.listItem} key={key}>
                  <label className={styles.check}>
                    <input
                      type="checkbox"
                      checked={Boolean(existing)}
                      onChange={(e) =>
                        setDemographics((current) =>
                          e.target.checked
                            ? [
                                ...current,
                                {
                                  key,
                                  label: key,
                                  options: [
                                    "Prefiero no responder",
                                    "Otra categoría por definir",
                                  ],
                                },
                              ]
                            : current.filter((d) => d.key !== key),
                        )
                      }
                    />
                    {key}
                  </label>
                  {existing && (
                    <>
                      <ResearchField className={styles.field}>
                        Etiqueta de {key}
                        <input
                          value={existing.label}
                          onChange={(e) =>
                            setDemographics((current) =>
                              current.map((d) =>
                                d.key === key
                                  ? { ...d, label: e.target.value }
                                  : d,
                              ),
                            )
                          }
                        />
                      </ResearchField>
                      <ResearchField className={styles.field}>
                        Categorías de {key}, una por línea
                        <textarea
                          value={existing.options.join("\n")}
                          onChange={(e) =>
                            setDemographics((current) =>
                              current.map((d) =>
                                d.key === key
                                  ? {
                                      ...d,
                                      options: e.target.value
                                        .split("\n")
                                        .filter(Boolean),
                                    }
                                  : d,
                              ),
                            )
                          }
                        />
                      </ResearchField>
                    </>
                  )}
                </div>
              );
            })}
          </details>
          <button
            type="submit"
            className={styles.button}
            disabled={
              pending || versions.length === 0 || snapshot.consents.length === 0
            }
          >
            Crear campaña en borrador
          </button>
        </form>
      </section>
      <section className={styles.panel}>
        <h2>Campañas e invitaciones</h2>
        <ResearchField className={styles.field}>
          Campaña de trabajo
          <select
            value={campaign?.id ?? ""}
            onChange={(e) => {
              setSelected(e.target.value);
              setLink("");
              setQr("");
              setCopied("");
            }}
          >
            {snapshot.campaigns.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} · {c.status}
              </option>
            ))}
          </select>
        </ResearchField>
        {campaign ? (
          <>
            <p>
              <span className={styles.tag}>{campaign.status}</span> ·{" "}
              {campaign.configuration.modality} ·{" "}
              {campaign.synthetic
                ? "Datos sintéticos"
                : "Protocolo real autorizado"}
            </p>
            <p className={styles.muted}>
              Apertura: {researchDate(campaign.configuration.opensAt)}. Cierre:{" "}
              {researchDate(campaign.configuration.closesAt)}. El estado activo
              respeta también estas fechas.
            </p>
            <div className={styles.toolbar}>
              {[
                ["active", "Activar campaña"],
                ["paused", "Pausar nuevas participaciones"],
                ["closed", "Cerrar aplicaciones"],
                ["archived", "Archivar campaña"],
              ].map(([state, label]) => (
                <button
                  className={styles.secondary}
                  key={state}
                  type="button"
                  disabled={pending || campaign.status === state}
                  onClick={() =>
                    void run(async () => {
                      await command({
                        action: "campaign.state",
                        campaignId: campaign.id,
                        state,
                      });
                    })
                  }
                >
                  {label}
                </button>
              ))}
            </div>
            <p className={styles.muted}>
              Pausar impide nuevas inscripciones y permite terminar aplicaciones
              ya consentidas. Cerrar bloquea nuevos envíos; el avance recibido
              se conserva.
            </p>
            <div className={styles.toolbar}>
              <ResearchField className={styles.field}>
                Etiqueta interna de invitación, sin datos personales
                <input
                  value={inviteLabel}
                  maxLength={160}
                  onChange={(e) => setInviteLabel(e.target.value)}
                />
              </ResearchField>
              <button
                className={styles.button}
                type="button"
                disabled={pending}
                onClick={() =>
                  void run(async () => {
                    const created = await command({
                      action: "invitation.create",
                      campaignId: campaign.id,
                      label: inviteLabel,
                    });
                    await showLink(String(created.id));
                  })
                }
              >
                Generar invitación individual
              </button>
              {campaign.configuration.modality !== "invitation" && (
                <button
                  className={styles.secondary}
                  type="button"
                  disabled={pending}
                  onClick={() => void run(() => showLink())}
                >
                  Obtener enlace de campaña y QR
                </button>
              )}
            </div>
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <caption>Invitaciones de esta campaña</caption>
                <thead>
                  <tr>
                    <th>Referencia interna</th>
                    <th>Estado</th>
                    <th>Acceso</th>
                    <th>Retiro</th>
                  </tr>
                </thead>
                <tbody>
                  {snapshot.invitations
                    .filter((i) => i.campaign_id === campaign.id)
                    .map((i) => (
                      <tr key={i.id}>
                        <td>{i.label || i.id.slice(0, 8)}</td>
                        <td>
                          {i.claimed_at
                            ? "Utilizada; no reasignable"
                            : i.revoked_at
                              ? "Retirada"
                              : "Sin utilizar"}
                        </td>
                        <td>
                          <button
                            className={styles.secondary}
                            type="button"
                            disabled={
                              Boolean(i.claimed_at || i.revoked_at) || pending
                            }
                            onClick={() => void run(() => showLink(i.id))}
                          >
                            Ver enlace y QR
                          </button>
                        </td>
                        <td>
                          <button
                            className={styles.secondary}
                            type="button"
                            disabled={
                              Boolean(i.claimed_at || i.revoked_at) || pending
                            }
                            onClick={() =>
                              void run(async () => {
                                await command({
                                  action: "invitation.revoke",
                                  campaignId: campaign.id,
                                  invitationId: i.id,
                                });
                                setLink("");
                                setQr("");
                              })
                            }
                          >
                            Retirar invitación sin uso
                          </button>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
            {link && (
              <div className={styles.notice}>
                <ResearchField className={styles.field}>
                  Enlace de participación
                  <input
                    readOnly
                    value={link}
                    onFocus={(e) => e.currentTarget.select()}
                  />
                </ResearchField>
                <div className={styles.toolbar}>
                  <button
                    className={styles.button}
                    type="button"
                    onClick={() => void copy(link)}
                  >
                    Copiar enlace de participación
                  </button>
                  {qr && (
                    <button
                      className={styles.secondary}
                      type="button"
                      onClick={async () =>
                        saveResearchFile(
                          await (await fetch(qr)).blob(),
                          "qr-pilotaje.svg",
                        )
                      }
                    >
                      Descargar QR
                    </button>
                  )}
                </div>
                {qr && (
                  <>
                    <img
                      className={styles.questionImage}
                      src={qr}
                      width={300}
                      height={300}
                      alt="Código QR del enlace de participación seleccionado"
                    />
                  </>
                )}
                <ResearchField className={styles.field}>
                  Texto de invitación
                  <textarea readOnly value={invitationText} rows={8} />
                </ResearchField>
                <div className={styles.toolbar}>
                  <button
                    className={styles.secondary}
                    type="button"
                    onClick={() => void copy(invitationText)}
                  >
                    Copiar mensaje para WhatsApp
                  </button>
                  <button
                    className={styles.secondary}
                    type="button"
                    onClick={() =>
                      void copy(
                        "Asunto: Invitación a pilotaje experimental — Microrealidades\n\n" +
                          invitationText,
                      )
                    }
                  >
                    Copiar texto para correo
                  </button>
                  {campaign.configuration.modality === "open" && (
                    <button
                      className={styles.secondary}
                      type="button"
                      onClick={() => void copy(invitationText)}
                    >
                      Copiar texto para redes
                    </button>
                  )}
                </div>
                <p className={styles.muted}>
                  No se envían mensajes ni correos automáticamente. Comparte
                  enlaces individuales solo con la persona invitada.
                </p>
                <p role="status">{copied}</p>
              </div>
            )}
            {snapshot.publications.length > 0 &&
              campaign.configuration.modality === "open" && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const postId = new FormData(e.currentTarget).get("post");
                    void run(async () => {
                      await command({
                        action: "publication.link",
                        campaignId: campaign.id,
                        postId,
                      });
                    });
                  }}
                >
                  <h3>Vincular con una publicación revisada</h3>
                  <ResearchField className={styles.field}>
                    Artículo público
                    <select name="post">
                      {snapshot.publications.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.title}
                        </option>
                      ))}
                    </select>
                  </ResearchField>
                  <button
                    type="submit"
                    className={styles.secondary}
                    disabled={pending}
                  >
                    Añadir invitación contextual al artículo
                  </button>
                  <p className={styles.muted}>
                    La invitación se muestra únicamente mientras la campaña
                    permanezca abierta y vigente. No atribuye validación al
                    instrumento.
                  </p>
                </form>
              )}
          </>
        ) : (
          <p>
            No hay campañas creadas. Guarda primero un consentimiento y una
            versión del instrumento.
          </p>
        )}
      </section>
    </div>
  );
}
