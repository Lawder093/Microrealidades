"use client";
import { ResearchField } from "./field";
import { useState } from "react";
import {
  itemTypes,
  itemTypeLabels,
  newResearchItem,
  type ResearchItem,
} from "@/lib/research/schema";
import { useMicrohubAuth } from "@/components/microhub-auth-provider";
import styles from "./research.module.css";
export function ResearchItemEditor({
  item,
  dimensions,
  blocks,
  onChange,
}: {
  item: ResearchItem;
  dimensions: Array<{ id: string; name: string }>;
  blocks: Array<{ id: string; name: string }>;
  onChange: (item: ResearchItem) => void;
}) {
  const { authFetch } = useMicrohubAuth(),
    [error, setError] = useState(""),
    [uploading, setUploading] = useState(false);
  function patch(changes: Partial<ResearchItem>) {
    const next = { ...item, ...changes };
    if (item.bankVersionId) delete next.bankVersionId;
    onChange(next);
  }
  function changeType(type: ResearchItem["type"]) {
    const numeric = ["likert", "semantic", "numeric"].includes(type);
    patch({
      type,
      reverse: false,
      scoring: numeric ? "scale" : "none",
      correct: undefined,
      scores: undefined,
      range: ["semantic", "numeric"].includes(type)
        ? {
            min: 1,
            max: 5,
            step: 1,
            left: "Extremo izquierdo",
            right: "Extremo derecho",
          }
        : undefined,
      options:
        type === "likert"
          ? newResearchItem("scale").options
          : ["semantic", "numeric", "open"].includes(type)
            ? []
            : [
                { id: "a", label: "Primera alternativa" },
                { id: "b", label: "Segunda alternativa" },
              ],
      ...(type !== "image" ? { imageId: undefined, imageAlt: undefined } : {}),
    });
  }
  const numeric = ["likert", "semantic", "numeric"].includes(item.type),
    choosable = !["open", "ranking"].includes(item.type);
  return (
    <div>
      <div className={styles.grid}>
        <ResearchField className={styles.field}>
          Identificador estable
          <input
            value={item.id}
            maxLength={80}
            onChange={(e) => patch({ id: e.target.value })}
          />
        </ResearchField>
        <ResearchField className={styles.field}>
          Tipo de reactivo
          <select
            value={item.type}
            onChange={(e) => changeType(e.target.value as ResearchItem["type"])}
          >
            {itemTypes.map((type) => (
              <option key={type} value={type}>
                {itemTypeLabels[type]}
              </option>
            ))}
          </select>
        </ResearchField>
        <ResearchField className={`${styles.field} ${styles.full}`}>
          Enunciado
          <textarea
            value={item.prompt}
            maxLength={6000}
            onChange={(e) => patch({ prompt: e.target.value })}
          />
        </ResearchField>
        <ResearchField className={styles.field}>
          Constructo
          <input
            value={item.construct}
            maxLength={500}
            onChange={(e) => patch({ construct: e.target.value })}
          />
        </ResearchField>
        <ResearchField className={styles.field}>
          Indicador
          <input
            value={item.indicator}
            maxLength={1000}
            onChange={(e) => patch({ indicator: e.target.value })}
          />
        </ResearchField>
        <ResearchField className={styles.field}>
          Dimensión
          <select
            value={item.dimension}
            onChange={(e) => patch({ dimension: e.target.value })}
          >
            {dimensions.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
        </ResearchField>
        <ResearchField className={styles.field}>
          Bloque
          <select
            value={item.block}
            onChange={(e) => patch({ block: e.target.value })}
          >
            {blocks.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
        </ResearchField>
        <label className={styles.check}>
          <input
            type="checkbox"
            checked={item.required}
            onChange={(e) => patch({ required: e.target.checked })}
          />
          Respuesta obligatoria
        </label>
        <label className={styles.check}>
          <input
            type="checkbox"
            checked={item.reverse}
            disabled={!numeric || item.scoring !== "scale"}
            onChange={(e) => patch({ reverse: e.target.checked })}
          />
          Puntuación inversa en servidor
        </label>
        <ResearchField className={styles.field}>
          Calificación
          <select
            value={item.scoring}
            onChange={(e) =>
              patch({
                scoring: e.target.value as ResearchItem["scoring"],
                correct: undefined,
                scores:
                  e.target.value === "rubric"
                    ? Object.fromEntries(item.options.map((o) => [o.id, 0]))
                    : undefined,
                reverse: false,
              })
            }
          >
            <option value="none">Sin puntuación automática</option>
            {numeric && <option value="scale">Escala numérica</option>}
            {choosable && !numeric && (
              <option value="objective">Clave objetiva</option>
            )}
            {choosable && !numeric && item.type !== "multiple" && (
              <option value="rubric">Rúbrica por alternativa</option>
            )}
          </select>
        </ResearchField>
        <ResearchField className={styles.field}>
          Ponderación
          <input
            type="number"
            min="0.01"
            max="100"
            step="0.01"
            value={item.weight}
            onChange={(e) => patch({ weight: Number(e.target.value) })}
          />
        </ResearchField>
        {item.range && (
          <>
            <ResearchField className={styles.field}>
              Valor mínimo
              <input
                type="number"
                value={item.range.min}
                onChange={(e) =>
                  patch({
                    range: { ...item.range!, min: Number(e.target.value) },
                  })
                }
              />
            </ResearchField>
            <ResearchField className={styles.field}>
              Valor máximo
              <input
                type="number"
                value={item.range.max}
                onChange={(e) =>
                  patch({
                    range: { ...item.range!, max: Number(e.target.value) },
                  })
                }
              />
            </ResearchField>
            <ResearchField className={styles.field}>
              Paso numérico
              <input
                type="number"
                min="0.01"
                step="0.01"
                value={item.range.step}
                onChange={(e) =>
                  patch({
                    range: { ...item.range!, step: Number(e.target.value) },
                  })
                }
              />
            </ResearchField>
            <ResearchField className={styles.field}>
              Etiqueta izquierda
              <input
                value={item.range.left}
                onChange={(e) =>
                  patch({ range: { ...item.range!, left: e.target.value } })
                }
              />
            </ResearchField>
            <ResearchField className={styles.field}>
              Etiqueta derecha
              <input
                value={item.range.right}
                onChange={(e) =>
                  patch({ range: { ...item.range!, right: e.target.value } })
                }
              />
            </ResearchField>
          </>
        )}
      </div>
      {item.options.length > 0 && (
        <section>
          <h3>Opciones de respuesta</h3>
          {item.options.map((option, index) => (
            <div className={styles.listItem} key={option.id}>
              <div className={styles.grid}>
                <ResearchField className={styles.field}>
                  Etiqueta de opción {index + 1}
                  <textarea
                    value={option.label}
                    maxLength={1500}
                    onChange={(e) =>
                      patch({
                        options: item.options.map((o, j) =>
                          j === index ? { ...o, label: e.target.value } : o,
                        ),
                      })
                    }
                  />
                </ResearchField>
                {item.type === "likert" && (
                  <ResearchField className={styles.field}>
                    Valor de escala {index + 1}
                    <input
                      type="number"
                      value={option.value ?? ""}
                      onChange={(e) =>
                        patch({
                          options: item.options.map((o, j) =>
                            j === index
                              ? { ...o, value: Number(e.target.value) }
                              : o,
                          ),
                        })
                      }
                    />
                  </ResearchField>
                )}
                {item.scoring === "rubric" && (
                  <ResearchField className={styles.field}>
                    Puntuación de rúbrica {index + 1}
                    <input
                      type="number"
                      step="0.01"
                      value={item.scores?.[option.id] ?? 0}
                      onChange={(e) =>
                        patch({
                          scores: {
                            ...item.scores,
                            [option.id]: Number(e.target.value),
                          },
                        })
                      }
                    />
                  </ResearchField>
                )}
              </div>
              <div className={styles.toolbar}>
                {item.scoring === "objective" && (
                  <label className={styles.check}>
                    <input
                      type={item.type === "multiple" ? "checkbox" : "radio"}
                      name={"key-" + item.id}
                      checked={item.correct?.includes(option.id) ?? false}
                      onChange={(e) =>
                        patch({
                          correct:
                            item.type === "multiple"
                              ? e.target.checked
                                ? [...(item.correct ?? []), option.id]
                                : (item.correct ?? []).filter(
                                    (id) => id !== option.id,
                                  )
                              : [option.id],
                        })
                      }
                    />
                    Forma parte de la clave
                  </label>
                )}
                {item.type !== "binary" && (
                  <button
                    type="button"
                    className={styles.secondary}
                    disabled={item.options.length <= 2}
                    onClick={() =>
                      patch({
                        options: item.options.filter((_, j) => j !== index),
                        correct: item.correct?.filter((id) => id !== option.id),
                        ...(item.scores
                          ? {
                              scores: Object.fromEntries(
                                Object.entries(item.scores).filter(
                                  ([id]) => id !== option.id,
                                ),
                              ),
                            }
                          : {}),
                      })
                    }
                  >
                    Quitar alternativa {index + 1}
                  </button>
                )}
              </div>
            </div>
          ))}
          {item.type !== "binary" && (
            <button
              type="button"
              className={styles.secondary}
              disabled={item.options.length >= 30}
              onClick={() => {
                const id = "o_" + crypto.randomUUID().slice(0, 8);
                patch({
                  options: [
                    ...item.options,
                    {
                      id,
                      label: "Nueva alternativa",
                      ...(item.type === "likert"
                        ? { value: item.options.length + 1 }
                        : {}),
                    },
                  ],
                  ...(item.scoring === "rubric"
                    ? { scores: { ...item.scores, [id]: 0 } }
                    : {}),
                });
              }}
            >
              Añadir alternativa
            </button>
          )}
        </section>
      )}
      {item.type === "multiple" && item.scoring === "objective" && (
        <ResearchField className={styles.field}>
          Regla de selección múltiple
          <select
            value={item.multipleMethod}
            onChange={(e) =>
              patch({
                multipleMethod: e.target
                  .value as ResearchItem["multipleMethod"],
              })
            }
          >
            <option value="exact">Coincidencia exacta con la clave</option>
            <option value="proportion">
              Crédito proporcional; descuenta alternativas incorrectas y limita
              a cero
            </option>
          </select>
        </ResearchField>
      )}
      {item.type === "image" && (
        <section className={styles.notice}>
          <ResearchField className={styles.field}>
            Imagen privada del reactivo
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              disabled={uploading}
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                setUploading(true);
                setError("");
                try {
                  const body = new FormData();
                  body.set("file", file);
                  const r = await authFetch("/api/investigacion/media", {
                      method: "POST",
                      body,
                    }),
                    data = await r.json();
                  if (!r.ok) throw Error(data.error);
                  patch({ imageId: data.id });
                } catch (error) {
                  setError(
                    error instanceof Error
                      ? error.message
                      : "No se pudo guardar la imagen.",
                  );
                } finally {
                  setUploading(false);
                }
              }}
            />
          </ResearchField>
          <p>
            {uploading
              ? "Guardando imagen…"
              : item.imageId
                ? "Imagen privada incorporada."
                : "PNG, JPEG o WebP; hasta 5 MB. No se admiten rastreadores ni enlaces externos."}
          </p>
          <ResearchField className={styles.field}>
            Descripción accesible de la imagen
            <input
              value={item.imageAlt ?? ""}
              maxLength={500}
              onChange={(e) => patch({ imageAlt: e.target.value })}
            />
          </ResearchField>
          {error && <p role="alert">{error}</p>}
        </section>
      )}
      <div className={styles.grid}>
        <ResearchField className={styles.field}>
          Autoría del reactivo
          <input
            value={item.author}
            maxLength={250}
            onChange={(e) => patch({ author: e.target.value })}
          />
        </ResearchField>
        <ResearchField className={styles.field}>
          Estado de revisión
          <select
            value={item.state}
            onChange={(e) =>
              patch({ state: e.target.value as ResearchItem["state"] })
            }
          >
            <option value="draft">Borrador</option>
            <option value="review">En revisión</option>
            <option value="pilot_approved">Aprobado para pilotaje</option>
            <option value="needs_changes">Requiere modificación</option>
            <option value="retired">Retirado</option>
          </select>
        </ResearchField>
        <ResearchField className={styles.field}>
          Referencias del reactivo, una por línea
          <textarea
            value={item.references.join("\n")}
            onChange={(e) =>
              patch({ references: e.target.value.split("\n").filter(Boolean) })
            }
          />
        </ResearchField>
        <ResearchField className={styles.field}>
          Observaciones metodológicas
          <textarea
            value={item.notes}
            maxLength={5000}
            onChange={(e) => patch({ notes: e.target.value })}
          />
        </ResearchField>
      </div>
    </div>
  );
}
