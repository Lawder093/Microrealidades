"use client";
import { ResearchField } from "./field";
import { useEffect, useState } from "react";
import {
  instrumentDefinition,
  newResearchItem,
  publicInstrument,
  type InstrumentDefinition,
} from "@/lib/research/schema";
import type {
  ResearchSnapshot,
  ResearchCommand,
} from "@/lib/research/client-types";
import { ResearchItemEditor } from "./item-editor";
import { ResearchPreview } from "./preview";
import styles from "./research.module.css";
const metadataFields: Array<{
  key: keyof Pick<
    InstrumentDefinition,
    | "name"
    | "abbreviation"
    | "description"
    | "authors"
    | "area"
    | "construct"
    | "theory"
    | "objective"
    | "population"
    | "context"
    | "instructions"
    | "limitations"
  >;
  label: string;
  long?: boolean;
}> = [
  { key: "name", label: "Nombre del instrumento" },
  { key: "abbreviation", label: "Abreviatura" },
  { key: "description", label: "Descripción", long: true },
  { key: "authors", label: "Autoría" },
  { key: "area", label: "Área de psicología" },
  { key: "construct", label: "Constructo evaluado" },
  { key: "theory", label: "Fundamentación teórica", long: true },
  { key: "objective", label: "Objetivo", long: true },
  { key: "population", label: "Población de interés", long: true },
  { key: "context", label: "Contexto de aplicación", long: true },
  {
    key: "instructions",
    label: "Instrucciones para participantes",
    long: true,
  },
  { key: "limitations", label: "Limitaciones", long: true },
];
export function ResearchBuilder({
  snapshot,
  command,
  onDirty,
}: {
  snapshot: ResearchSnapshot;
  command: ResearchCommand;
  onDirty: (value: boolean) => void;
}) {
  const instrument = snapshot.instrument!,
    [draft, setDraft] = useState(instrument.draft),
    [section, setSection] = useState("identity"),
    [selected, setSelected] = useState(0),
    [dirty, setDirty] = useState(false),
    [pending, setPending] = useState(false),
    [error, setError] = useState(""),
    [preview, setPreview] = useState<HTMLElement | null>(null),
    [bankId, setBankId] = useState("");
  const update = (value: InstrumentDefinition) => {
    setDraft(value);
    setDirty(true);
    onDirty(true);
    setError("");
  };
  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => {
      if (dirty) {
        event.preventDefault();
        event.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  const patch = (changes: Partial<InstrumentDefinition>) =>
    update({ ...draft, ...changes });
  async function save() {
    const parsed = instrumentDefinition.safeParse(draft);
    if (!parsed.success) {
      setError(
        parsed.error.issues
          .slice(0, 8)
          .map((i) => i.message)
          .join(" "),
      );
      return;
    }
    setPending(true);
    try {
      await command({
        action: "instrument.save",
        id: instrument.id,
        expected: instrument.lockVersion,
        definition: parsed.data,
      });
      setDirty(false);
      onDirty(false);
    } catch (error) {
      setError(error instanceof Error ? error.message : "No se pudo guardar.");
    } finally {
      setPending(false);
    }
  }
  const item = draft.items[selected] ?? draft.items[0],
    valid = instrumentDefinition.safeParse(draft).success;
  return (
    <section className={styles.panel}>
      <div className={styles.toolbar}>
        <span className={styles.tag}>
          Borrador · revisión {instrument.lockVersion}
        </span>
        <span role="status">
          {dirty ? "Cambios pendientes de guardar" : "Borrador guardado"}
        </span>
        <button
          type="button"
          className={styles.button}
          disabled={pending || !dirty}
          onClick={() => void save()}
        >
          {pending ? "Guardando…" : "Guardar borrador"}
        </button>
        <button
          type="button"
          className={styles.secondary}
          disabled={!valid}
          onClick={(e) => setPreview(e.currentTarget)}
        >
          Previsualizar instrumento
        </button>
      </div>
      <p className={styles.muted}>
        Las versiones selladas y las aplicaciones existentes permanecen
        inmutables. Guardar modifica exclusivamente este borrador.
      </p>
      {error && (
        <p role="alert" className={`${styles.notice} ${styles.error}`}>
          {error}
        </p>
      )}
      <nav className={styles.nav} aria-label="Secciones del constructor">
        {[
          ["identity", "Identificación"],
          ["structure", "Estructura"],
          ["items", "Reactivos"],
          ["rules", "Calificación y navegación"],
        ].map(([id, name]) => (
          <button
            key={id}
            type="button"
            aria-pressed={section === id}
            onClick={() => setSection(id)}
          >
            {name}
          </button>
        ))}
      </nav>
      {section === "identity" && (
        <div className={styles.grid}>
          {metadataFields.map((field) => (
            <ResearchField
              className={`${styles.field} ${field.long ? styles.full : ""}`}
              key={field.key}
            >
              {field.label}
              {field.long ? (
                <textarea
                  value={draft[field.key]}
                  onChange={(e) => patch({ [field.key]: e.target.value })}
                />
              ) : (
                <input
                  value={draft[field.key]}
                  onChange={(e) => patch({ [field.key]: e.target.value })}
                />
              )}
            </ResearchField>
          ))}
          <ResearchField className={styles.field}>
            Tiempo estimado en minutos (opcional)
            <input
              type="number"
              min="1"
              max="240"
              value={draft.estimatedMinutes ?? ""}
              onChange={(e) =>
                patch({
                  estimatedMinutes: e.target.value
                    ? Number(e.target.value)
                    : null,
                })
              }
            />
          </ResearchField>
          <ResearchField className={`${styles.field} ${styles.full}`}>
            Referencias bibliográficas, una por línea
            <textarea
              value={draft.references.join("\n")}
              onChange={(e) =>
                patch({
                  references: e.target.value.split("\n").filter(Boolean),
                })
              }
            />
          </ResearchField>
        </div>
      )}
      {section === "structure" && (
        <div>
          <h3>Dimensiones y subdimensiones</h3>
          {draft.dimensions.map((dimension, j) => (
            <div className={styles.listItem} key={dimension.id}>
              <div className={styles.grid}>
                <ResearchField className={styles.field}>
                  Nombre de dimensión {j + 1}
                  <input
                    value={dimension.name}
                    onChange={(e) =>
                      patch({
                        dimensions: draft.dimensions.map((d, k) =>
                          k === j ? { ...d, name: e.target.value } : d,
                        ),
                      })
                    }
                  />
                </ResearchField>
                <ResearchField className={styles.field}>
                  Dimensión superior
                  <select
                    value={dimension.parent ?? ""}
                    onChange={(e) =>
                      patch({
                        dimensions: draft.dimensions.map((d, k) =>
                          k === j
                            ? { ...d, parent: e.target.value || null }
                            : d,
                        ),
                      })
                    }
                  >
                    <option value="">Sin dimensión superior</option>
                    {draft.dimensions
                      .filter((d) => d.id !== dimension.id)
                      .map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.name}
                        </option>
                      ))}
                  </select>
                </ResearchField>
                <ResearchField className={`${styles.field} ${styles.full}`}>
                  Descripción de dimensión
                  <textarea
                    value={dimension.description}
                    onChange={(e) =>
                      patch({
                        dimensions: draft.dimensions.map((d, k) =>
                          k === j ? { ...d, description: e.target.value } : d,
                        ),
                      })
                    }
                  />
                </ResearchField>
              </div>
              <button
                type="button"
                className={styles.secondary}
                disabled={
                  draft.dimensions.length <= 1 ||
                  draft.items.some((i) => i.dimension === dimension.id) ||
                  draft.dimensions.some((d) => d.parent === dimension.id)
                }
                onClick={() =>
                  patch({
                    dimensions: draft.dimensions.filter((_, k) => k !== j),
                  })
                }
              >
                Retirar dimensión sin referencias
              </button>
            </div>
          ))}
          <button
            type="button"
            className={styles.secondary}
            onClick={() =>
              patch({
                dimensions: [
                  ...draft.dimensions,
                  {
                    id: "dim_" + crypto.randomUUID().slice(0, 8),
                    name: "Nueva dimensión",
                    parent: null,
                    description: "",
                  },
                ],
              })
            }
          >
            Añadir dimensión
          </button>
          <h3>Bloques</h3>
          {draft.blocks.map((block, j) => (
            <div className={styles.listItem} key={block.id}>
              <ResearchField className={styles.field}>
                Nombre del bloque {j + 1}
                <input
                  value={block.name}
                  onChange={(e) =>
                    patch({
                      blocks: draft.blocks.map((b, k) =>
                        k === j ? { ...b, name: e.target.value } : b,
                      ),
                    })
                  }
                />
              </ResearchField>
              <ResearchField className={styles.field}>
                Instrucciones del bloque
                <textarea
                  value={block.instructions}
                  onChange={(e) =>
                    patch({
                      blocks: draft.blocks.map((b, k) =>
                        k === j ? { ...b, instructions: e.target.value } : b,
                      ),
                    })
                  }
                />
              </ResearchField>
              <div className={styles.toolbar}>
                <button
                  type="button"
                  className={styles.secondary}
                  disabled={j === 0}
                  onClick={() => {
                    const blocks = [...draft.blocks];
                    [blocks[j - 1], blocks[j]] = [blocks[j], blocks[j - 1]];
                    patch({ blocks });
                  }}
                >
                  Subir bloque
                </button>
                <button
                  type="button"
                  className={styles.secondary}
                  disabled={
                    draft.blocks.length <= 1 ||
                    draft.items.some((i) => i.block === block.id)
                  }
                  onClick={() =>
                    patch({ blocks: draft.blocks.filter((_, k) => k !== j) })
                  }
                >
                  Retirar bloque sin reactivos
                </button>
              </div>
            </div>
          ))}
          <button
            type="button"
            className={styles.secondary}
            onClick={() =>
              patch({
                blocks: [
                  ...draft.blocks,
                  {
                    id: "block_" + crypto.randomUUID().slice(0, 8),
                    name: "Nuevo bloque",
                    instructions: "",
                  },
                ],
              })
            }
          >
            Añadir bloque
          </button>
        </div>
      )}
      {section === "items" && (
        <div>
          <div className={styles.toolbar}>
            <button
              type="button"
              className={styles.button}
              onClick={() => {
                const item = newResearchItem(
                  "item_" + crypto.randomUUID().slice(0, 8),
                  draft.dimensions[0].id,
                );
                item.block = draft.blocks[0].id;
                patch({ items: [...draft.items, item] });
                setSelected(draft.items.length);
              }}
            >
              Añadir reactivo
            </button>
            <ResearchField className={styles.field}>
              Versión del banco
              <select
                value={bankId}
                onChange={(e) => setBankId(e.target.value)}
              >
                <option value="">Selecciona un reactivo del banco</option>
                {snapshot.bank
                  .filter((b) => b.state !== "retired")
                  .map((b) => (
                    <option key={b.versionId} value={b.versionId}>
                      {b.title} · revisión {b.version}
                    </option>
                  ))}
              </select>
            </ResearchField>
            <button
              type="button"
              className={styles.secondary}
              disabled={!bankId}
              onClick={() => {
                const bank = snapshot.bank.find((b) => b.versionId === bankId);
                if (!bank) return;
                patch({
                  items: [
                    ...draft.items,
                    {
                      ...structuredClone(bank.definition),
                      id: "item_" + crypto.randomUUID().slice(0, 8),
                      dimension: draft.dimensions[0].id,
                      block: draft.blocks[0].id,
                      bankVersionId: bank.versionId,
                    },
                  ],
                });
                setSelected(draft.items.length);
              }}
            >
              Incorporar copia del banco
            </button>
          </div>
          <div className={styles.itemLayout}>
            <nav
              className={styles.itemNavigation}
              aria-label="Reactivos del borrador"
            >
              {draft.items.map((entry, j) => (
                <button
                  key={entry.id + "-" + j}
                  type="button"
                  aria-pressed={selected === j}
                  onClick={() => setSelected(j)}
                >
                  {j + 1}. {entry.prompt.slice(0, 100)}
                  <small>{entry.id}</small>
                </button>
              ))}
            </nav>
            <div>
              <div className={styles.toolbar}>
                <button
                  type="button"
                  className={styles.secondary}
                  disabled={selected === 0}
                  onClick={() => {
                    const items = [...draft.items];
                    [items[selected - 1], items[selected]] = [
                      items[selected],
                      items[selected - 1],
                    ];
                    patch({ items });
                    setSelected((j) => j - 1);
                  }}
                >
                  Subir reactivo
                </button>
                <button
                  type="button"
                  className={styles.secondary}
                  disabled={selected >= draft.items.length - 1}
                  onClick={() => {
                    const items = [...draft.items];
                    [items[selected + 1], items[selected]] = [
                      items[selected],
                      items[selected + 1],
                    ];
                    patch({ items });
                    setSelected((j) => j + 1);
                  }}
                >
                  Bajar reactivo
                </button>
                <button
                  type="button"
                  className={styles.danger}
                  disabled={draft.items.length <= 1}
                  onClick={() => {
                    patch({
                      items: draft.items.filter((_, j) => j !== selected),
                    });
                    setSelected((j) => Math.max(0, j - 1));
                  }}
                >
                  Quitar del borrador
                </button>
              </div>
              <ResearchItemEditor
                key={selected}
                item={item}
                dimensions={draft.dimensions}
                blocks={draft.blocks}
                onChange={(next) =>
                  patch({
                    items: draft.items.map((entry, j) =>
                      j === selected ? next : entry,
                    ),
                  })
                }
              />
            </div>
          </div>
        </div>
      )}
      {section === "rules" && (
        <div>
          <div className={styles.grid}>
            <ResearchField className={styles.field}>
              Operación dimensional
              <select
                value={draft.scoring.aggregation}
                onChange={(e) =>
                  patch({
                    scoring: {
                      ...draft.scoring,
                      aggregation: e.target
                        .value as InstrumentDefinition["scoring"]["aggregation"],
                    },
                  })
                }
              >
                <option value="sum">Suma</option>
                <option value="mean">Promedio</option>
                <option value="weighted_mean">Promedio ponderado</option>
                <option value="percentage">
                  Porcentaje del rango configurado
                </option>
              </select>
            </ResearchField>
            <ResearchField className={styles.field}>
              Tratamiento de datos faltantes
              <select
                value={draft.scoring.missing}
                onChange={(e) =>
                  patch({
                    scoring: {
                      ...draft.scoring,
                      missing: e.target.value as "complete" | "available",
                    },
                  })
                }
              >
                <option value="complete">
                  Exigir dimensión completa para puntuar
                </option>
                <option value="available">
                  Usar observados, sin imputación
                </option>
              </select>
            </ResearchField>
            <ResearchField className={styles.field}>
              Porcentaje mínimo contestado por dimensión
              <input
                type="number"
                min="1"
                max="100"
                value={draft.scoring.minimumAnsweredPercent}
                onChange={(e) =>
                  patch({
                    scoring: {
                      ...draft.scoring,
                      minimumAnsweredPercent: Number(e.target.value),
                    },
                  })
                }
              />
            </ResearchField>
            <ResearchField className={styles.field}>
              Límite de tiempo por instrumento (opcional)
              <input
                type="number"
                min="1"
                max="240"
                value={draft.navigation.timeLimitMinutes ?? ""}
                onChange={(e) =>
                  patch({
                    navigation: {
                      ...draft.navigation,
                      timeLimitMinutes: e.target.value
                        ? Number(e.target.value)
                        : null,
                    },
                  })
                }
              />
            </ResearchField>
          </div>
          {[
            ["back", "Permitir regresar a preguntas anteriores"],
            ["skipOptional", "Permitir omitir preguntas opcionales"],
            ["randomizeItems", "Aleatorizar reactivos dentro de cada bloque"],
            [
              "randomizeOptions",
              "Aleatorizar alternativas (sin invertir escalas Likert)",
            ],
          ].map(([key, label]) => (
            <label className={styles.check} key={key}>
              <input
                type="checkbox"
                checked={Boolean(
                  draft.navigation[key as keyof typeof draft.navigation],
                )}
                onChange={(e) =>
                  patch({
                    navigation: {
                      ...draft.navigation,
                      [key]: e.target.checked,
                    },
                  })
                }
              />
              {label}
            </label>
          ))}
          <p className={styles.notice}>
            Las operaciones permitidas están definidas por el motor. No se
            ejecutan fórmulas ni código introducidos en el editor. Los
            ordenamientos y textos abiertos no se califican automáticamente.
          </p>
          <h3>Retroalimentación autorizada</h3>
          <p className={styles.muted}>
            Solo se mostrará si la campaña la habilita. No debe presentar
            puntuaciones experimentales como diagnósticos ni decisiones
            laborales.
          </p>
          {draft.interpretations.map((rule, j) => (
            <div className={styles.listItem} key={j}>
              <div className={styles.grid}>
                <ResearchField className={styles.field}>
                  Dimensión de la regla
                  <select
                    value={rule.dimension}
                    onChange={(e) =>
                      patch({
                        interpretations: draft.interpretations.map((r, k) =>
                          k === j ? { ...r, dimension: e.target.value } : r,
                        ),
                      })
                    }
                  >
                    {draft.dimensions.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                </ResearchField>
                <ResearchField className={styles.field}>
                  Mínimo inclusivo
                  <input
                    type="number"
                    value={rule.min}
                    onChange={(e) =>
                      patch({
                        interpretations: draft.interpretations.map((r, k) =>
                          k === j ? { ...r, min: Number(e.target.value) } : r,
                        ),
                      })
                    }
                  />
                </ResearchField>
                <ResearchField className={styles.field}>
                  Máximo inclusivo
                  <input
                    type="number"
                    value={rule.max}
                    onChange={(e) =>
                      patch({
                        interpretations: draft.interpretations.map((r, k) =>
                          k === j ? { ...r, max: Number(e.target.value) } : r,
                        ),
                      })
                    }
                  />
                </ResearchField>
                <ResearchField className={`${styles.field} ${styles.full}`}>
                  Texto aprobado
                  <textarea
                    value={rule.text}
                    onChange={(e) =>
                      patch({
                        interpretations: draft.interpretations.map((r, k) =>
                          k === j ? { ...r, text: e.target.value } : r,
                        ),
                      })
                    }
                  />
                </ResearchField>
              </div>
              <button
                type="button"
                className={styles.secondary}
                onClick={() =>
                  patch({
                    interpretations: draft.interpretations.filter(
                      (_, k) => k !== j,
                    ),
                  })
                }
              >
                Retirar regla
              </button>
            </div>
          ))}
          <button
            type="button"
            className={styles.secondary}
            onClick={() =>
              patch({
                interpretations: [
                  ...draft.interpretations,
                  {
                    dimension: draft.dimensions[0].id,
                    min: 0,
                    max: 100,
                    text: "Retroalimentación pendiente de revisión profesional.",
                  },
                ],
              })
            }
          >
            Añadir regla
          </button>
          <ResearchField className={styles.field}>
            Fundamento y autorización de las reglas
            <textarea
              value={draft.interpretationApproval}
              onChange={(e) =>
                patch({ interpretationApproval: e.target.value })
              }
            />
          </ResearchField>
        </div>
      )}
      {preview && (
        <ResearchPreview
          definition={publicInstrument(draft)}
          opener={preview}
          onClose={() => setPreview(null)}
        />
      )}
    </section>
  );
}
