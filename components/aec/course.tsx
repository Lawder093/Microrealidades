"use client";
import { ResearchField as AecField } from "@/components/research/field";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { useMicrohubAuth } from "@/components/microhub-auth-provider";
import {
  AEC_PATH,
  commonModules,
  communities,
  requestedSources,
} from "@/lib/aec/program";
import type { AecState, AecAdmin, AecCase } from "@/lib/aec/types";
import type { PublicAecCourse } from "@/lib/aec/schema";
import { AecActivity } from "./activity";
import styles from "./aec.module.css";
function saveFile(data: unknown) {
  const url = URL.createObjectURL(
      new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }),
    ),
    a = document.createElement("a");
  a.href = url;
  a.download = "AEC-registro-formativo.json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function complete(
  d: PublicAecCourse,
  mastered: string[],
  community: string | null,
) {
  return d.modules
    .filter((m) => m.community === community)
    .every((m) => m.questions.every((q) => mastered.includes(q.id)));
}
function unlocked(
  d: PublicAecCourse,
  mastered: string[],
  id: string,
  selected: string[],
) {
  const m = d.modules.find((m) => m.id === id);
  if (!m) return false;
  if (
    m.community &&
    (!complete(d, mastered, null) || !selected.includes(m.community))
  )
    return false;
  return d.modules
    .filter((v) => v.community === m.community)
    .slice(
      0,
      d.modules
        .filter((v) => v.community === m.community)
        .findIndex((v) => v.id === id),
    )
    .every((v) => v.questions.every((q) => mastered.includes(q.id)));
}
export function AecCourse({ enabled }: { enabled: boolean }) {
  const { session, loading, authFetch } = useMicrohubAuth(),
    [state, setState] = useState<AecState | null>(null),
    [moduleId, setModule] = useState("historia"),
    [questionId, setQuestion] = useState(""),
    [feedback, setFeedback] = useState<{
      understood: boolean;
      feedback: string;
      references: Array<{ sourceId: string; locator: string }>;
    } | null>(null),
    [error, setError] = useState(""),
    [pending, setPending] = useState(false),
    [admin, setAdmin] = useState<AecAdmin | null>(null),
    [selectedCase, setCase] = useState(""),
    [saved, setSaved] = useState(""),
    [caseDirty, setCaseDirty] = useState(false),
    [publicAvailability, setPublicAvailability] = useState<{
      enabled: boolean;
      sourceReady: boolean;
    } | null>(null);
  const resumedEnrollment = useRef<string | null>(null),
    requestGeneration = useRef(0),
    retry = useRef<{ serialized: string; key: string } | null>(null);
  const request = useCallback(
    async <T,>(query = "", body?: Record<string, unknown>) => {
      const r = await authFetch(
        "/api/aec" + query,
        body
          ? {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(body),
            }
          : undefined,
      );
      const data = await r.json();
      if (!r.ok) throw Error(data.error ?? "No se pudo conectar con AEC.");
      return data as T;
    },
    [authFetch],
  );
  const applyState = useCallback((data: AecState) => {
    setState(data);
    const key = data.userId + ":" + data.enrollment?.id;
    if (!data.enrollment || !data.course || resumedEnrollment.current === key)
      return;
    resumedEnrollment.current = key;
    const next = data.course.modules.find(
      (lesson) =>
        unlocked(
          data.course!,
          data.mastered,
          lesson.id,
          data.enrollment!.selected,
        ) && lesson.questions.some((item) => !data.mastered.includes(item.id)),
    );
    const previous = data.course.modules.find((lesson) =>
      lesson.questions.some((item) => item.id === data.history[0]?.item_id),
    );
    const resume = next ?? previous ?? data.course.modules[0];
    setModule(resume.id);
    setQuestion(
      resume.questions.find((item) => !data.mastered.includes(item.id))?.id ??
        "",
    );
    setCase("");
    setCaseDirty(false);
    setFeedback(null);
  }, []);
  const refresh = useCallback(async () => {
    const generation = ++requestGeneration.current;
    const data = await request<AecState>();
    if (generation === requestGeneration.current) applyState(data);
    return data;
  }, [request, applyState]);
  useEffect(() => {
    if (!enabled) return;
    let active = true;
    void fetch("/api/aec?view=status", { cache: "no-store" })
      .then((r) => r.json())
      .then((data) => {
        if (active) setPublicAvailability(data);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [enabled]);
  const userId = session?.user.id;
  useEffect(() => {
    if (!enabled || !userId) return;
    let active = true;
    void refresh().catch((e) => {
      if (active) setError(e.message);
    });
    return () => {
      active = false;
    };
  }, [enabled, userId, refresh]);
  async function run(action: () => Promise<void>) {
    setPending(true);
    setError("");
    try {
      await action();
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "No se pudo completar la operación.",
      );
    } finally {
      setPending(false);
    }
  }
  const safeState = state?.userId === userId ? state : null,
    d = safeState?.course,
    e = safeState?.enrollment,
    mastered = safeState?.mastered ?? [],
    m = d?.modules.find((m) => m.id === moduleId),
    q =
      m?.questions.find((q) => q.id === questionId) ??
      m?.questions.find((q) => !mastered.includes(q.id)) ??
      m?.questions[0],
    available = Boolean(enabled && safeState?.available.enabled && d);
  const refs = (references: Array<{ sourceId: string; locator: string }>) => (
    <ul className={styles.refs}>
      {references.map((r, i) => (
        <li key={i}>
          {d?.sources.find((s) => s.id === r.sourceId)?.title ?? r.sourceId} —{" "}
          {r.locator}
        </li>
      ))}
    </ul>
  );
  const openModule = (id: string, discardConfirmed = false) => {
    if (
      caseDirty &&
      !discardConfirmed &&
      !window.confirm("¿Descartar la reflexión que todavía no has enviado?")
    )
      return;
    setCaseDirty(false);
    setModule(id);
    const first = d?.modules
      .find((m) => m.id === id)
      ?.questions.find((q) => !mastered.includes(q.id));
    setQuestion(first?.id ?? "");
    setFeedback(null);
    setCase("");
    setSaved("");
  };
  return (
    <section className={styles.root} aria-labelledby="aec-welcome">
      <p className={styles.eyebrow}>
        AEC · Proyecto 01 · Educación y comunidad
      </p>
      <h2 id="aec-welcome">
        Aprender a acompañar,
        <br />
        construir en comunidad.
      </h2>
      <div className={styles.intro}>
        <p>
          El Acompañamiento Educativo Crítico es una propuesta orientada a
          comprender, acompañar y fortalecer los procesos educativos desde las
          realidades concretas de las personas y sus comunidades.
        </p>
        <p>
          Este curso ofrece una introducción al Escultismo Crítico Popular para
          quienes se incorporan a nuestros espacios educativos mediante el
          servicio social, las prácticas profesionales o la colaboración
          comunitaria.
        </p>
        <p>
          La propuesta del AEC se encuentra en desarrollo. El curso es
          formativo: no es una evaluación psicológica, no acredita competencia
          profesional y no autoriza por sí solo a trabajar con menores.
        </p>
      </div>
      <div className={styles.actions}>
        <a className={styles.button} href="#aec-learning">
          {available ? "Acceder al curso" : "Consultar la ruta de aprendizaje"}
        </a>
        <a className={styles.secondary} href="#aec-sources">
          Fuentes documentales
        </a>
      </div>
      <p>
        55–65 minutos estimados: 35–40 de tronco común y 20–25 de una
        especialización. Puedes realizar más comunidades sin repetir los
        contenidos comunes.
      </p>
      {!(
        safeState?.available.sourceReady || publicAvailability?.sourceReady
      ) && (
        <p className={styles.notice}>
          <strong>Curso en preparación documental.</strong> El temario está
          disponible para consulta. Las actividades y los casos se habilitarán
          tras el cotejo de fuentes y la revisión del equipo educativo.
        </p>
      )}
      <div className={styles.route}>
        <div>
          <h3>Tronco común</h3>
          <p>Seis módulos obligatorios · 18 reactivos previstos.</p>
          <ol className={styles.sequence}>
            {commonModules.map((v) => (
              <li key={v.id}>
                <h4>{v.title}</h4>
                <small>{v.count} reactivos</small>
                <ul>
                  {v.topics.map((t) => (
                    <li key={t}>{t}</li>
                  ))}
                </ul>
                {v.id === "proteccion" && (
                  <p className={styles.notice}>
                    Las cinco actividades de protección deben comprenderse
                    correctamente antes de avanzar. Los procedimientos concretos
                    se cotejarán con las políticas institucionales.
                  </p>
                )}
              </li>
            ))}
          </ol>
        </div>
        <div>
          <h3>Una comunidad, distintos caminos</h3>
          <p>
            Dos módulos y ocho reactivos por comunidad, más un caso integrador.
          </p>
          <div className={styles.communities}>
            {communities.map((c) => (
              <article className={styles.community} key={c.id}>
                <h4>{c.name}</h4>
                <p>
                  {d?.communityAges[c.id] ?? c.ages} · referencia orientativa
                  sujeta a revisión del CDE.
                </p>
                <ul>
                  {c.topics.map((t) => (
                    <li key={t}>{t}</li>
                  ))}
                </ul>
              </article>
            ))}
          </div>
        </div>
      </div>
      <div id="aec-learning" className={styles.workspace}>
        <h3>Tu recorrido formativo</h3>
        {loading ? (
          <p role="status">Comprobando Micro ID…</p>
        ) : !session ? (
          <>
            <p>
              Micro ID permite continuar y conservar tu avance de forma privada.
              No requiere contratar MicroHub ni una evaluación de MicroTalento.
            </p>
            {enabled && (
              <Link
                className={styles.button}
                href={
                  "/ingresar?next=" +
                  encodeURIComponent(AEC_PATH + "#aec-learning")
                }
              >
                Ingresar con Micro ID
              </Link>
            )}
          </>
        ) : (
          <>
            <p>
              El avance se guarda en tu registro privado únicamente después de
              la confirmación. No se almacena en el navegador ni constituye un
              expediente psicológico.
            </p>
            <div className={styles.actions}>
              {enabled && (
                <button
                  className={styles.secondary}
                  disabled={pending}
                  onClick={() =>
                    void run(async () => {
                      await refresh();
                    })
                  }
                >
                  Actualizar mi registro
                </button>
              )}
              <button
                className={styles.secondary}
                disabled={pending}
                onClick={() =>
                  void run(async () => saveFile(await request("?view=export")))
                }
              >
                Exportar mi registro formativo
              </button>
              {safeState?.role && (
                <button
                  className={styles.secondary}
                  disabled={pending}
                  onClick={() =>
                    void run(async () =>
                      setAdmin(await request<AecAdmin>("?view=admin")),
                    )
                  }
                >
                  Seguimiento del responsable AEC
                </button>
              )}
            </div>
            {available && !e && (
              <button
                className={styles.button}
                disabled={pending}
                onClick={() =>
                  void run(async () => {
                    applyState(
                      await request<AecState>("", { action: "enroll" }),
                    );
                  })
                }
              >
                Comenzar inducción
              </button>
            )}
          </>
        )}
        {error && (
          <p role="alert" className={`${styles.notice} ${styles.error}`}>
            {error} El registro previamente confirmado permanece guardado.
          </p>
        )}
        {d && e && (
          <>
            <p>
              <strong>
                {mastered.length} de {18 + Math.max(1, e.selected.length) * 8}{" "}
                reactivos comprendidos en las rutas seleccionadas.
              </strong>{" "}
              No es una puntuación de aptitud.
            </p>
            <progress
              className={styles.progress}
              max={18 + Math.max(1, e.selected.length) * 8}
              value={mastered.length}
              aria-label="Reactivos comprendidos"
            />
            <p>
              Inicio: {new Date(e.started_at).toLocaleString("es-MX")} · versión{" "}
              {d.version}.
            </p>
            <div className={styles.layout}>
              <nav
                className={styles.navigation}
                aria-label="Módulos del curso AEC"
              >
                {d.modules
                  .filter(
                    (v) =>
                      v.community === null || e.selected.includes(v.community),
                  )
                  .map((v) => (
                    <button
                      type="button"
                      key={v.id}
                      aria-current={m?.id === v.id}
                      disabled={!unlocked(d, mastered, v.id, e.selected)}
                      onClick={() => openModule(v.id)}
                    >
                      {v.title} ·{" "}
                      {v.questions.every((q) => mastered.includes(q.id))
                        ? "Completado"
                        : unlocked(d, mastered, v.id, e.selected)
                          ? "Disponible"
                          : "Pendiente"}
                    </button>
                  ))}
              </nav>
              <section className={styles.lesson} aria-live="polite">
                {m && unlocked(d, mastered, m.id, e.selected) && (
                  <>
                    <h3>{m.title}</h3>
                    <p>
                      <strong>Objetivo:</strong> {m.objective}
                    </p>
                    {m.content.map((c, i) => (
                      <div className={styles.content} key={i}>
                        <span className={styles.kind}>
                          {
                            {
                              documented: "Contenido documentado",
                              institutional: "Normativa institucional",
                              aec_proposal: "Propuesta en desarrollo del AEC",
                              own_example: "Ejemplo pedagógico propio",
                            }[c.kind]
                          }
                        </span>
                        <p>{c.text}</p>
                        {refs(c.references)}
                      </div>
                    ))}
                    {q && (
                      <>
                        <p className={styles.tag}>
                          Actividad{" "}
                          {m.questions.findIndex((v) => v.id === q.id) + 1} de{" "}
                          {m.questions.length}
                          {mastered.includes(q.id) ? " · Comprendida" : ""}
                        </p>
                        <AecActivity
                          key={q.id}
                          question={q}
                          pending={pending}
                          onSubmit={(response) =>
                            void run(async () => {
                              const serialized = JSON.stringify({
                                itemId: q.id,
                                response,
                              });
                              if (retry.current?.serialized !== serialized)
                                retry.current = {
                                  serialized,
                                  key: crypto.randomUUID(),
                                };
                              const result = await request<
                                NonNullable<typeof feedback>
                              >("", {
                                action: "attempt",
                                enrollmentId: e.id,
                                itemId: q.id,
                                response,
                                requestKey: retry.current.key,
                              });
                              setQuestion(q.id);
                              setFeedback(result);
                              await refresh();
                              retry.current = null;
                              setSaved("Avance confirmado en el servidor.");
                            })
                          }
                        />
                        {feedback && (
                          <div
                            className={`${styles.feedback} ${feedback.understood ? "" : styles.error}`}
                            role="status"
                          >
                            <strong>
                              {feedback.understood
                                ? "Comprendido."
                                : "Podemos revisarlo de nuevo."}
                            </strong>
                            <p>{feedback.feedback}</p>
                            {refs(feedback.references)}
                            <p>
                              La retroalimentación es educativa; puedes volver a
                              intentarlo sin penalización.
                            </p>
                          </div>
                        )}
                        <p role="status">{saved}</p>
                        <div className={styles.actions}>
                          {m.questions.some((v) => !mastered.includes(v.id)) ? (
                            <button
                              className={styles.secondary}
                              disabled={pending || !mastered.includes(q.id)}
                              onClick={() => {
                                setQuestion(
                                  m.questions.find(
                                    (v) => !mastered.includes(v.id),
                                  )?.id ?? "",
                                );
                                setFeedback(null);
                              }}
                            >
                              Continuar con la siguiente actividad
                            </button>
                          ) : (
                            <>
                              <p>Módulo completado.</p>
                              {d.modules
                                .filter((v) => v.community === m.community)
                                .findIndex((v) => v.id === m.id) <
                                d.modules.filter(
                                  (v) => v.community === m.community,
                                ).length -
                                  1 && (
                                <button
                                  className={styles.button}
                                  onClick={() =>
                                    openModule(
                                      d.modules.filter(
                                        (v) => v.community === m.community,
                                      )[
                                        d.modules
                                          .filter(
                                            (v) => v.community === m.community,
                                          )
                                          .findIndex((v) => v.id === m.id) + 1
                                      ].id,
                                    )
                                  }
                                >
                                  Continuar al siguiente módulo
                                </button>
                              )}
                            </>
                          )}
                        </div>
                      </>
                    )}
                  </>
                )}
              </section>
            </div>
            {complete(d, mastered, null) && (
              <section className={styles.workspace}>
                <h3>Selecciona tu comunidad educativa</h3>
                <p>
                  Elige la comunidad a la que te incorporas.{" "}
                  {e.primary_community
                    ? "La asignación principal es " +
                      communities.find((c) => c.id === e.primary_community)
                        ?.name +
                      "."
                    : ""}{" "}
                  Después podrás añadir otras especializaciones.
                </p>
                <div className={styles.communities}>
                  {communities.map((c) => (
                    <div className={styles.community} key={c.id}>
                      <h4>{c.name}</h4>
                      <p>
                        {d.communityAges[c.id]} · edades orientativas en
                        revisión.
                      </p>
                      <button
                        type="button"
                        className={styles.secondary}
                        disabled={pending}
                        onClick={() =>
                          void run(async () => {
                            if (
                              caseDirty &&
                              !window.confirm(
                                "¿Descartar la reflexión que todavía no has enviado?",
                              )
                            )
                              return;
                            const next = await request<AecState>("", {
                              action: "select",
                              enrollmentId: e.id,
                              community: c.id,
                            });
                            setState(next);
                            openModule(c.id + "-identidad", true);
                          })
                        }
                      >
                        {e.selected.includes(c.id)
                          ? "Continuar esta comunidad"
                          : "Seleccionar comunidad"}
                      </button>
                      {e.selected.includes(c.id) &&
                        complete(d, mastered, c.id) && (
                          <button
                            type="button"
                            className={styles.button}
                            onClick={() => {
                              if (
                                caseDirty &&
                                !window.confirm(
                                  "¿Descartar la reflexión sin enviar?",
                                )
                              )
                                return;
                              setCaseDirty(false);
                              setCase(c.id);
                            }}
                          >
                            Abrir caso integrador
                          </button>
                        )}
                    </div>
                  ))}
                </div>
              </section>
            )}
            {selectedCase && (
              <AecCaseForm
                key={
                  selectedCase +
                  ":" +
                  (safeState?.cases.find((k) => k.community === selectedCase)
                    ?.revision ?? 0)
                }
                definition={d.cases.find((c) => c.community === selectedCase)!}
                previous={safeState!.cases.find(
                  (c) => c.community === selectedCase,
                )}
                pending={pending}
                onDirty={setCaseDirty}
                onSubmit={async (reflection, criteria, requestKey) => {
                  setPending(true);
                  setError("");
                  try {
                    await request("", {
                      action: "case.submit",
                      enrollmentId: e.id,
                      community: selectedCase,
                      reflection,
                      criteria,
                      requestKey,
                      expected:
                        safeState?.cases.find(
                          (c) => c.community === selectedCase,
                        )?.revision ?? 0,
                    });
                    setCaseDirty(false);
                    await refresh();
                    setSaved("Caso recibido; pendiente de revisión educativa.");
                    return true;
                  } catch (error) {
                    setError(
                      error instanceof Error
                        ? error.message
                        : "No se confirmó el envío. Conserva tu reflexión y reintenta.",
                    );
                    return false;
                  } finally {
                    setPending(false);
                  }
                }}
              />
            )}
            {safeState!.cases.length > 0 && (
              <section className={styles.workspace}>
                <h3>Resumen de formación y casos</h3>
                <p>
                  Tronco común:{" "}
                  {complete(d, mastered, null) ? "completado" : "pendiente"}. La
                  comprensión de actividades no equivale a una acreditación
                  profesional ni a autorización para trabajar con menores.
                </p>
                {e.selected.map((c) => {
                  const k = safeState!.cases.find((k) => k.community === c);
                  return (
                    <p key={c}>
                      {communities.find((v) => v.id === c)?.name}:{" "}
                      {complete(d, mastered, c)
                        ? "8 actividades comprendidas"
                        : "actividades pendientes"}{" "}
                      ·{" "}
                      {k
                        ? k.status === "pending"
                          ? "Caso pendiente de revisión"
                          : k.status === "reviewed"
                            ? "Caso revisado"
                            : "Se solicitaron ajustes"
                        : "Caso sin enviar"}
                      {k?.review ? " — " + k.review : ""}
                    </p>
                  );
                })}
                <button
                  className={styles.secondary}
                  onClick={() =>
                    void run(async () =>
                      saveFile(await request("?view=export")),
                    )
                  }
                >
                  Descargar resumen formativo
                </button>
              </section>
            )}
            <details>
              <summary>
                Historial de aprendizaje ({safeState!.history.length} registros
                recientes)
              </summary>
              {safeState!.history.map((h) => (
                <p key={h.id}>
                  {h.item_id} ·{" "}
                  {h.understood ? "Comprendido" : "Concepto por revisar"} ·{" "}
                  {new Date(h.created_at).toLocaleString("es-MX")}
                </p>
              ))}
            </details>
          </>
        )}
        {admin && admin.userId === userId && (
          <AecResponsible
            data={admin}
            pending={pending}
            command={async (body) => {
              await request("", body);
              setAdmin(await request<AecAdmin>("?view=admin"));
            }}
            onError={(message) => setError(message)}
          />
        )}
      </div>
      <section id="aec-sources" className={styles.workspace}>
        <h3>Fuentes y estado documental</h3>
        <p>
          {d
            ? "Referencias incorporadas en esta versión formativa. Consulta la localización de cada fuente."
            : "Las referencias siguientes fueron indicadas por el responsable del proyecto. Su edición, localización, autorizaciones y correspondencia con el prototipo requieren cotejo antes de habilitar el curso."}
        </p>
        <ol>
          {requestedSources.map(([id, title]) => (
            <li key={id}>
              {d?.sources.find((s) => s.id === id)?.title ?? title} —{" "}
              {d?.sources.find((s) => s.id === id)?.locator ??
                "Documento pendiente de cotejo."}
            </li>
          ))}
        </ol>
        <p>
          Los rangos de edad solicitados son orientativos y permanecen
          configurables: se han informado diferencias entre documentos. El
          equipo del CDE deberá revisarlos.
        </p>
        <p>
          El AEC es una propuesta en desarrollo distinta de la autoría de los
          documentos del Escultismo Crítico Popular. No se atribuyen sus
          propuestas metodológicas a autores de otros materiales. No se
          distribuyen libros íntegros desde esta página.
        </p>
      </section>
    </section>
  );
}
function AecCaseForm({
  definition,
  previous,
  pending,
  onSubmit,
  onDirty,
}: {
  definition: PublicAecCourse["cases"][number];
  previous?: AecCase;
  pending: boolean;
  onDirty: (value: boolean) => void;
  onSubmit: (
    reflection: string,
    criteria: Record<string, boolean>,
    requestKey: string,
  ) => Promise<boolean>;
}) {
  const [reflection, setReflection] = useState(previous?.reflection ?? ""),
    [checks, setChecks] = useState<Record<string, boolean>>({}),
    [dirty, setDirty] = useState(false),
    requestKey = useRef(crypto.randomUUID());
  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => {
      if (dirty) {
        event.preventDefault();
        event.returnValue = "";
      }
    };
    const warnLink = (event: MouseEvent) => {
      const anchor =
        event.target instanceof Element
          ? event.target.closest("a[href]")
          : null;
      if (
        !dirty ||
        !anchor ||
        anchor.getAttribute("href")?.startsWith("#") ||
        anchor.getAttribute("target") === "_blank" ||
        anchor.hasAttribute("download")
      )
        return;
      if (
        !window.confirm(
          "¿Salir sin enviar la reflexión? El texto aún no está guardado.",
        )
      ) {
        event.preventDefault();
        event.stopImmediatePropagation();
      }
    };
    window.addEventListener("beforeunload", warn);
    document.addEventListener("click", warnLink, true);
    return () => {
      window.removeEventListener("beforeunload", warn);
      document.removeEventListener("click", warnLink, true);
    };
  }, [dirty]);
  return (
    <section className={styles.case}>
      <h3>{definition.title}</h3>
      <p>{definition.prompt}</p>
      <p className={styles.notice}>
        Reflexiona sobre el caso ficticio. No incluyas nombres, diagnósticos,
        datos de contacto ni información identificable de menores o familias. La
        revisión corresponde al responsable educativo.
      </p>
      <AecField className={styles.field}>
        Reflexión escrita del caso
        <textarea
          maxLength={6000}
          minLength={40}
          value={reflection}
          onChange={(e) => {
            setReflection(e.target.value);
            setDirty(true);
            onDirty(true);
            requestKey.current = crypto.randomUUID();
          }}
        />
      </AecField>
      {definition.criteria.map((c) => (
        <label className={styles.check} key={c.id}>
          <input
            type="checkbox"
            checked={checks[c.id] ?? false}
            onChange={(e) => {
              setChecks((v) => ({ ...v, [c.id]: e.target.checked }));
              setDirty(true);
              onDirty(true);
              requestKey.current = crypto.randomUUID();
            }}
          />
          {c.label}
        </label>
      ))}
      <button
        className={styles.button}
        disabled={
          pending ||
          reflection.trim().length < 40 ||
          !definition.criteria.every((c) => checks[c.id])
        }
        onClick={async () => {
          if (await onSubmit(reflection, checks, requestKey.current)) {
            setDirty(false);
            onDirty(false);
          }
        }}
      >
        Enviar reflexión a revisión educativa
      </button>
      <p>El envío no genera una certificación oficial de la CCEP.</p>
    </section>
  );
}
function AecResponsible({
  data,
  pending,
  command,
  onError,
}: {
  data: AecAdmin;
  pending: boolean;
  command: (body: Record<string, unknown>) => Promise<void>;
  onError: (message: string) => void;
}) {
  const [busy, setBusy] = useState(false);
  async function run(body: Record<string, unknown>) {
    setBusy(true);
    try {
      await command(body);
    } catch (e) {
      onError(
        e instanceof Error ? e.message : "No se pudo guardar la revisión.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className={styles.workspace}>
      <h3>Seguimiento del responsable AEC</h3>
      <p>
        Datos privados de formación. La autorización se limita a este proyecto y
        no concede acceso a herramientas psicológicas.
      </p>
      <div className={styles.tableWrap}>
        <table>
          <thead>
            <tr>
              <th>Participante</th>
              <th>Comunidad</th>
              <th>Tronco común</th>
              <th>Actividades</th>
              <th>Inicio / finalización formativa</th>
            </tr>
          </thead>
          <tbody>
            {data.participants.map((p) => (
              <tr key={p.id}>
                <td>{p.display_name || p.user_id}</td>
                <td>
                  {p.primary_community ?? "Sin seleccionar"}
                  {data.role !== "reviewer" && (
                    <form
                      onSubmit={(event) => {
                        event.preventDefault();
                        void run({
                          action: "assign",
                          enrollmentId: p.id,
                          community: new FormData(event.currentTarget).get(
                            "community",
                          ),
                        });
                      }}
                    >
                      <select
                        name="community"
                        aria-label={"Comunidad asignada a " + p.display_name}
                      >
                        {communities.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                      <button
                        className={styles.secondary}
                        disabled={pending || busy}
                      >
                        Asignar comunidad
                      </button>
                    </form>
                  )}
                </td>
                <td>{p.common_complete ? "Completo" : "Pendiente"}</td>
                <td>
                  {p.mastered_count} en total
                  {p.specializations?.map((v) => (
                    <p key={v.community}>
                      {v.community}: {v.understood}/8 ·{" "}
                      {v.complete ? "Actividades completas" : "Pendientes"}
                    </p>
                  ))}
                </td>
                <td>
                  {p.started_at}
                  <br />
                  {p.completed_at ?? "Pendiente"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <h4>Casos por revisar</h4>
      {data.cases
        .filter((c) => c.status === "pending")
        .map((c) => (
          <article className={styles.case} key={c.id}>
            <p>
              {c.community} · revisión {c.revision} · inscripción{" "}
              {c.enrollment_id}
            </p>
            <p>{c.reflection}</p>
            <form
              onSubmit={(event) => {
                event.preventDefault();
                const f = new FormData(event.currentTarget);
                void run({
                  action: "case.review",
                  caseId: c.id,
                  status: f.get("status"),
                  review: f.get("review"),
                });
              }}
            >
              <AecField className={styles.field}>
                Observaciones educativas
                <textarea
                  name="review"
                  minLength={10}
                  maxLength={6000}
                  required
                />
              </AecField>
              <select name="status" aria-label="Decisión de revisión">
                <option value="reviewed">Revisado</option>
                <option value="changes_requested">Solicitar ajustes</option>
              </select>
              <button className={styles.button} disabled={pending || busy}>
                Guardar revisión
              </button>
            </form>
          </article>
        ))}
      {data.role === "root" && (
        <details>
          <summary>Autorizar responsables de este proyecto</summary>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              const f = new FormData(event.currentTarget);
              void run({
                action: "staff.grant",
                userId: f.get("userId"),
                role: f.get("role"),
                active: f.get("active") === "on",
              });
            }}
          >
            <AecField className={styles.field}>
              Micro ID del responsable
              <input name="userId" required pattern="[a-fA-F0-9-]{36}" />
            </AecField>
            <select name="role" aria-label="Permiso del responsable">
              <option value="coordinator">Coordinación AEC</option>
              <option value="reviewer">Revisión de casos AEC</option>
            </select>
            <label className={styles.check}>
              <input type="checkbox" name="active" defaultChecked />
              Acceso activo
            </label>
            <button className={styles.button} disabled={pending || busy}>
              Guardar permiso AEC
            </button>
          </form>
          <p>
            Para incorporar una versión se requiere el JSON extraído del
            prototipo, cotejo documental y autorización de distribución. No se
            publican reactivos desde esta pantalla sin esas fuentes.
          </p>
        </details>
      )}
    </section>
  );
}
