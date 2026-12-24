"use client";
import { ResearchField } from "./field";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import type {
  ResearchConsent,
  ResearchAnswers,
  ResearchAnswer,
  PublicResearchInstrument,
} from "@/lib/research/schema";
import type { PublicResearchState } from "@/lib/research/client-types";
import { ResearchQuestion } from "./question";
import { saveResearchFile } from "./client-utils";
import styles from "./research.module.css";
type Landing = {
  campaign: {
    name: string;
    objective: string;
    population: string;
    synthetic: boolean;
    opensAt: string;
    closesAt: string;
    demographics: Array<{ key: string; label: string; options: string[] }>;
  };
  consent: { id: string; definition: ResearchConsent };
  instruments: Array<
    PublicResearchInstrument & { id: string; version: number }
  >;
  hasRun: boolean;
};
const consentLabels: Record<keyof ResearchConsent, string> = {
  title: "Consentimiento informado",
  responsible: "Responsable de investigación",
  contact: "Contacto de investigación",
  purpose: "Propósito",
  procedure: "Procedimiento",
  risks: "Riesgos y molestias",
  voluntary: "Participación voluntaria",
  dataUse: "Uso de las respuestas",
  withdrawal: "Retiro y derechos",
  retention: "Conservación",
  ethicsReference: "Autorización o referencia ética",
};
type Session = PublicResearchState["sessions"][number];
export function ResearchParticipant({
  slug,
  invitationToken,
  privateToken,
}: {
  slug: string;
  invitationToken?: string;
  privateToken?: string;
}) {
  const router = useRouter();
  const [landing, setLanding] = useState<Landing | null>(null),
    [state, setState] = useState<PublicResearchState | null>(null),
    [recovery, setRecovery] = useState(""),
    [error, setError] = useState(""),
    [pending, setPending] = useState(false),
    [loadState, setLoadState] = useState(true),
    [index, setIndex] = useState(0),
    [answers, setAnswers] = useState<ResearchAnswers>({}),
    [saveStatus, setSaveStatus] = useState(""),
    [intro, setIntro] = useState(true),
    [confirmEnd, setConfirmEnd] = useState(false);
  const active = state?.sessions.find((s) => s.status !== "completed"),
    current = useRef<Session | null>(null),
    local = useRef<ResearchAnswers>({}),
    ack = useRef<ResearchAnswers>({}),
    revision = useRef(0),
    saving = useRef<Promise<void> | null>(null),
    timer = useRef<ReturnType<typeof setTimeout> | null>(null),
    retry = useRef<{
      saveKey: string;
      revision: number;
      responses: ResearchAnswers;
    } | null>(null),
    alive = useRef(true);
  const call = useCallback(
    async <T,>(action: string, data: Record<string, unknown> = {}) => {
      const response = await fetch("/api/investigacion/participar", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          slug,
          ...(invitationToken ? { invitationToken } : {}),
          ...(privateToken ? { privateToken } : {}),
          ...data,
        }),
      });
      const result = await response.json();
      if (!response.ok)
        throw Error(
          result.error ??
            "No se pudo conectar. El avance confirmado permanece guardado.",
        );
      return result as T;
    },
    [slug, invitationToken, privateToken],
  );
  const accept = useCallback((next: PublicResearchState) => {
    const session = next.sessions.find((s) => s.status !== "completed") ?? null;
    current.current = session;
    local.current = structuredClone(session?.responses ?? {});
    ack.current = structuredClone(session?.responses ?? {});
    revision.current = session?.revision ?? 0;
    retry.current = null;
    setAnswers(local.current);
    setState(next);
    setIndex(0);
    setConfirmEnd(false);
    setIntro(true);
    setSaveStatus(session?.startedAt ? "Avance confirmado recuperado." : "");
  }, []);
  const load = useCallback(async () => {
    try {
      const data = await call<Landing>("landing");
      setError("");
      setLanding(data);
      if (data.hasRun) {
        accept((await call<{ state: PublicResearchState }>("load")).state);
      } else {
        setState(null);
        const storageKey = "micro-research-opening:" + slug;
        let key: string;
        try {
          key = sessionStorage.getItem(storageKey) ?? crypto.randomUUID();
          sessionStorage.setItem(storageKey, key);
        } catch {
          key = crypto.randomUUID();
        }
        await call("open", { openingKey: key });
      }
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "No se pudo cargar la campaña.",
      );
    } finally {
      setLoadState(false);
    }
  }, [call, accept, slug]);
  // Diferir el inicio permite cancelar el primer montaje de Strict Mode sin duplicar solicitudes.
  useEffect(() => {
    alive.current = true;
    const start = window.setTimeout(() => void load(), 0);
    return () => {
      alive.current = false;
      window.clearTimeout(start);
      if (timer.current) clearTimeout(timer.current);
    };
  }, [load]);
  const flush = useCallback(async () => {
    if (saving.current) return saving.current;
    const task = (async () => {
      await Promise.resolve();
      try {
        if (timer.current) clearTimeout(timer.current);
        while (
          current.current?.status === "started" &&
          (retry.current ||
            JSON.stringify(local.current) !== JSON.stringify(ack.current))
        ) {
          setSaveStatus("Guardando en el servidor…");
          const data = retry.current ?? {
            saveKey: crypto.randomUUID(),
            revision: revision.current,
            responses: structuredClone(local.current),
          };
          retry.current = data;
          const saved = await call<{ revision: number }>("progress", {
            sessionId: current.current.id,
            ...data,
          });
          revision.current = saved.revision;
          ack.current = structuredClone(data.responses);
          retry.current = null;
        }
        if (alive.current)
          setSaveStatus("Respuestas confirmadas en el servidor.");
      } catch (error) {
        if (alive.current) {
          setSaveStatus(
            "Hay respuestas pendientes de confirmar. Conserva esta pestaña abierta.",
          );
          setError(
            error instanceof Error ? error.message : "Error de conexión.",
          );
        }
        throw error;
      } finally {
        saving.current = null;
      }
    })();
    saving.current = task;
    return task;
  }, [call]);
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
        if (
          retry.current ||
          JSON.stringify(local.current) !== JSON.stringify(ack.current)
        ) {
          e.preventDefault();
          e.returnValue = "";
        }
      },
      online = () => {
        void flush()
          .then(() => setError(""))
          .catch(() => undefined);
      };
    window.addEventListener("beforeunload", warn);
    window.addEventListener("online", online);
    return () => {
      window.removeEventListener("beforeunload", warn);
      window.removeEventListener("online", online);
    };
  }, [flush]);
  // Las navegaciones internas de Next no disparan beforeunload: confirmar primero el avance.
  useEffect(() => {
    const navigate = (event: MouseEvent) => {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      )
        return;
      const anchor =
        event.target instanceof Element
          ? event.target.closest("a[href]")
          : null;
      if (
        !(anchor instanceof HTMLAnchorElement) ||
        anchor.target === "_blank" ||
        anchor.hasAttribute("download")
      )
        return;
      const next = new URL(anchor.href);
      if (
        next.origin !== location.origin ||
        next.href === location.href ||
        (!retry.current &&
          JSON.stringify(local.current) === JSON.stringify(ack.current))
      )
        return;
      event.preventDefault();
      event.stopPropagation();
      void flush()
        .then(() => router.push(next.pathname + next.search + next.hash))
        .catch(() => undefined);
    };
    document.addEventListener("click", navigate, true);
    return () => document.removeEventListener("click", navigate, true);
  }, [flush, router]);
  function change(id: string, value: ResearchAnswer) {
    local.current = { ...local.current, [id]: value };
    setAnswers(local.current);
    setSaveStatus("Respuesta pendiente de confirmar…");
    setError("");
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => void flush().catch(() => undefined), 550);
  }
  async function run(action: () => Promise<void>) {
    setPending(true);
    setError("");
    try {
      await action();
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "No se pudo completar. Tus respuestas confirmadas permanecen guardadas.",
      );
    } finally {
      setPending(false);
    }
  }
  const definition = active?.definition,
    order = active?.layout.items ?? [],
    item = definition?.items.find((i) => i.id === order[index]),
    value = item ? answers[item.id] : undefined,
    answered = Object.values(answers).filter(
      (v) => v !== null && v !== undefined && v !== "",
    ).length;
  return (
    <section className={styles.root}>
      <div className={styles.participant}>
        <p className={styles.label}>
          Microrealidades · Investigación experimental
        </p>
        <h1>{landing?.campaign.name ?? "Participación en investigación"}</h1>
        {landing?.campaign.synthetic && (
          <p className={styles.notice}>
            Demostración con datos sintéticos. No introduzcas respuestas
            personales reales.
          </p>
        )}
        {error && (
          <div role="alert" className={`${styles.notice} ${styles.error}`}>
            <p>{error}</p>
            <p>
              El avance confirmado se conserva. Si estás respondiendo, mantén
              esta pestaña abierta y reintenta el guardado.
            </p>
          </div>
        )}
        {loadState ? (
          <p role="status">Consultando la campaña…</p>
        ) : !landing ? (
          <>
            <button className={styles.secondary} onClick={() => void load()}>
              Reintentar carga
            </button>
            <p>
              Si ya participaste, puedes recuperar tu acceso con el código
              privado.
            </p>
          </>
        ) : null}
        {!state && !loadState && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const data = new FormData(e.currentTarget);
              void run(async () => {
                accept(
                  (
                    await call<{ state: PublicResearchState }>("recover", {
                      recoveryCode: String(data.get("recovery")).trim(),
                    })
                  ).state,
                );
              });
            }}
          >
            <details>
              <summary>Ya participé: recuperar mi avance</summary>
              <ResearchField className={styles.field}>
                Código privado de recuperación
                <input
                  name="recovery"
                  autoComplete="off"
                  minLength={40}
                  maxLength={90}
                />
              </ResearchField>
              <button className={styles.secondary} disabled={pending}>
                Recuperar acceso
              </button>
            </details>
          </form>
        )}
        {landing && !state && !loadState && (
          <>
            <section className={styles.panel}>
              <h2>Antes de participar</h2>
              <p>{landing.campaign.objective}</p>
              <p>Población: {landing.campaign.population}.</p>
              {landing.instruments.map((i) => (
                <article key={i.id} className={styles.listItem}>
                  <h3>{i.name}</h3>
                  <p>{i.description}</p>
                  <p>
                    {i.items.length} preguntas
                    {i.estimatedMinutes
                      ? " · aproximadamente " + i.estimatedMinutes + " minutos"
                      : ""}
                    .
                  </p>
                  <p>{i.limitations}</p>
                </article>
              ))}
            </section>
            <section className={styles.panel}>
              <h2>{landing.consent.definition.title}</h2>
              {Object.entries(consentLabels)
                .filter(([key]) => key !== "title")
                .map(([key, label]) => (
                  <div key={key}>
                    <h3>{label}</h3>
                    <p style={{ whiteSpace: "pre-wrap" }}>
                      {landing.consent.definition[key as keyof ResearchConsent]}
                    </p>
                  </div>
                ))}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const data = new FormData(e.currentTarget);
                  void run(async () => {
                    let beginKey: string;
                    const key = "micro-research-begin:" + slug;
                    try {
                      beginKey =
                        sessionStorage.getItem(key) ?? crypto.randomUUID();
                      sessionStorage.setItem(key, beginKey);
                    } catch {
                      throw Error(
                        "El navegador no permite conservar la referencia de recuperación de esta solicitud. Habilita el almacenamiento de esta sesión para iniciar con seguridad.",
                      );
                    }
                    const demographic = Object.fromEntries(
                      landing.campaign.demographics.flatMap((d) => {
                        const value = data.get("demographic:" + d.key);
                        return value ? [[d.key, String(value)]] : [];
                      }),
                    );
                    const result = await call<{
                      state: PublicResearchState;
                      recoveryCode?: string;
                    }>("begin", {
                      beginKey,
                      adult: data.get("adult") === "on",
                      consent: data.get("consent") === "on",
                      consentVersionId: landing.consent.id,
                      demographics: demographic,
                    });
                    accept(result.state);
                    if (result.recoveryCode) setRecovery(result.recoveryCode);
                  });
                }}
              >
                {landing.campaign.demographics.map((d) => (
                  <ResearchField className={styles.field} key={d.key}>
                    {d.label} (opcional)
                    <select name={"demographic:" + d.key} defaultValue="">
                      <option value="">Prefiero no responder</option>
                      {d.options.map((o) => (
                        <option key={o}>{o}</option>
                      ))}
                    </select>
                  </ResearchField>
                ))}
                <label className={styles.check}>
                  <input type="checkbox" name="adult" required />
                  Confirmo que tengo al menos 18 años.
                </label>
                <label className={styles.check}>
                  <input type="checkbox" name="consent" required />
                  He leído este consentimiento y acepto participar
                  voluntariamente en esta campaña.
                </label>
                <button className={styles.button} disabled={pending}>
                  Aceptar y obtener mi acceso
                </button>
                <p>
                  No se requiere una cuenta Micro ID. Puedes retirarte sin
                  penalización.
                </p>
              </form>
            </section>
          </>
        )}
        {recovery && (
          <section className={styles.panel}>
            <h2>Guarda tu código privado</h2>
            <p>
              Permite recuperar el avance en otro navegador y ejercer tus
              derechos. Guárdalo en un lugar privado; quien lo tenga podrá
              acceder a tu aplicación. No lo compartas con otras personas.
            </p>
            <p className={styles.recovery}>{recovery}</p>
            <div className={styles.toolbar}>
              <button
                className={styles.secondary}
                onClick={() =>
                  void run(async () => {
                    await navigator.clipboard.writeText(recovery);
                  })
                }
              >
                Copiar código privado
              </button>
              <button
                className={styles.secondary}
                onClick={() =>
                  saveResearchFile(
                    new Blob(
                      [
                        `Microrealidades · acceso privado de investigación\nCampaña: ${slug}\nCódigo: ${recovery}\nRecuperación y derechos: ${location.origin}/investigacion/privacidad\nNo compartas este archivo.`,
                      ],
                      { type: "text/plain" },
                    ),
                    "mi-acceso-privado.txt",
                  )
                }
              >
                Descargar mi código
              </button>
              <button className={styles.button} onClick={() => setRecovery("")}>
                Ya guardé mi código
              </button>
            </div>
          </section>
        )}
        {state && state.run.state === "withdrawn" && (
          <section className={styles.panel}>
            <h2>Participación retirada</h2>
            <p>
              Estas respuestas quedan excluidas de nuevos análisis. La solicitud
              de conservación o eliminación requiere revisión conforme al
              consentimiento.
            </p>
          </section>
        )}
        {state && state.run.state === "abandoned" && (
          <section className={styles.panel}>
            <h2>Participación pausada voluntariamente</h2>
            <p>
              Tu avance confirmado permanece guardado mientras la campaña
              permita continuar.
            </p>
            <button
              className={styles.button}
              disabled={pending}
              onClick={() =>
                void run(async () => {
                  await call("resume");
                  accept(
                    (await call<{ state: PublicResearchState }>("load")).state,
                  );
                })
              }
            >
              Retomar mi participación
            </button>
          </section>
        )}
        {state && state.run.state === "completed" && (
          <section className={styles.panel}>
            <h2>Gracias por participar</h2>
            <p>
              El servidor confirmó la recepción de los instrumentos completados.
            </p>
            {state.sessions.map((s) => (
              <article key={s.id}>
                <h3>{s.definition.name}</h3>
                {s.feedback.map((f, j) => (
                  <p key={j}>{f.text}</p>
                ))}
              </article>
            ))}
            <p>
              Esta participación experimental no genera un diagnóstico ni una
              comparación competitiva.
            </p>
            <Link className={styles.secondary} href="/">
              Volver a Microrealidades
            </Link>
          </section>
        )}
        {active &&
          state?.run.state === "active" &&
          !recovery &&
          (intro || active.status === "created") && (
            <section className={styles.panel}>
              <h2>{definition?.name}</h2>
              <p style={{ whiteSpace: "pre-wrap" }}>
                {definition?.instructions}
              </p>
              {definition?.blocks.map((b) => (
                <div key={b.id}>
                  {b.instructions && (
                    <p>
                      {b.name}: {b.instructions}
                    </p>
                  )}
                </div>
              ))}
              <p>
                {order.length} preguntas · versión {active.version}.{" "}
                {definition?.navigation.timeLimitMinutes
                  ? "Límite desde el primer inicio: " +
                    definition.navigation.timeLimitMinutes +
                    " minutos. Recuperar el acceso no reinicia ese límite."
                  : ""}
              </p>
              <button
                className={styles.button}
                disabled={pending}
                onClick={() =>
                  void run(async () => {
                    if (active.status === "created") {
                      const next = await call<{ state: PublicResearchState }>(
                        "start",
                        { sessionId: active.id },
                      );
                      accept(next.state);
                    }
                    setIntro(false);
                  })
                }
              >
                {active.status === "created"
                  ? "Comenzar instrumento"
                  : "Continuar instrumento"}
              </button>
            </section>
          )}
        {active &&
          state?.run.state === "active" &&
          !recovery &&
          !intro &&
          active.status === "started" &&
          item && (
            <section className={styles.panel}>
              <p>
                Pregunta {index + 1} de {order.length} · {answered} respuestas
                registradas en esta ventana
              </p>
              <div
                className={styles.progress}
                role="progressbar"
                aria-label="Recorrido del instrumento"
                aria-valuenow={index + 1}
                aria-valuemin={0}
                aria-valuemax={order.length}
              >
                <span
                  style={{ width: ((index + 1) / order.length) * 100 + "%" }}
                />
              </div>
              {!confirmEnd ? (
                <>
                  <ResearchQuestion
                    key={active.id + ":" + item.id}
                    item={item}
                    value={value}
                    onChange={(v) => change(item.id, v)}
                    optionOrder={active.layout.options[item.id]}
                    slug={slug}
                    focus
                  />
                  <div className={styles.toolbar}>
                    {definition?.navigation.back && (
                      <button
                        className={styles.secondary}
                        disabled={pending || index === 0}
                        onClick={() =>
                          void run(async () => {
                            await flush();
                            setIndex((i) => i - 1);
                          })
                        }
                      >
                        Anterior
                      </button>
                    )}
                    {!item.required && definition?.navigation.skipOptional && (
                      <button
                        className={styles.secondary}
                        disabled={pending}
                        onClick={() =>
                          void run(async () => {
                            change(item.id, null);
                            await flush();
                            if (index + 1 < order.length)
                              setIndex((i) => i + 1);
                            else setConfirmEnd(true);
                          })
                        }
                      >
                        Omitir pregunta
                      </button>
                    )}
                    <button
                      className={styles.button}
                      disabled={
                        pending ||
                        Boolean(
                          item.required &&
                          (value === undefined ||
                            value === null ||
                            value === ""),
                        )
                      }
                      onClick={() =>
                        void run(async () => {
                          await flush();
                          if (index + 1 < order.length) setIndex((i) => i + 1);
                          else setConfirmEnd(true);
                        })
                      }
                    >
                      {index + 1 < order.length ? "Siguiente" : "Revisar envío"}
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <h2>Confirmar envío</h2>
                  <p>
                    Se enviará la versión {active.version} con el avance
                    confirmado. Una vez recibida la aplicación, las respuestas
                    no se pueden editar.
                  </p>
                  <div className={styles.toolbar}>
                    <button
                      className={styles.secondary}
                      disabled={pending}
                      onClick={() => setConfirmEnd(false)}
                    >
                      Volver a las preguntas
                    </button>
                    <button
                      className={styles.button}
                      disabled={pending}
                      onClick={() =>
                        void run(async () => {
                          await flush();
                          accept(
                            (
                              await call<{ state: PublicResearchState }>(
                                "complete",
                                {
                                  sessionId: active.id,
                                  revision: revision.current,
                                },
                              )
                            ).state,
                          );
                        })
                      }
                    >
                      Confirmar y finalizar instrumento
                    </button>
                  </div>
                </>
              )}
              <p role="status">{saveStatus}</p>
              <div className={styles.toolbar}>
                <button
                  className={styles.secondary}
                  disabled={pending}
                  onClick={() =>
                    void run(async () => {
                      await flush();
                    })
                  }
                >
                  Reintentar guardado
                </button>
                <button
                  className={styles.secondary}
                  disabled={pending}
                  onClick={() => {
                    if (
                      window.confirm(
                        "Se sustituirá el avance pendiente de esta ventana por el confirmado en el servidor. ¿Continuar?",
                      )
                    )
                      void run(async () => {
                        accept(
                          (await call<{ state: PublicResearchState }>("load"))
                            .state,
                        );
                      });
                  }}
                >
                  Recuperar avance confirmado
                </button>
              </div>
            </section>
          )}
        {state && state.run.state === "active" && (
          <button
            className={styles.secondary}
            disabled={pending}
            onClick={() => {
              if (
                window.confirm(
                  "¿Quieres abandonar voluntariamente por ahora? Se conservará el avance confirmado.",
                )
              )
                void run(async () => {
                  await flush();
                  await call("abandon");
                  accept(
                    (await call<{ state: PublicResearchState }>("load")).state,
                  );
                });
            }}
          >
            Abandonar voluntariamente
          </button>
        )}
        <p className={styles.muted}>
          Las respuestas se conservan en el servidor tras la confirmación de
          guardado; no se guardan respuestas en el almacenamiento del navegador.
          Las ediciones aún no confirmadas requieren mantener esta pestaña
          abierta.
        </p>
        <p>
          <Link
            href={
              "/investigacion/privacidad?campana=" + encodeURIComponent(slug)
            }
          >
            Recuperación, copia de mis respuestas y retiro
          </Link>
        </p>
      </div>
    </section>
  );
}
