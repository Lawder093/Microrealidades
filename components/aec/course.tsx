"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ResearchField as Field } from "@/components/research/field";
import { communities } from "@/lib/aec/program";
import {
  applyLearning,
  completedModules,
  learningCommand,
  localRecordSchema,
  newLearningRecord,
  learnerName,
  type LearningCommand,
  type LearningTransport,
  type Grade,
} from "@/lib/aec/learning";
import { learningExport, learningHtml } from "@/lib/aec/record-export";
import { AecActivity } from "./activity";
import { AecLearningCase } from "./learning-case";
import styles from "./learning.module.css";
const localKey = "microrealidades:aec:learning:v2",
  pendingKey = "microrealidades:aec:pending:v2";
type Queued = { recordId: string; expected: number; command: LearningCommand };
function readPending(id: string): Queued | null {
  try {
    const raw = localStorage.getItem(pendingKey);
    if (!raw) return null;
    const value = JSON.parse(raw);
    learningCommand.parse(value.command);
    return value.recordId === id && Number.isInteger(value.expected)
      ? value
      : null;
  } catch {
    return null;
  }
}
function focusLesson() {
  requestAnimationFrame(() => {
    const heading = document.querySelector<HTMLElement>("[data-aec-focus]");
    heading?.focus({ preventScroll: true });
    heading?.scrollIntoView({ block: "start", behavior: "auto" });
  });
}
function download(value: string, type: string, name: string) {
  const url = URL.createObjectURL(new Blob([value], { type })),
    a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
async function api(body?: unknown) {
  const r = await fetch("/api/aec/participante", {
    method: body ? "POST" : "GET",
    credentials: "same-origin",
    cache: "no-store",
    ...(body
      ? {
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }
      : {}),
  });
  const data = await r.json();
  if (!r.ok)
    throw Error(
      data.error ??
        "No se pudo conectar. Conservamos el envío para que puedas reintentarlo.",
    );
  return data;
}
function localSnapshot(value: LearningTransport) {
  try {
    localStorage.setItem(localKey, JSON.stringify(value));
  } catch {
    throw Error(
      "Este navegador no permite guardar el avance. Libera espacio o habilita el almacenamiento antes de continuar; tu envío pendiente se conserva en la pantalla.",
    );
  }
}
export function AecCourse() {
  const [model, setModel] = useState<LearningTransport | null>(null),
    [name, setName] = useState(""),
    [loading, setLoading] = useState(true),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [feedback, setFeedback] = useState<Grade | null>(null),
    [queued, setQueued] = useState(false),
    [saved, setSaved] = useState(""),
    queue = useRef<Queued | null>(null);
  useEffect(() => {
    let active = true;
    void (async () => {
      let cached: LearningTransport | null = null;
      try {
        const raw = localStorage.getItem(localKey);
        if (raw) {
          const value = JSON.parse(raw);
          localRecordSchema.parse(value.record);
          if (value.mode === "local" && value.course?.modules?.length === 14)
            cached = value;
        }
      } catch {
        /* No sobrescribir un registro ilegible. */
      }
      try {
        const fresh = await api();
        if (!active) return;
        if (fresh.record) setModel(fresh);
        else setModel(cached ?? fresh);
        const record = fresh.record ?? cached?.record;
        const pending = record ? readPending(record.id) : null;
        if (pending) {
          queue.current = pending;
          setQueued(true);
        }
      } catch (e) {
        if (active) {
          if (cached) {
            setModel(cached);
            const pending = readPending(cached.record!.id);
            if (pending) {
              queue.current = pending;
              setQueued(true);
            }
          } else
            setError(
              e instanceof Error
                ? e.message
                : "No se pudo abrir el contenido del curso.",
            );
        }
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);
  const r = model?.record,
    course = model?.course,
    lesson = course?.modules.find((m) => m.id === r?.position.moduleId),
    q = lesson?.questions.find((q) => q.id === r?.position.itemId),
    community = communities.find((c) => c.id === r?.position.community),
    latestCase = r?.cases
      .filter((c) => c.community === r.position.community)
      .at(-1);
  async function start(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const fullName = learnerName.parse(name);
      const source = model ?? (await api());
      if (!source.course)
        throw Error("Falta incorporar el contenido del curso.");
      if (source.mode === "local") {
        const next = {
          ...source,
          record: newLearningRecord(
            source.course,
            source.releaseId,
            crypto.randomUUID(),
            fullName,
            new Date().toISOString(),
          ),
        };
        localSnapshot(next);
        setModel(next);
      } else setModel(await api({ action: "start", name: fullName }));
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo iniciar.");
    } finally {
      setBusy(false);
    }
  }
  async function send(
    command: LearningCommand,
    retry = false,
  ): Promise<boolean> {
    const old = model;
    if (!old?.record) return false;
    setBusy(true);
    setError("");
    try {
      if (queue.current && !retry)
        throw Error(
          "Hay un envío pendiente. Confírmalo con «Reintentar envío» antes de continuar.",
        );
      const pending = retry
        ? queue.current!
        : { recordId: old.record.id, expected: old.record.revision, command };
      queue.current = pending;
      try {
        localStorage.setItem(pendingKey, JSON.stringify(pending));
      } catch {
        if (old.mode === "local")
          throw Error(
            "Habilita el almacenamiento del navegador para conservar tu avance.",
          );
      }
      setQueued(true);
      let next: LearningTransport, grade: Grade | undefined;
      if (old.mode === "local") {
        const onDisk = localStorage.getItem(localKey);
        if (onDisk) {
          const current = JSON.parse(onDisk).record;
          if (
            current.id !== old.record.id ||
            current.revision !== old.record.revision
          )
            throw Error(
              "El avance local cambió en otra pestaña. Recarga la página antes de continuar.",
            );
        }
        if (command.action === "attempt")
          grade = (
            await api({
              action: "grade",
              releaseId: old.releaseId,
              itemId: command.itemId,
              response: command.response,
            })
          ).grade;
        next = {
          ...old,
          record: applyLearning(
            old.course,
            old.record,
            command,
            new Date().toISOString(),
            grade,
          ),
        };
        localSnapshot(next);
      } else {
        next = await api({
          action: "command",
          expected: pending.expected,
          command,
        });
        grade = next.grade;
      }
      setModel(next);
      setFeedback(command.action === "attempt" ? (grade ?? null) : null);
      queue.current = null;
      try {
        localStorage.removeItem(pendingKey);
      } catch {}
      setQueued(false);
      setSaved(
        old.mode === "local"
          ? "Avance guardado en este navegador."
          : "Avance confirmado en Microrealidades.",
      );
      if (command.action !== "attempt") focusLesson();
      return true;
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "No se pudo confirmar el envío.",
      );
      return false;
    } finally {
      setBusy(false);
    }
  }
  function move(action: "next" | "back" | "communities") {
    void send({ action, requestKey: crypto.randomUUID() });
  }
  async function reconcile() {
    if (!queue.current) return;
    download(
      JSON.stringify(queue.current, null, 2),
      "application/json",
      "AEC-envio-pendiente.json",
    );
    setBusy(true);
    try {
      const latest =
        model?.mode === "local"
          ? JSON.parse(localStorage.getItem(localKey) ?? "null")
          : await api();
      if (!latest?.record)
        throw Error(
          "No se pudo recuperar el registro; conservaste una copia del envío.",
        );
      setModel(latest);
      queue.current = null;
      try {
        localStorage.removeItem(pendingKey);
      } catch {}
      setQueued(false);
      setError("");
      setFeedback(null);
      setSaved(
        "Se descargó una copia del envío pendiente y se abrió el último avance confirmado. Revísalo antes de continuar.",
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo actualizar.");
    } finally {
      setBusy(false);
    }
  }
  async function reset() {
    if (
      !window.confirm(
        "¿Comenzar como otra persona en este navegador? Descarga primero tu registro. Los avances remotos ya confirmados no se eliminan.",
      )
    )
      return;
    setBusy(true);
    try {
      await api({ action: "reset" });
      localStorage.removeItem(localKey);
      localStorage.removeItem(pendingKey);
      queue.current = null;
      setQueued(false);
      setModel(await api());
      setFeedback(null);
      setSaved("");
      setName("");
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "No se pudo cerrar el recorrido.",
      );
    } finally {
      setBusy(false);
    }
  }
  const references = (refs: Array<{ sourceId: string; locator: string }>) => (
    <details className={styles.references}>
      <summary>Consultar fuentes de esta lección</summary>
      <ul>
        {refs.map((ref, i) => (
          <li key={i}>
            {course?.sources.find((s) => s.id === ref.sourceId)?.title} —{" "}
            {ref.locator}
          </li>
        ))}
      </ul>
    </details>
  );
  const output = (html: boolean) => {
    if (!r || !course) return;
    download(
      html
        ? learningHtml(r, course, model!.mode)
        : JSON.stringify(learningExport(r, course, model!.mode), null, 2),
      html ? "text/html;charset=utf-8" : "application/json",
      "AEC-registro-formativo." + (html ? "html" : "json"),
    );
  };
  return (
    <section className={styles.root} aria-labelledby="aec-title">
      <div className={styles.shell}>
        <Link className={styles.backLink} href="/proyectos">
          ← Proyectos
        </Link>
        <p className={styles.kicker}>AEC · Acompañamiento Educativo Crítico</p>
        {!r ? (
          <>
            <h1 id="aec-title">
              Inducción al
              <br />
              <span>Escultismo Crítico Popular.</span>
            </h1>
            <p className={styles.lead}>
              Bienvenida al Escultismo Crítico Popular. Una inducción para
              quienes se incorporan mediante servicio social, prácticas
              profesionales o colaboración comunitaria.
            </p>
            <p className={styles.duration}>
              55–65 minutos · Tronco común y una comunidad
            </p>
            <form className={styles.welcome} onSubmit={start}>
              <Field className={styles.field}>
                Nombre completo del participante
                <input
                  autoComplete="name"
                  name="fullName"
                  maxLength={160}
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </Field>
              <p className={styles.storage}>
                {model?.storageNotice ??
                  "Usaremos tu nombre para identificar tu avance y tu registro formativo. No necesitas cuenta, correo ni contraseña."}
              </p>
              <button
                className={styles.primary}
                disabled={loading || busy}
                type="submit"
              >
                {busy ? "Iniciando…" : "Comenzar curso"}
              </button>
            </form>
            <p className={styles.pilot}>
              Versión piloto formativa · Adaptación de los documentos
              disponibles; pendiente de revisión institucional definitiva.
            </p>
          </>
        ) : (
          <>
            <div className={styles.topline}>
              <div>
                <h1 id="aec-title">Tu recorrido, {r.name}.</h1>
                <p className={styles.storage}>
                  {model?.mode === "local"
                    ? "Guardado en este navegador"
                    : "Registro privado en Microrealidades"}{" "}
                  · versión {r.version}
                </p>
              </div>
              <button
                className={styles.textButton}
                onClick={() => output(false)}
              >
                Descargar avance
              </button>
            </div>
            <div className={styles.progressLabel}>
              <span>
                {r.mastered.length} de {18 + Math.max(1, r.selected.length) * 8}{" "}
                actividades comprendidas
              </span>
              <span>
                {completedModules(course!, r).length} módulos completados
              </span>
            </div>
            <progress
              className={styles.progress}
              max={18 + Math.max(1, r.selected.length) * 8}
              value={r.mastered.length}
              aria-label="Progreso del curso"
            />
            <p className={styles.storage}>{model?.storageNotice}</p>
            {course &&
              lesson &&
              (r.position.stage === "lesson" ||
                r.position.stage === "activity") && (
                <article className={styles.lesson} aria-live="polite">
                  <p className={styles.kicker}>
                    {lesson.community ? community?.name : "Tronco común"} ·
                    Lección{" "}
                    {course.modules
                      .filter((m) => m.community === lesson.community)
                      .findIndex((m) => m.id === lesson.id) + 1}{" "}
                    de {lesson.community ? 2 : 6}
                  </p>
                  <h2 data-aec-focus tabIndex={-1}>
                    {lesson.title}
                  </h2>
                  {r.position.stage === "lesson" ? (
                    <>
                      <p className={styles.objective}>
                        <strong>Al terminar podrás:</strong> {lesson.objective}
                      </p>
                      <div
                        className={styles.visual}
                        aria-label="Ruta de aprendizaje"
                      >
                        <span>Comprender</span>
                        <i aria-hidden="true">→</i>
                        <span>Relacionar</span>
                        <i aria-hidden="true">→</i>
                        <span>Actuar</span>
                      </div>
                      {lesson.content.map((part, i) => (
                        <section
                          key={i}
                          className={
                            part.kind === "own_example"
                              ? styles.example
                              : styles.content
                          }
                        >
                          {part.kind === "own_example" && (
                            <h3>Una situación para pensar</h3>
                          )}
                          <p>{part.text}</p>
                        </section>
                      ))}
                      {references(lesson.content.flatMap((c) => c.references))}
                      <div className={styles.actions}>
                        <button
                          className={styles.secondary}
                          disabled={busy || queued || lesson.id === "historia"}
                          onClick={() => move("back")}
                        >
                          Anterior
                        </button>
                        <button
                          className={styles.primary}
                          disabled={busy || queued}
                          onClick={() => move("next")}
                        >
                          Empezar actividades
                        </button>
                      </div>
                    </>
                  ) : (
                    q && (
                      <>
                        <p className={styles.activityCount}>
                          Actividad {lesson.questions.indexOf(q) + 1} de{" "}
                          {lesson.questions.length}
                        </p>
                        <AecActivity
                          key={q.id + ":" + r.id}
                          question={q}
                          initialValue={
                            r.attempts.filter((a) => a.itemId === q.id).at(-1)
                              ?.response
                          }
                          pending={busy || queued}
                          onSubmit={(response) => {
                            void send({
                              action: "attempt",
                              itemId: q.id,
                              response,
                              requestKey: crypto.randomUUID(),
                            });
                          }}
                        />
                        {feedback ? (
                          <div className={styles.feedback} role="status">
                            <strong>
                              {feedback.understood
                                ? "Comprendido."
                                : "Podemos revisarlo de nuevo."}
                            </strong>
                            <p>{feedback.feedback}</p>
                            {references(feedback.references)}
                          </div>
                        ) : (
                          r.mastered.includes(q.id) && (
                            <p className={styles.feedback}>
                              Esta actividad ya quedó comprendida. Puedes
                              revisarla o continuar.
                            </p>
                          )
                        )}
                        <div className={styles.actions}>
                          <button
                            className={styles.secondary}
                            disabled={busy || queued}
                            onClick={() => move("back")}
                          >
                            Anterior
                          </button>
                          <button
                            className={styles.primary}
                            disabled={
                              busy || queued || !r.mastered.includes(q.id)
                            }
                            onClick={() => move("next")}
                          >
                            Continuar
                          </button>
                        </div>
                      </>
                    )
                  )}
                </article>
              )}
            {r.position.stage === "communities" && (
              <section className={styles.lesson}>
                <h2 data-aec-focus tabIndex={-1}>
                  ¿En qué comunidad vas a acompañar?
                </h2>
                <p>
                  Ya completaste el tronco común. Elige la comunidad asignada;
                  podrás cursar otras después sin repetirlo.
                </p>
                <div className={styles.communities}>
                  {communities.map((c) => (
                    <article key={c.id}>
                      <h3>{c.name}</h3>
                      <p>
                        {course?.communityAges[c.id]} · referencia orientativa
                        en revisión.
                      </p>
                      <p>
                        {r.cases.some((k) => k.community === c.id)
                          ? "Recorrido completado; puedes repasarlo."
                          : "Dos lecciones, ocho actividades y un caso."}
                      </p>
                      <button
                        className={styles.primary}
                        disabled={busy || queued}
                        onClick={() => {
                          void send({
                            action: "select",
                            community: c.id,
                            requestKey: crypto.randomUUID(),
                          });
                        }}
                      >
                        Elegir {c.id[0].toUpperCase() + c.id.slice(1)}
                      </button>
                    </article>
                  ))}
                </div>
                <button
                  className={styles.secondary}
                  disabled={busy || queued}
                  onClick={() => move("back")}
                >
                  Volver al tronco común
                </button>
              </section>
            )}
            {r.position.stage === "case" && course && r.position.community && (
              <AecLearningCase
                key={r.id + ":" + r.position.community}
                record={r}
                definition={
                  course.cases.find(
                    (c) => c.community === r.position.community,
                  )!
                }
                disabled={busy || queued}
                onBack={() => move("back")}
                onSubmit={(command) => send(command)}
                onError={setError}
              />
            )}
            {r.position.stage === "complete" && (
              <section className={styles.lesson}>
                <p className={styles.kicker}>Recorrido formativo completado</p>
                <h2 data-aec-focus tabIndex={-1}>
                  Gracias por construir comunidad, {r.name}.
                </h2>
                <p>
                  Completaste el tronco común y la especialización de{" "}
                  <strong>{community?.name}</strong>: 26 actividades y un caso
                  práctico.
                </p>
                <div className={styles.example}>
                  <h3>Tu reflexión final</h3>
                  <p>{latestCase?.finalReflection || latestCase?.reflection}</p>
                  <p>
                    {latestCase?.review ??
                      "Tu caso queda disponible para la revisión educativa correspondiente cuando está guardado de forma remota."}
                  </p>
                </div>
                <p className={styles.pilot}>
                  Este registro no constituye una certificación oficial ni una
                  autorización para trabajar con menores. La evaluación es
                  formativa y no diagnóstica.
                </p>
                <div className={styles.actions}>
                  <button
                    className={styles.primary}
                    onClick={() => output(true)}
                  >
                    Descargar registro formativo
                  </button>
                  <button
                    className={styles.secondary}
                    disabled={busy || queued}
                    onClick={() => move("communities")}
                  >
                    Cursar otra comunidad
                  </button>
                  <button
                    className={styles.textButton}
                    onClick={() => output(false)}
                  >
                    Descargar datos del avance
                  </button>
                </div>
              </section>
            )}
            <p className={styles.saved} role="status">
              {saved}
            </p>
            <button
              className={styles.textButton}
              onClick={() => {
                void reset();
              }}
              disabled={busy}
            >
              Comenzar como otra persona
            </button>
          </>
        )}
        {loading && <p role="status">Abriendo el curso…</p>}
        {error && (
          <p className={styles.error} role="alert">
            {error}
          </p>
        )}
        {queued && (
          <div className={styles.pending}>
            <p>
              Tu envío está pendiente de confirmación. No cierres el navegador
              hasta confirmarlo o descargarlo.
            </p>
            <button
              className={styles.primary}
              disabled={busy}
              onClick={() => {
                if (queue.current) void send(queue.current.command, true);
              }}
            >
              Reintentar envío
            </button>
            <button
              className={styles.textButton}
              onClick={() =>
                download(
                  JSON.stringify(queue.current, null, 2),
                  "application/json",
                  "AEC-envio-pendiente.json",
                )
              }
            >
              Descargar envío pendiente
            </button>
            <button
              className={styles.textButton}
              disabled={busy}
              onClick={() => {
                void reconcile();
              }}
            >
              Conservar copia y actualizar
            </button>
          </div>
        )}
        <details className={styles.about}>
          <summary>Acerca del proyecto y sus fuentes</summary>
          <p>
            El Acompañamiento Educativo Crítico es una propuesta para formar
            acompañantes y fortalecer comunidades educativas desde una mirada
            situada y no patologizante. Acompañamos sin sustituir la autonomía
            ni realizar intervenciones clínicas.
          </p>
          <p>
            La inducción es una adaptación piloto autorizada de los documentos
            disponibles. Los ejemplos y actividades son elaboración educativa
            del AEC; no se atribuyen como citas textuales a los autores ni
            sustituyen los procedimientos vigentes del CDE.
          </p>
          {course?.sources.map((s) => (
            <p key={s.id}>
              {s.authors}. {s.title} — {s.locator}
            </p>
          ))}
          <p>
            La finalización no sustituye los requisitos de ingreso ni autoriza
            el trabajo con menores. Psicología · Tecnología · Comunalidad.
          </p>
        </details>
      </div>
    </section>
  );
}
