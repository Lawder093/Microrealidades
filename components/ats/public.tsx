"use client";
import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { useMicrohubAuth } from "@/components/microhub-auth-provider";
import { MicrotalentoWorkbench } from "@/components/microhub-workbench";
import { MicrohubAccess } from "@/components/microhub-access";
import { vacancyTypes } from "@/lib/ats/schema";
import { allProfileFields } from "@/lib/ats/profile";
import { talentCatalogPresentation } from "@/lib/talent-catalog";
import { downloadAgencyFile } from "@/lib/ats/pdf";
import styles from "./ats.module.css";
const endpoint = "/api/microtalento/publico";
async function send(body: unknown) {
  const r = await fetch(endpoint, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
    cache: "no-store",
  });
  const data = await r.json();
  if (!r.ok) throw Error(data.error || "No se pudo confirmar el envío.");
  return data;
}
export function TalentAgencyEntry() {
  const { session, loading } = useMicrohubAuth();
  if (loading) return <p role="status">Preparando MicroTalento…</p>;
  if (session)
    return (
      <>
        <section className="page-intro microtalento-intro">
          <p className="section-label">
            Microrealidades · Agencia y tecnología para el talento
          </p>
          <h1>
            Micro<em>talento.</em>
          </h1>
          <p>
            Reclutamiento, evaluaciones y seguimiento en tu espacio profesional.
          </p>
        </section>
        <MicrotalentoWorkbench atsEnabled />
      </>
    );
  return (
    <>
      <AgencyLanding />
      <section id="acceso" className={styles.publicSection}>
        <h2>Espacio profesional</h2>
        <MicrohubAccess product="Microtalento">{null}</MicrohubAccess>
      </section>
    </>
  );
}
export function AgencyLanding() {
  return (
    <div className={styles.landing}>
      <section className={styles.agencyHero}>
        <p className={styles.kicker}>
          MicroTalento · Reclutamiento y selección de talento
        </p>
        <h1>
          Encontramos el talento que tu empresa <em>necesita.</em>
        </h1>
        <p>
          Servicios profesionales de reclutamiento con enfoque personalizado,
          estratégico y orientado a resultados.
        </p>
        <p>Tecnología para el talento.</p>
        <div className={styles.actions}>
          <a className={styles.primaryLink} href="#solicitud">
            Solicitar reclutamiento
          </a>
          <a href="#servicios">Conocer nuestros servicios</a>
          <Link href="/microtalento/vacantes">Ver vacantes</Link>
          <a href="#acceso">Ingresar a mi espacio</a>
        </div>
      </section>
      <section className={styles.publicSection} id="servicios">
        <p className={styles.kicker}>Quiénes somos</p>
        <h2>
          Una búsqueda situada.
          <br />
          Un proceso <em>compartido.</em>
        </h2>
        <p>
          MicroTalento es una agencia independiente que apoya a las empresas en
          la búsqueda, evaluación y selección de talento, adaptándose a los
          requerimientos específicos de cada posición.
        </p>
        <p>
          Trabajamos mediante búsqueda activa y presentamos candidatos
          previamente entrevistados y evaluados según las necesidades del puesto
          para facilitar decisiones humanas.
        </p>
        <h3>¿Qué posiciones reclutamos?</h3>
        <p>{vacancyTypes.join(" · ")}.</p>
        <p>
          La cobertura nacional, capacidad y condiciones se confirman para cada
          proyecto.
        </p>
        <div className={styles.twoWays}>
          <div>
            <h3>Reclutamiento y selección</h3>
            <p>
              Levantamiento de perfil, búsqueda activa, entrevistas por
              competencias, preselección, evaluaciones pertinentes, referencias
              autorizadas, presentación, coordinación de entrevistas y
              seguimiento.
            </p>
          </div>
          <div>
            <h3>Software y evaluación</h3>
            <p>
              Organiza baterías, aplicaciones individuales, seguimiento y
              reportes. Integra la evidencia con la entrevista y la revisión
              profesional; una puntuación experimental no determina una
              contratación.
            </p>
          </div>
        </div>
        <p>
          Según la complejidad se acuerda una primera presentación individual,
          dupla, terna o grupo para procesos masivos.
        </p>
      </section>
      <section className={styles.publicSection}>
        <h2>
          Así trabajamos <em>contigo.</em>
        </h2>
        <ol className={styles.process}>
          {[
            "Levantamiento del perfil",
            "Confirmación de condiciones y acuerdos",
            "Publicación y búsqueda activa",
            "Primera presentación de candidatos",
            "Entrevistas con el cliente",
            "Expedientes y seguimiento",
          ].map((s, i) => (
            <li key={s}>
              <span>0{i + 1}</span>
              {s}
            </li>
          ))}
        </ol>
        <h3>Condiciones del servicio</h3>
        <dl>
          <div>
            <dt>Primera presentación</dt>
            <dd>
              Estimación de 7 a 10 días hábiles desde la confirmación del perfil
              y el inicio del servicio, sujeta a complejidad y disponibilidad.
              No es una garantía de contratación en ese plazo.
            </dd>
          </div>
          <div>
            <dt>Garantía acordada</dt>
            <dd>
              Un mes para posiciones operativas; tres meses para ejecutivas y
              superiores. Otros niveles y reposiciones conforme a las
              condiciones contratadas.
            </dd>
          </div>
          <div>
            <dt>Forma de pago</dt>
            <dd>
              50% al iniciar y 50% al ingreso del candidato. Honorarios según
              perfil, volumen y condiciones cotizadas. Esta página no realiza
              cobros.
            </dd>
          </div>
        </dl>
      </section>
      <section className={styles.publicSection}>
        <h2>
          Tecnología para <em>el talento.</em>
        </h2>
        <p>
          Perfil de puesto → Evaluaciones pertinentes → Seguimiento → Reportes →
          Decisión humana.
        </p>
        <p>
          Menos tareas administrativas repetitivas, información organizada y
          evaluaciones contextualizadas. Las herramientas acompañan al equipo;
          no garantizan éxito laboral ni predicen permanencia.
        </p>
      </section>
      <section id="solicitud" className={styles.publicSection}>
        <p className={styles.kicker}>Te orientamos</p>
        <h2>
          Hablemos de <em>tu vacante.</em>
        </h2>
        <p>
          ¿Necesitas contratar personal, pero no sabes por dónde comenzar? Te
          ayudamos a definir el perfil y diseñar una estrategia adecuada para tu
          empresa.
        </p>
        <BusinessIntake />
      </section>
    </div>
  );
}
function BusinessIntake() {
  const [config, setConfig] = useState<{
      notice: string;
      noticeVersion: string;
      contactEnabled: boolean;
    } | null>(null),
    [error, setError] = useState(""),
    [received, setReceived] = useState(false),
    [busy, setBusy] = useState(false),
    [requestKey] = useState(() => crypto.randomUUID());
  useEffect(() => {
    fetch(endpoint + "?action=configuration", { cache: "no-store" })
      .then(async (r) => {
        const d = await r.json();
        if (!r.ok) throw Error(d.error);
        setConfig(d);
      })
      .catch(() =>
        setError(
          "El canal de solicitudes aún no está habilitado. Puedes volver a consultarlo más tarde.",
        ),
      );
  }, []);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    try {
      const d = Object.fromEntries(f);
      await send({
        action: "lead",
        data: {
          company: d.company,
          name: d.name,
          email: d.email,
          phone: d.phone,
          positionType: d.positionType,
          positions: Number(d.positions),
          need: d.need,
          consent: d.consent === "on",
          requestKey,
        },
      });
      setReceived(true);
      setError("");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  if (received)
    return (
      <p role="status">
        Tu solicitud quedó registrada correctamente. El equipo responsable podrá
        consultarla en su CRM.
      </p>
    );
  return (
    <>
      {error && <p role="alert">{error}</p>}
      {config?.contactEnabled ? (
        <form className={styles.formGrid} onSubmit={(e) => void submit(e)}>
          <label className={styles.field}>
            Empresa
            <input name="company" required />
          </label>
          <label className={styles.field}>
            Nombre del contacto
            <input name="name" required />
          </label>
          <label className={styles.field}>
            Correo
            <input name="email" type="email" required />
          </label>
          <label className={styles.field}>
            Teléfono
            <input name="phone" type="tel" required minLength={7} />
          </label>
          <label className={styles.field}>
            Tipo de posición
            <select name="positionType">
              {vacancyTypes.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </label>
          <label className={styles.field}>
            Personas estimadas
            <input
              name="positions"
              type="number"
              min={1}
              max={10000}
              defaultValue={1}
              required
            />
          </label>
          <label className={styles.field}>
            Cuéntanos brevemente qué necesitas
            <textarea name="need" required minLength={10} />
          </label>
          <details>
            <summary>Aviso de privacidad · {config.noticeVersion}</summary>
            <p>{config.notice}</p>
          </details>
          <label className={styles.check}>
            <input name="consent" type="checkbox" required />
            He consultado el aviso para registrar esta solicitud.
          </label>
          <button disabled={busy}>
            {busy ? "Registrando…" : "Enviar solicitud de reclutamiento"}
          </button>
        </form>
      ) : (
        !error && (
          <p role="status">
            El formulario requiere un aviso y un canal receptor configurados
            antes de aceptar solicitudes.
          </p>
        )
      )}
    </>
  );
}
export function PublicVacancies() {
  const [jobs, setJobs] = useState<Array<Record<string, unknown>>>([]),
    [query, setQuery] = useState(""),
    [mode, setMode] = useState(""),
    [error, setError] = useState(""),
    [loading, setLoading] = useState(true);
  useEffect(() => {
    fetch(endpoint, { cache: "no-store" })
      .then(async (r) => {
        const d = await r.json();
        if (!r.ok) throw Error(d.error);
        setJobs(d);
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);
  const visible = jobs.filter(
    (j) =>
      (!query ||
        [j.title, j.location, j.type].some((v) =>
          String(v ?? "")
            .toLowerCase()
            .includes(query.toLowerCase()),
        )) &&
      (!mode || j.modality === mode),
  );
  return (
    <section className={styles.publicSection}>
      <h1>
        Vacantes <em>disponibles.</em>
      </h1>
      <div className={styles.filters}>
        <label>
          Buscar posición, área o ubicación
          <input value={query} onChange={(e) => setQuery(e.target.value)} />
        </label>
        <label>
          Modalidad
          <select value={mode} onChange={(e) => setMode(e.target.value)}>
            <option value="">Todas</option>
            <option>Presencial</option>
            <option>Híbrida</option>
            <option>Remota</option>
          </select>
        </label>
      </div>
      {error && <p role="alert">{error}</p>}
      {loading && <p role="status">Consultando vacantes vigentes…</p>}
      {!loading && !error && !visible.length && (
        <p>No hay vacantes publicadas con estos filtros.</p>
      )}
      {visible.map((j) => (
        <article className={styles.row} key={String(j.slug)}>
          <p className={styles.kicker}>{String(j.code)}</p>
          <h2>{String(j.title)}</h2>
          <p>
            {String(j.location ?? "")} · {String(j.modality ?? "")}
          </p>
          <Link href={"/microtalento/vacantes/" + j.slug}>
            Conocer la vacante y postularme
          </Link>
        </article>
      ))}
    </section>
  );
}
export function PublicApplication({
  token,
  slug,
}: {
  token?: string;
  slug?: string;
}) {
  const [job, setJob] = useState<Record<string, unknown> | null>(null),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [receipt, setReceipt] = useState<Record<string, unknown> | null>(null),
    [recovery, setRecovery] = useState(""),
    [optional, setOptional] = useState<string[]>([]),
    [requestKey, setRequestKey] = useState("");
  useEffect(() => {
    let key = "";
    try {
      key = sessionStorage.getItem("ats-intake:" + String(token ?? slug)) ?? "";
      if (!key) {
        key = crypto.randomUUID();
        sessionStorage.setItem("ats-intake:" + String(token ?? slug), key);
      }
    } catch {
      key = crypto.randomUUID();
    }
    const initial = setTimeout(() => setRequestKey(key), 0);
    fetch(
      endpoint +
        "?" +
        (token
          ? "token=" + encodeURIComponent(token)
          : "slug=" + encodeURIComponent(slug ?? "")),
      { cache: "no-store" },
    )
      .then(async (r) => {
        const d = await r.json();
        if (!r.ok) throw Error(d.error);
        setJob(d);
      })
      .catch((e) => setError(e.message));
    return () => clearTimeout(initial);
  }, [token, slug]);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    try {
      const r = await send({
        action: "apply",
        token,
        slug,
        optional,
        data: {
          name: f.get("name"),
          contact: f.get("contact"),
          contactType: f.get("contactType"),
          consent: f.get("consent") === "on",
          adult: f.get("adult") === "on",
          requestKey,
        },
      });
      setReceipt(r);
      setError("");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function resume() {
    setBusy(true);
    try {
      setReceipt(await send({ action: "resume", recovery }));
      setError("");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  if (receipt)
    return (
      <section className={styles.publicSection}>
        <p className={styles.kicker}>Postulación registrada</p>
        <h1>
          Tu proceso,
          <br />
          <em>paso a paso.</em>
        </h1>
        <p role="status">
          Tu postulación quedó recibida. Identificador:{" "}
          {String(receipt.applicationId)}
        </p>
        <p>
          Guarda tu acceso privado para continuar en otro navegador. Quien lo
          tenga podrá acceder a esta postulación; no lo compartas.
        </p>
        <label className={styles.field}>
          Código de recuperación
          <input
            readOnly
            value={String(receipt.recoveryCode)}
            onFocus={(e) => e.target.select()}
          />
        </label>
        <div className={styles.actions}>
          <button
            onClick={() =>
              downloadAgencyFile(
                "acceso-privado-microtalento.txt",
                `MicroTalento · Acceso privado\nPostulación: ${receipt.applicationId}\nRecuperación: ${receipt.recoveryCode}\nRegresa a ${location.origin}${location.pathname}\nNo compartas este archivo. No constituye un resultado de evaluación.`,
                "text/plain",
              )
            }
          >
            Descargar mi acceso privado
          </button>
          {receipt.evaluationPath ? (
            <Link
              className={styles.primaryLink}
              href={String(receipt.evaluationPath)}
            >
              Continuar a mi evaluación individual
            </Link>
          ) : (
            <p>
              {receipt.completedAt
                ? "Tu evaluación fue recibida."
                : "Este proceso no requiere una evaluación adicional en este momento."}
            </p>
          )}
          <button
            onClick={async () => {
              await send({ action: "forget" });
              setReceipt(null);
              setRecovery("");
              const key = crypto.randomUUID();
              setRequestKey(key);
              try {
                sessionStorage.setItem(
                  "ats-intake:" + String(token ?? slug),
                  key,
                );
              } catch {}
            }}
          >
            Terminar sesión en este equipo
          </button>
        </div>
      </section>
    );
  const profile = (job?.profile ?? {}) as Record<string, unknown>,
    tests = (job?.evaluations ?? []) as Array<{
      testId: string;
      required?: boolean;
    }>;
  return (
    <section className={styles.publicSection}>
      <p className={styles.kicker}>MicroTalento · Participación voluntaria</p>
      <h1>{job ? String(job.title) : "Tu siguiente proceso."}</h1>
      {error && <p role="alert">{error}</p>}
      {job && (
        <>
          <dl>
            {Object.entries(profile)
              .filter(([k]) => k !== "title")
              .map(([k, v]) => (
                <div key={k}>
                  <dt>
                    {allProfileFields.find((f) => f.key === k)?.label ?? k}
                  </dt>
                  <dd>{Array.isArray(v) ? v.join(" · ") : String(v)}</dd>
                </div>
              ))}
          </dl>
          <p>
            Esta entrada admite varias personas. Cada postulación y evaluación
            es independiente. No se muestran respuestas ni puntuaciones de otras
            candidaturas.
          </p>
          <form onSubmit={(e) => void submit(e)} className={styles.formGrid}>
            <label className={styles.field}>
              Nombre completo
              <input
                name="name"
                required
                minLength={2}
                maxLength={160}
                autoComplete="name"
              />
            </label>
            <label className={styles.field}>
              Forma de contacto
              <select name="contactType">
                <option value="email">Correo electrónico</option>
                <option value="phone">Teléfono</option>
              </select>
            </label>
            <label className={styles.field}>
              Correo o teléfono de contacto
              <input name="contact" required minLength={5} maxLength={254} />
            </label>
            <p>
              El contacto queda declarado y pendiente de verificación
              independiente. No se enviarán mensajes automáticos desde este
              formulario.
            </p>
            {tests.some((t) => t.required === false) && (
              <fieldset>
                <legend>Evaluaciones opcionales</legend>
                {tests
                  .filter((t) => t.required === false)
                  .map((t) => (
                    <label key={t.testId} className={styles.check}>
                      <input
                        type="checkbox"
                        checked={optional.includes(t.testId)}
                        onChange={(e) =>
                          setOptional((s) =>
                            e.target.checked
                              ? [...s, t.testId]
                              : s.filter((x) => x !== t.testId),
                          )
                        }
                      />
                      {talentCatalogPresentation.find((x) => x.id === t.testId)
                        ?.name ?? t.testId}
                    </label>
                  ))}
              </fieldset>
            )}
            <details>
              <summary>
                Aviso de privacidad · {String(job.noticeVersion ?? "")}
              </summary>
              <p>{String(job.notice ?? "")}</p>
            </details>
            <label className={styles.check}>
              <input name="consent" type="checkbox" required />
              He consultado el aviso y acepto registrar mi postulación para este
              proceso.
            </label>
            <label className={styles.check}>
              <input name="adult" type="checkbox" required />
              Declaro tener 18 años o más.
            </label>
            <button disabled={busy || !requestKey || !job.notice}>
              {busy ? "Confirmando registro…" : "Registrar mi postulación"}
            </button>
          </form>
        </>
      )}
      <details>
        <summary>Ya tengo una postulación: recuperar mi acceso</summary>
        <p>
          Introduce el código privado que guardaste. El nombre y el correo no se
          utilizan como contraseña.
        </p>
        <label className={styles.field}>
          Código de recuperación
          <input
            value={recovery}
            onChange={(e) => setRecovery(e.target.value.trim())}
            autoComplete="off"
          />
        </label>
        <button disabled={busy} onClick={() => void resume()}>
          Continuar mi postulación
        </button>
      </details>
      <p>
        En equipos compartidos, descarga tu acceso y termina la sesión. Las
        evaluaciones experimentales no constituyen diagnósticos ni decisiones
        automáticas de contratación.
      </p>
    </section>
  );
}
