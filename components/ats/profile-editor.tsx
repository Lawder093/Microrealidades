"use client";
import { useEffect, useRef, useState } from "react";
import type { AtsRow } from "@/lib/ats/schema";
import {
  allProfileFields,
  profileSignature,
  profileSections,
  profileDifferences,
  profileNotice,
  publishableFields,
  publicationDraft,
  interviewQuestions,
  type ProfileData,
} from "@/lib/ats/profile";
import { agencyPdf, downloadAgencyFile } from "@/lib/ats/pdf";
import { AgencyField } from "./fields";
import styles from "./ats.module.css";
export type AgencyMutation = (
  action: string,
  data: Record<string, unknown>,
  refresh?: boolean,
) => Promise<Record<string, unknown>>;
export function ProfileEditor({
  vacancy,
  versions,
  mutate,
}: {
  vacancy: AtsRow;
  versions: AtsRow[];
  mutate: AgencyMutation;
}) {
  const [draft, setDraft] = useState<ProfileData>(
      vacancy.profile_draft as ProfileData,
    ),
    [step, setStep] = useState(0),
    [state, setState] = useState("Guardado en el servidor"),
    [error, setError] = useState(""),
    [channel, setChannel] = useState("Correo"),
    [reference, setReference] = useState(""),
    [date, setDate] = useState(""),
    [visibility, setVisibility] = useState<Record<string, boolean>>(
      (vacancy.visibility as Record<string, boolean>) ?? {},
    ),
    [link, setLink] = useState(""),
    [notice, setNotice] = useState(String(vacancy.notice ?? "")),
    [noticeVersion, setNoticeVersion] = useState(
      String(vacancy.notice_version ?? ""),
    ),
    [expires, setExpires] = useState(""),
    [confirmed, setConfirmed] = useState(vacancy.profile_state === "confirmed");
  const revision = useRef(Number(vacancy.revision)),
    saved = useRef(profileSignature(draft)),
    queue = useRef(Promise.resolve()),
    attempt = useRef<{ payload: string; key: string } | null>(null);
  const section = profileSections[step],
    filled = profileSections.filter((s) =>
      s.fields.some((f) => draft[f.key] !== undefined && draft[f.key] !== ""),
    ),
    latest = versions
      .filter((v) => v.vacancy_id === vacancy.id)
      .sort((a, b) => Number(b.revision) - Number(a.revision))[0];
  const differences = latest
    ? profileDifferences(latest.definition as ProfileData, draft)
    : [];
  function save(value: ProfileData) {
    const payload = profileSignature(value);
    const task = queue.current.then(async () => {
      if (payload === saved.current) return;
      setState("Guardando…");
      const key =
        attempt.current?.payload === payload
          ? attempt.current.key
          : crypto.randomUUID();
      attempt.current = { payload, key };
      try {
        const result = await mutate(
          "profile.save",
          {
            clientId: vacancy.client_id,
            id: vacancy.id,
            expected: revision.current,
            requestKey: key,
            definition: value,
          },
          false,
        );
        revision.current = Number(result.revision);
        saved.current = payload;
        attempt.current = null;
        setState("Guardado en el servidor");
        setConfirmed(false);
        setError("");
      } catch (e) {
        setState("No se pudo confirmar el guardado");
        setError(
          e instanceof Error ? e.message : "Conserva el borrador y reintenta.",
        );
        throw e;
      }
    });
    queue.current = task.catch(() => {});
    return task;
  }
  useEffect(() => {
    if (profileSignature(draft) === saved.current) return;
    const timer = setTimeout(() => {
      void save(draft).catch(() => {});
    }, 1300);
    return () =>
      clearTimeout(
        timer,
      ); /* La cola serializa revisiones; el guardado depende exclusivamente del borrador. */ // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft]);
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (profileSignature(draft) !== saved.current) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [draft]);
  useEffect(() => {
    // A status or battery update may advance the vacancy revision without changing the draft.
    // Never adopt a newer revision if another editor changed the actual profile.
    if (
      !attempt.current &&
      profileSignature(draft) === saved.current &&
      profileSignature(vacancy.profile_draft as ProfileData) === saved.current
    )
      revision.current = Math.max(revision.current, Number(vacancy.revision));
  }, [vacancy.revision, vacancy.profile_draft, draft, state]);
  function exportProfile() {
    const rows = profileSections.flatMap((s) => [
      s.title,
      ...s.fields
        .filter((f) => draft[f.key] !== undefined && draft[f.key] !== "")
        .map(
          (f) =>
            `${f.label}: ${Array.isArray(draft[f.key]) ? (draft[f.key] as string[]).join("; ") : String(draft[f.key])}`,
        ),
      "",
    ]);
    downloadAgencyFile(
      `levantamiento-${vacancy.code}.pdf`,
      agencyPdf("Levantamiento de perfil", [
        confirmed &&
        latest &&
        profileSignature(latest.definition as ProfileData) ===
          profileSignature(draft)
          ? "Versión confirmada según evidencia registrada"
          : "Borrador · pendiente de confirmación",
        "Información confidencial | Reclutamiento y selección de personal",
        ...rows,
        profileNotice,
      ]),
      "application/pdf",
    );
  }
  async function confirm() {
    try {
      await save(draft);
      const result = await mutate("profile.confirm", {
        clientId: vacancy.client_id,
        id: vacancy.id,
        expected: revision.current,
        evidence: { channel, reference, receivedAt: date },
      });
      revision.current = Number(result.revision);
      setConfirmed(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se confirmó el perfil.");
    }
  }
  return (
    <section className={styles.editor} aria-label="Levantamiento de perfil">
      <header>
        <p className={styles.kicker}>
          Información confidencial · {String(vacancy.code)}
        </p>
        <h3>Levantamiento de perfil</h3>
        <p role="status">
          {state} · {filled.length} de nueve secciones con información
        </p>
        <progress
          max={9}
          value={filled.length}
          aria-label="Secciones con información"
        />
      </header>
      <nav
        className={styles.sectionNav}
        aria-label="Secciones del levantamiento"
      >
        {profileSections.map((s, i) => (
          <button
            key={s.id}
            aria-current={step === i ? "step" : undefined}
            onClick={() => setStep(i)}
          >
            {i + 1}. {s.title}
          </button>
        ))}
        <button onClick={() => setStep(9)}>Resumen y confirmación</button>
      </nav>
      {error && (
        <div role="alert">
          <p>{error}</p>
          <button
            onClick={() =>
              downloadAgencyFile(
                "borrador-perfil.json",
                JSON.stringify(draft, null, 2),
                "application/json",
              )
            }
          >
            Conservar borrador en JSON
          </button>
          <button onClick={() => void save(draft).catch(() => {})}>
            Reintentar guardado
          </button>
        </div>
      )}
      {section ? (
        <div>
          <h4>
            {step + 1}. {section.title}
          </h4>
          <div className={styles.formGrid}>
            {section.fields
              .filter((f) => !f.when || draft[f.when] === true)
              .map((f) => (
                <AgencyField
                  key={f.key}
                  field={f}
                  value={draft[f.key]}
                  onChange={(value) =>
                    setDraft((d) => ({ ...d, [f.key]: value }))
                  }
                />
              ))}
          </div>
          {step === 1 && (
            <p>
              El neto es una estimación declarada; esta herramienta no calcula
              impuestos. Los datos económicos son privados salvo autorización
              individual.
            </p>
          )}
          {step === 5 && (
            <p>
              Semanas cotizadas y estudio socioeconómico se registran como
              solicitudes pendientes. No habilitan recopilación ni consultas
              externas.
            </p>
          )}
          {step === 7 && (
            <p>
              Las solicitudes de edad permanecen sin activar y no se utilizan
              para segmentar ni rechazar personas.
            </p>
          )}
        </div>
      ) : (
        <div>
          <h4>Revisión y confirmación</h4>
          <p>{profileNotice}</p>
          {profileSections.map((s) => (
            <details key={s.id}>
              <summary>{s.title}</summary>
              <dl>
                {s.fields
                  .filter((f) => draft[f.key] !== undefined)
                  .map((f) => (
                    <div key={f.key}>
                      <dt>{f.label}</dt>
                      <dd>
                        {Array.isArray(draft[f.key])
                          ? (draft[f.key] as string[]).join(" · ")
                          : String(draft[f.key])}
                      </dd>
                    </div>
                  ))}
              </dl>
            </details>
          ))}
          {differences.length > 0 && (
            <details>
              <summary>
                {differences.length} cambios respecto a la última versión
                confirmada
              </summary>
              {differences.map((d) => (
                <p key={d.key}>
                  <b>{d.label}</b>: {String(d.before)} → {String(d.after)}
                </p>
              ))}
            </details>
          )}
          <h4>Evidencia recibida del cliente</h4>
          <p>
            Registrar una confirmación no equivale a una firma digital del
            cliente.
          </p>
          <label className={styles.field}>
            Canal
            <select
              value={channel}
              onChange={(e) => setChannel(e.target.value)}
            >
              {["Correo", "Reunión", "Documento", "Otro canal autorizado"].map(
                (c) => (
                  <option key={c}>{c}</option>
                ),
              )}
            </select>
          </label>
          <label className={styles.field}>
            Fecha recibida
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </label>
          <label className={styles.field}>
            Referencia de la evidencia
            <textarea
              value={reference}
              onChange={(e) => setReference(e.target.value)}
            />
          </label>
          <button
            disabled={!date || reference.trim().length < 5}
            onClick={() => void confirm()}
          >
            Registrar confirmación recibida
          </button>
          <h4>Versiones confirmadas</h4>
          {versions
            .filter((v) => v.vacancy_id === vacancy.id)
            .map((v) => (
              <details key={v.id}>
                <summary>
                  Versión {String(v.revision)} ·{" "}
                  {new Date(String(v.created_at)).toLocaleDateString("es-MX")}
                </summary>
                <p>
                  Referencia:{" "}
                  {String(
                    (v.confirmation_evidence as Record<string, unknown>)
                      ?.reference ?? "",
                  )}
                </p>
                <button
                  onClick={() =>
                    downloadAgencyFile(
                      `perfil-version-${v.revision}.json`,
                      JSON.stringify(v, null, 2),
                      "application/json",
                    )
                  }
                >
                  Descargar esta versión
                </button>
              </details>
            ))}
        </div>
      )}
      <div className={styles.actions}>
        <button disabled={step === 0} onClick={() => setStep((s) => s - 1)}>
          Anterior
        </button>
        <button onClick={() => void save(draft).catch(() => {})}>
          Guardar borrador
        </button>
        <button onClick={exportProfile}>Descargar PDF</button>
        <button onClick={() => window.print()}>Imprimir</button>
        <button disabled={step === 9} onClick={() => setStep((s) => s + 1)}>
          Continuar
        </button>
      </div>
      <details>
        <summary>Generar publicación, preguntas y cédula</summary>
        <p>
          Solo se incorporan las condiciones autorizadas individualmente. Las
          solicitudes protegidas, contactos internos y acuerdos comerciales no
          se publican.
        </p>
        {publishableFields.map((key) => (
          <label key={key} className={styles.check}>
            <input
              type="checkbox"
              checked={visibility[key] === true}
              onChange={(e) =>
                setVisibility((s) => ({ ...s, [key]: e.target.checked }))
              }
            />
            Publicar:{" "}
            {allProfileFields.find((f) => f.key === key)?.label ?? key}
          </label>
        ))}
        <textarea
          aria-label="Borrador de publicación"
          rows={8}
          readOnly
          value={Object.entries(publicationDraft(draft, visibility))
            .map(
              ([k, v]) =>
                `${allProfileFields.find((f) => f.key === k)?.label ?? k}: ${Array.isArray(v) ? v.join("; ") : v}`,
            )
            .join("\n")}
        />
        <button
          onClick={() =>
            void mutate("vacancy.publish", {
              clientId: vacancy.client_id,
              id: vacancy.id,
              enabled: true,
              visibility,
            }).catch((e) => setError(e.message))
          }
        >
          Publicar vacante autorizada
        </button>
        <button
          disabled={
            !confirmed ||
            !latest ||
            profileSignature(latest.definition as ProfileData) !==
              profileSignature(draft)
          }
          onClick={() =>
            void mutate("record.save", {
              clientId: vacancy.client_id,
              vacancyId: vacancy.id,
              kind: "interview",
              data: {
                title: "Cédula base · " + String(draft.title),
                status: "Borrador",
                profileQuestions: interviewQuestions(draft)
                  .map((q) => q.question)
                  .join("\n"),
              },
            }).catch((e) => setError(e.message))
          }
        >
          Crear cédula base con el perfil confirmado
        </button>{" "}
        <button
          onClick={() =>
            downloadAgencyFile(
              "preguntas-entrevista.json",
              JSON.stringify(interviewQuestions(draft), null, 2),
              "application/json",
            )
          }
        >
          Descargar preguntas para revisión
        </button>
        <button
          onClick={() =>
            void mutate("template.save", {
              kind: "profile",
              name: String(draft.title) + " · Perfil",
              reason:
                "Copia reutilizable revisable; sin datos privados del cliente",
              shared: false,
              definition: {
                profile: Object.fromEntries(
                  Object.entries(draft).filter(
                    ([k]) =>
                      ![
                        "company",
                        "contact",
                        "contactRole",
                        "contactEmail",
                        "contactPhone",
                        "manager",
                        "grossSalary",
                        "netSalary",
                        "address",
                        "authorizedConditions",
                        "clientResponsible",
                        "agreementNotes",
                        "additionalAgreements",
                      ].includes(k),
                  ),
                ),
              },
            }).catch((e) => setError(e.message))
          }
        >
          Preparar plantilla privada para revisión
        </button>
      </details>
      <details>
        <summary>Enlace reutilizable del proceso</summary>
        <p>
          Cada persona tendrá su propia postulación y evaluación. Regenerar la
          liga invalida la entrada anterior; las evaluaciones individuales ya
          creadas se conservan.
        </p>
        <label className={styles.field}>
          Aviso aplicable
          <textarea
            rows={4}
            value={notice}
            onChange={(e) => setNotice(e.target.value)}
          />
        </label>
        <label className={styles.field}>
          Versión del aviso
          <input
            value={noticeVersion}
            onChange={(e) => setNoticeVersion(e.target.value)}
          />
        </label>
        <label className={styles.field}>
          Vigencia de la entrada
          <input
            type="datetime-local"
            value={expires}
            onChange={(e) => setExpires(e.target.value)}
          />
        </label>
        <div className={styles.actions}>
          <button
            onClick={async () => {
              try {
                const r = await mutate("vacancy.link", {
                  clientId: vacancy.client_id,
                  id: vacancy.id,
                  enabled: true,
                  regenerate: true,
                  notice,
                  noticeVersion,
                  expires: expires ? new Date(expires).toISOString() : "",
                });
                setLink(new URL(String(r.privateLink), location.origin).href);
              } catch (e) {
                setError((e as Error).message);
              }
            }}
          >
            Generar nueva liga reutilizable
          </button>
          <button
            onClick={async () => {
              try {
                const r = await mutate(
                  "vacancy.copy-link",
                  { clientId: vacancy.client_id, id: vacancy.id },
                  false,
                );
                const full = new URL(String(r.privateLink), location.origin)
                  .href;
                setLink(full);
                await navigator.clipboard.writeText(full);
              } catch (e) {
                setError((e as Error).message);
              }
            }}
          >
            Copiar liga vigente
          </button>
          <button
            onClick={() =>
              void mutate("vacancy.link", {
                clientId: vacancy.client_id,
                id: vacancy.id,
                enabled: false,
                notice,
                noticeVersion,
                expires: expires ? new Date(expires).toISOString() : null,
              }).catch((e) => setError(e.message))
            }
          >
            Desactivar entrada
          </button>
        </div>
        {link && (
          <label className={styles.field}>
            Liga para compartir
            <input readOnly value={link} onFocus={(e) => e.target.select()} />
          </label>
        )}
      </details>
    </section>
  );
}
