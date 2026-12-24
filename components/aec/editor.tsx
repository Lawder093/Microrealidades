"use client";
import { useEffect, useState } from "react";
import { useMicrohubAuth } from "@/components/microhub-auth-provider";
import { ResearchField as Field } from "@/components/research/field";
import type { EditorState } from "@/app/api/aec/editor/route";
import type { AecCourse as Course, AecQuestion } from "@/lib/aec/schema";
import { courseDefinition } from "@/lib/aec/schema";

import { communities } from "@/lib/aec/program";
import styles from "./learning.module.css";
function draftFrom(state: EditorState) {
  const original =
    state.draft?.definition ??
    state.published?.definition ??
    state.fileDefinition;
  if (!original) return null;
  const next = structuredClone(original);
  if (!state.draft && state.published) {
    const parts = next.version.split(".").map(Number);
    parts[2]++;
    next.version = parts.join(".");
    next.reviewStatus = "pilot";
  }
  return next;
}
export function AecEditor() {
  const { authFetch, session, loading } = useMicrohubAuth(),
    [state, setState] = useState<EditorState | null>(null),
    [definition, setDefinition] = useState<Course | null>(null),
    [moduleIndex, setModule] = useState(0),
    [itemIndex, setItem] = useState(0),
    [tab, setTab] = useState("content"),
    [dirty, setDirty] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [notice, setNotice] = useState(""),
    [rights, setRights] = useState(false);
  async function request(body?: unknown) {
    const r = await authFetch(
      "/api/aec/editor",
      body
        ? {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body),
          }
        : undefined,
    );
    const data = await r.json();
    if (!r.ok) throw Error(data.error ?? "No se pudo abrir el editor AEC.");
    return data as EditorState;
  }
  useEffect(() => {
    if (!session) return;
    let active = true;
    void authFetch("/api/aec/editor")
      .then(async (r) => {
        const d = await r.json();
        if (!r.ok)
          throw Error(
            d.error ?? "No tienes autorización para administrar AEC.",
          );
        if (active) {
          setState(d);
          setDefinition(draftFrom(d));
        }
      })
      .catch((e) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, [session, authFetch]);
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (dirty) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  function edit(update: (next: Course) => void) {
    if (!definition || state?.role === "reviewer") return;
    const next = structuredClone(definition);
    update(next);
    setDefinition(next);
    setDirty(true);
    setNotice("");
    setRights(false);
  }
  function question(update: (q: AecQuestion) => void) {
    edit((d) => update(d.modules[moduleIndex].questions[itemIndex]));
  }
  async function command(body: unknown) {
    setBusy(true);
    setError("");
    try {
      const s = await request(body);
      setState(s);
      setDefinition(draftFrom(s));
      setDirty(false);
      setNotice(
        "Operación guardada. Las aplicaciones anteriores conservan su versión.",
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo guardar.");
    } finally {
      setBusy(false);
    }
  }
  async function refreshParticipants() {
    setBusy(true);
    setError("");
    try {
      const fresh = await request();
      setState((previous) =>
        previous ? { ...previous, participants: fresh.participants } : fresh,
      );
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "No se pudo actualizar el seguimiento.",
      );
    } finally {
      setBusy(false);
    }
  }
  if (loading)
    return <p role="status">Comprobando autorización administrativa…</p>;
  if (!session)
    return (
      <p>
        Para administrar el curso utiliza tu sesión administrativa de Micro ID.
        Los participantes no necesitan cuenta.
      </p>
    );
  const lesson = definition?.modules[moduleIndex],
    q = lesson?.questions[itemIndex],
    canEdit = state?.role === "root" || state?.role === "coordinator";
  return (
    <section className={styles.root} aria-labelledby="aec-editor">
      <div className={styles.shell}>
        <p className={styles.kicker}>MicroAdmin · Proyecto AEC</p>
        <h2 id="aec-editor">Curso AEC</h2>
        <p>
          Edita las lecciones y sus preguntas aquí. Guarda un borrador, revisa
          las claves y publica una versión nueva. Los participantes que ya
          comenzaron mantienen el contenido de su versión.
        </p>
        <div className={styles.tabbar}>
          <button
            aria-pressed={tab === "content"}
            onClick={() => setTab("content")}
          >
            Lecciones y preguntas
          </button>
          <button
            aria-pressed={tab === "participants"}
            onClick={() => {
              setTab("participants");
              void refreshParticipants();
            }}
          >
            Participantes y avance
          </button>
        </div>
        {error && (
          <p role="alert" className={styles.error}>
            {error}
          </p>
        )}
        <p role="status">{notice}</p>
        {tab === "content" && (
          <>
            {!definition ? (
              <p>
                Incorpora el archivo estructurado del curso para comenzar a
                editar.
              </p>
            ) : (
              <>
                <div className={styles.actions}>
                  <Field className={styles.field}>
                    Versión del próximo curso
                    <input
                      value={definition.version}
                      disabled={!canEdit || busy}
                      onChange={(e) =>
                        edit((d) => {
                          d.version = e.target.value;
                        })
                      }
                    />
                  </Field>
                  <p>
                    {state?.published
                      ? "Versión publicada: " +
                        state.published.definition.version
                      : "Todavía no hay una versión remota publicada."}
                  </p>
                </div>
                <div className={styles.editorGrid}>
                  <nav
                    className={styles.editorNav}
                    aria-label="Lecciones para editar"
                  >
                    {definition.modules.map((m, i) => (
                      <button
                        key={m.id}
                        aria-current={moduleIndex === i}
                        onClick={() => {
                          setModule(i);
                          setItem(0);
                        }}
                      >
                        {m.title}
                      </button>
                    ))}
                  </nav>
                  {lesson && q && (
                    <div>
                      <Field className={styles.field}>
                        Título de la lección
                        <input
                          value={lesson.title}
                          disabled={!canEdit || busy}
                          onChange={(e) =>
                            edit((d) => {
                              d.modules[moduleIndex].title = e.target.value;
                            })
                          }
                        />
                      </Field>
                      <Field className={styles.field}>
                        Objetivo educativo
                        <textarea
                          value={lesson.objective}
                          disabled={!canEdit || busy}
                          onChange={(e) =>
                            edit((d) => {
                              d.modules[moduleIndex].objective = e.target.value;
                            })
                          }
                        />
                      </Field>
                      <details>
                        <summary>Editar el contenido y los ejemplos</summary>
                        {lesson.content.map((p, i) => (
                          <Field key={i} className={styles.field}>
                            {p.kind === "own_example"
                              ? "Ejemplo práctico"
                              : "Contenido educativo"}
                            <textarea
                              rows={7}
                              value={p.text}
                              disabled={!canEdit || busy}
                              onChange={(e) =>
                                edit((d) => {
                                  d.modules[moduleIndex].content[i].text =
                                    e.target.value;
                                })
                              }
                            />
                          </Field>
                        ))}
                      </details>
                      <Field className={styles.field}>
                        Pregunta que deseas editar
                        <select
                          value={itemIndex}
                          onChange={(e) => setItem(Number(e.target.value))}
                        >
                          {lesson.questions.map((item, i) => (
                            <option key={item.id} value={i}>
                              {i + 1}. {item.prompt}
                            </option>
                          ))}
                        </select>
                      </Field>
                      <p>
                        Identificador estable: {q.id} · Tipo:{" "}
                        {
                          {
                            single: "opción única",
                            multiple: "selección múltiple",
                            order: "ordenamiento",
                            matching: "asociación",
                          }[q.type]
                        }
                      </p>
                      <Field className={styles.field}>
                        Enunciado de la pregunta
                        <textarea
                          rows={4}
                          value={q.prompt}
                          disabled={!canEdit || busy}
                          onChange={(e) =>
                            question((q) => {
                              q.prompt = e.target.value;
                            })
                          }
                        />
                      </Field>
                      {q.options.map((option, i) => (
                        <div className={styles.optionEdit} key={option.id}>
                          <Field className={styles.field}>
                            {"Opción " + (i + 1)}
                            <textarea
                              rows={2}
                              disabled={!canEdit || busy}
                              value={option.label}
                              onChange={(e) =>
                                question((q) => {
                                  q.options[i].label = e.target.value;
                                })
                              }
                            />
                          </Field>
                          {(q.type === "single" || q.type === "multiple") && (
                            <label>
                              <input
                                type={
                                  q.type === "single" ? "radio" : "checkbox"
                                }
                                name={q.id}
                                disabled={!canEdit || busy}
                                checked={
                                  q.type === "single"
                                    ? q.correct === option.id
                                    : Array.isArray(q.correct) &&
                                      q.correct.includes(option.id)
                                }
                                onChange={(e) =>
                                  question((q) => {
                                    if (q.type === "single")
                                      q.correct = option.id;
                                    else
                                      q.correct = e.target.checked
                                        ? [
                                            ...(Array.isArray(q.correct)
                                              ? q.correct
                                              : []),
                                            option.id,
                                          ]
                                        : (Array.isArray(q.correct)
                                            ? q.correct
                                            : []
                                          ).filter((v) => v !== option.id);
                                  })
                                }
                              />{" "}
                              Respuesta pertinente
                            </label>
                          )}
                        </div>
                      ))}
                      {q.type === "order" &&
                        Array.isArray(q.correct) &&
                        q.correct.map((id, i) => (
                          <Field className={styles.field} key={i}>
                            {"Posición correcta " + (i + 1)}
                            <select
                              value={id}
                              disabled={!canEdit || busy}
                              onChange={(e) =>
                                question((q) => {
                                  if (Array.isArray(q.correct))
                                    q.correct[i] = e.target.value;
                                })
                              }
                            >
                              {q.options.map((o) => (
                                <option key={o.id} value={o.id}>
                                  {o.label}
                                </option>
                              ))}
                            </select>
                          </Field>
                        ))}
                      {q.type === "matching" &&
                        q.stems.map((s, i) => (
                          <div key={s.id}>
                            <Field className={styles.field}>
                              Concepto para asociar
                              <input
                                value={s.label}
                                disabled={!canEdit || busy}
                                onChange={(e) =>
                                  question((q) => {
                                    q.stems[i].label = e.target.value;
                                  })
                                }
                              />
                            </Field>
                            <Field className={styles.field}>
                              Asociación pertinente
                              <select
                                disabled={!canEdit || busy}
                                value={
                                  !Array.isArray(q.correct) &&
                                  typeof q.correct === "object"
                                    ? q.correct[s.id]
                                    : ""
                                }
                                onChange={(e) =>
                                  question((q) => {
                                    if (
                                      !Array.isArray(q.correct) &&
                                      typeof q.correct === "object"
                                    )
                                      q.correct[s.id] = e.target.value;
                                  })
                                }
                              >
                                {q.options.map((o) => (
                                  <option key={o.id} value={o.id}>
                                    {o.label}
                                  </option>
                                ))}
                              </select>
                            </Field>
                          </div>
                        ))}
                      <Field className={styles.field}>
                        Explicación cuando se comprende
                        <textarea
                          rows={4}
                          disabled={!canEdit || busy}
                          value={q.feedback.correct}
                          onChange={(e) =>
                            question((q) => {
                              q.feedback.correct = e.target.value;
                            })
                          }
                        />
                      </Field>
                      <Field className={styles.field}>
                        Orientación para revisar y reintentar
                        <textarea
                          rows={4}
                          disabled={!canEdit || busy}
                          value={q.feedback.revise}
                          onChange={(e) =>
                            question((q) => {
                              q.feedback.revise = e.target.value;
                            })
                          }
                        />
                      </Field>
                      <Field className={styles.field}>
                        Fuente principal de esta actividad
                        <select
                          disabled={!canEdit || busy}
                          value={q.references[0].sourceId}
                          onChange={(e) =>
                            question((q) => {
                              q.references[0].sourceId = e.target.value;
                            })
                          }
                        >
                          {definition.sources.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.title}
                            </option>
                          ))}
                        </select>
                      </Field>
                      <Field className={styles.field}>
                        Página o localizador de la referencia
                        <input
                          disabled={!canEdit || busy}
                          value={q.references[0].locator}
                          onChange={(e) =>
                            question((q) => {
                              q.references[0].locator = e.target.value;
                            })
                          }
                        />
                      </Field>
                    </div>
                  )}
                </div>
                <Field className={styles.field}>
                  Nota de revisión y limitaciones de la versión
                  <textarea
                    rows={4}
                    disabled={!canEdit || busy}
                    value={definition.reviewNote}
                    onChange={(e) =>
                      edit((d) => {
                        d.reviewNote = e.target.value;
                      })
                    }
                  />
                </Field>
                <div className={styles.actions}>
                  <button
                    className={styles.primary}
                    disabled={!canEdit || busy}
                    onClick={() => {
                      void command({
                        action: "save",
                        expected: state?.draft?.revision ?? 0,
                        definition,
                      });
                    }}
                  >
                    Guardar borrador
                  </button>
                  {state?.role === "root" && (
                    <>
                      <label>
                        <input
                          type="checkbox"
                          checked={rights}
                          disabled={dirty || busy || !state.draft}
                          onChange={(e) => setRights(e.target.checked)}
                        />{" "}
                        Confirmo la revisión educativa, las referencias y la
                        autorización de uso del piloto.
                      </label>
                      <button
                        className={styles.secondary}
                        disabled={dirty || busy || !rights || !state.draft}
                        onClick={() => {
                          void command({
                            action: "publish",
                            expected: state.draft!.revision,
                            definition,
                            rightsConfirmed: true,
                          });
                        }}
                      >
                        Publicar nueva versión piloto
                      </button>
                    </>
                  )}
                </div>
                <p className={styles.storage}>
                  Publicar cambia el contenido para quienes comiencen después.
                  No despliega código ni modifica los registros de personas que
                  ya iniciaron.
                </p>
              </>
            )}
            {canEdit && (
              <details>
                <summary>Importar un curso estructurado</summary>
                <Field className={styles.field}>
                  Archivo JSON del curso
                  <input
                    type="file"
                    accept="application/json,.json"
                    onChange={async (e) => {
                      try {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        if (file.size > 1800000)
                          throw Error("El archivo es demasiado grande.");
                        const imported = courseDefinition.parse(
                          JSON.parse(await file.text()),
                        );
                        setDefinition(imported);
                        setModule(0);
                        setItem(0);
                        setDirty(true);
                        setNotice(
                          "Archivo abierto como borrador; revisa el contenido y guárdalo para validarlo.",
                        );
                      } catch (e) {
                        setError(
                          e instanceof Error ? e.message : "Archivo inválido.",
                        );
                      }
                    }}
                  />
                </Field>
              </details>
            )}
          </>
        )}
        {tab === "participants" && (
          <>
            <button
              className={styles.secondary}
              disabled={busy}
              onClick={() => {
                void refreshParticipants();
              }}
            >
              Actualizar avance
            </button>
            <p>
              Solo aparecen registros confirmados en Supabase. Los avances
              guardados únicamente en otros navegadores no se transmiten
              automáticamente.
            </p>
            <div className={styles.tableWrap}>
              <table>
                <thead>
                  <tr>
                    <th>Participante</th>
                    <th>Versión</th>
                    <th>Avance</th>
                    <th>Comunidades</th>
                    <th>Fechas</th>
                  </tr>
                </thead>
                <tbody>
                  {state?.participants.map((p) => (
                    <tr key={p.id}>
                      <td>{p.record.name}</td>
                      <td>{p.version}</td>
                      <td>
                        {p.record.mastered.length} actividades ·{" "}
                        {p.record.completedModules.length} módulos
                      </td>
                      <td>
                        {p.record.selected
                          .map((c) => communities.find((v) => v.id === c)?.name)
                          .join(", ") || "Tronco común"}
                      </td>
                      <td>
                        Inicio:{" "}
                        {new Date(p.record.startedAt).toLocaleString("es-MX")}
                        <br />
                        Finalización:{" "}
                        {p.record.completedAt
                          ? new Date(p.record.completedAt).toLocaleString(
                              "es-MX",
                            )
                          : "En curso"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {state?.participants.length === 0 && (
              <p>Todavía no hay participantes registrados de forma remota.</p>
            )}
            {state?.participants.map((p) => (
              <details key={p.id}>
                <summary>{p.record.name} · casos y respuestas</summary>
                <p>Identificador interno: {p.id}</p>
                <p>
                  {p.record.attempts.length} respuestas registradas para la
                  versión {p.version}.
                </p>
                <details>
                  <summary>Consultar respuestas del registro</summary>
                  <div className={styles.tableWrap}>
                    <table>
                      <thead>
                        <tr>
                          <th>Actividad</th>
                          <th>Respuesta</th>
                          <th>Estado</th>
                        </tr>
                      </thead>
                      <tbody>
                        {p.record.attempts.map((a) => (
                          <tr key={a.id}>
                            <td>{a.itemId}</td>
                            <td>{JSON.stringify(a.response)}</td>
                            <td>
                              {a.understood
                                ? "Comprendida"
                                : "Revisada con reintento"}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </details>
                {p.record.cases.map((c) => (
                  <section key={c.id} className={styles.example}>
                    <h3>
                      {communities.find((v) => v.id === c.community)?.name}
                    </h3>
                    <p>{c.reflection}</p>
                    <p>{c.finalReflection}</p>
                    {c.reviewedAt ? (
                      <p>{c.review}</p>
                    ) : (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          const values = new FormData(e.currentTarget);
                          void command({
                            action: "review",
                            participantId: p.id,
                            caseId: c.id,
                            expected: p.record.revision,
                            review: String(values.get("review")),
                          });
                        }}
                      >
                        <Field className={styles.field}>
                          Observaciones educativas
                          <textarea
                            name="review"
                            minLength={10}
                            maxLength={6000}
                            required
                          />
                        </Field>
                        <button className={styles.primary} disabled={busy}>
                          Guardar revisión educativa
                        </button>
                      </form>
                    )}
                  </section>
                ))}
              </details>
            ))}
          </>
        )}
      </div>
    </section>
  );
}
