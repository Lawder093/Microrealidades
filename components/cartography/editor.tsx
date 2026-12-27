"use client";
import { useRef, useState } from "react";
import Link from "next/link";
import { ResearchField as Field } from "@/components/research/field";
import {
  GenogramCanvas,
  type CanvasApi,
  type CanvasPresentation,
} from "@/components/genogram/canvas";
import {
  useLeaveGuard,
  leaveMessage,
} from "@/components/genogram/use-leave-guard";
import {
  commitHistory,
  undoHistory,
  redoHistory,
  type History,
} from "@/lib/genogram/history";
import { freePosition } from "@/lib/genogram/operations";
import type { Point, Selection } from "@/lib/genogram/model";
import {
  canvasGraph,
  nodeDrawing,
  edgeDrawing,
} from "@/lib/cartography/drawing";
import {
  newCartography,
  learningCases,
  learningMap,
  criticalQuestions,
  dimensions,
} from "@/lib/cartography/content";
import {
  edgeLabels,
  MAX_FILE_BYTES,
  importCartography,
  validateCartography,
  removeNode,
  captureVersion,
  type Cartography,
  type CartographyNode,
} from "@/lib/cartography/model";
import {
  NodeProperties,
  EdgeProperties,
  ConnectionForm,
  CategoryProperties,
} from "./properties";
import { GuidedJourney } from "./guided";
import { Versions } from "./versions";
import { CartographyExports } from "./exports";
import common from "@/components/genogram/genogram.module.css";
import styles from "./cartography.module.css";
type Tab = "people" | "canvas" | "properties";
export function CartographyEditor({ initial }: { initial: Cartography }) {
  const [history, setHistory] = useState<History<Cartography>>({
      past: [],
      present: initial,
      future: [],
    }),
    historyRef = useRef(history),
    [saved, setSaved] = useState(JSON.stringify(initial));
  const [selection, setSelection] = useState<Selection>(null),
    [categoryId, setCategoryId] = useState(""),
    [activeCategory, setActiveCategory] = useState(
      initial.map.categories[0].id,
    ),
    [filter, setFilter] = useState("all"),
    [tab, setTab] = useState<Tab>("canvas"),
    [pan, setPan] = useState(false),
    [composer, setComposer] = useState(false),
    [draft, setDraft] = useState(false),
    [revision, setRevision] = useState(0),
    [guide, setGuide] = useState(0),
    [error, setError] = useState(""),
    [status, setStatus] = useState(""),
    [exporting, setExporting] = useState(false),
    [versions, setVersions] = useState(false);
  const canvas = useRef<CanvasApi>(null),
    input = useRef<HTMLInputElement>(null),
    document = history.present,
    map = document.map,
    graph = canvasGraph(map, filter);
  const dirty = JSON.stringify(document) !== saved || draft;
  useLeaveGuard(dirty);
  const node =
      selection?.kind === "person"
        ? map.nodes.find((n) => n.id === selection.id)
        : undefined,
    edge =
      selection?.kind === "relation"
        ? map.edges.find((e) => e.id === selection.id)
        : undefined,
    category = map.categories.find((c) => c.id === categoryId),
    active =
      map.categories.find((c) => c.id === activeCategory) ?? map.categories[0];
  function setTimeline(next: History<Cartography>) {
    historyRef.current = next;
    setHistory(next);
  }
  function apply(fn: (d: Cartography) => Cartography) {
    try {
      const next = validateCartography(fn(historyRef.current.present));
      setTimeline(commitHistory(historyRef.current, next));
      setError("");
      return true;
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "No se pudo aplicar el cambio.",
      );
      return false;
    }
  }
  function discard() {
    if (draft && !confirm("Hay textos sin incorporar al mapa. ¿Descartarlos?"))
      return false;
    if (draft) setRevision((v) => v + 1);
    setDraft(false);
    return true;
  }
  function choose(next: Selection) {
    if (!discard()) return false;
    setSelection(next);
    setCategoryId("");
    setComposer(false);
    setError("");
    return true;
  }
  function inspect(next: Selection) {
    setSelection(next);
    if (matchMedia("(max-width:1100px)").matches) setTab("properties");
  }
  function fit() {
    requestAnimationFrame(() => canvas.current?.fit());
  }
  function addNode(
    category: string,
    point?: Point,
    content?: Partial<CartographyNode>,
  ) {
    if (!discard()) return false;
    const center = canvas.current?.center() ?? { x: 105, y: 36 },
      position = freePosition(
        canvasGraph(map),
        point ?? { x: center.x - 105, y: center.y - 36 },
      ),
      n: CartographyNode = {
        id: crypto.randomUUID(),
        label: "",
        categoryId: category,
        x: position.x,
        y: position.y,
        description: "",
        question: "",
        reflection: "",
        ...content,
      };
    if (
      !apply((d) => ({ ...d, map: { ...d.map, nodes: [...d.map.nodes, n] } }))
    )
      return false;
    setFilter("all");
    setSelection({ kind: "person", id: n.id });
    setComposer(false);
    setCategoryId("");
    setStatus("Elemento incorporado. Su significado lo defines tú.");
    fit();
    return true;
  }
  function remove(target: NonNullable<Selection>) {
    if (
      !discard() ||
      !confirm(
        target.kind === "person"
          ? "¿Eliminar este elemento y sus conexiones? Puedes deshacerlo."
          : "¿Eliminar esta conexión? Puedes deshacerlo.",
      )
    )
      return;
    apply((d) =>
      target.kind === "person"
        ? removeNode(d, target.id)
        : {
            ...d,
            map: {
              ...d.map,
              edges: d.map.edges.filter((e) => e.id !== target.id),
            },
          },
    );
    setSelection(null);
    setComposer(false);
  }
  function replace(next: Cartography) {
    if (dirty && !confirm(leaveMessage)) return;
    setTimeline({ past: [], present: next, future: [] });
    setSaved(JSON.stringify(next));
    setSelection(null);
    setCategoryId("");
    setFilter("all");
    setComposer(false);
    setDraft(false);
    setRevision((v) => v + 1);
    setTab("canvas");
    setError("");
    fit();
  }
  async function importFile(file: File | undefined) {
    if (!file) return;
    try {
      if (file.size > MAX_FILE_BYTES) throw Error("El JSON supera 2 MB.");
      replace(importCartography(await file.text()));
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo importar.");
    } finally {
      if (input.current) input.current.value = "";
    }
  }
  function travel(redo = false) {
    if (!discard()) return;
    setTimeline((redo ? redoHistory : undoHistory)(historyRef.current));
    setSelection(null);
    setCategoryId("");
    setComposer(false);
  }
  const presentation: CanvasPresentation = {
    label: "Lienzo de cartografía",
    helpId: "cartography-canvas-help",
    emptyText: "Añade un elemento o comienza una exploración guiada.",
    showGenerations: false,
    person: (p) => nodeDrawing(p, map),
    relation: (r, g) => edgeDrawing(r, g, map),
    personLabel: (p) => "Elemento: " + (p.label || "sin título"),
    relationLabel: (r) => {
      const e = map.edges.find((e) => e.id === r.id)!;
      return (
        edgeLabels[e.kind] +
        ": " +
        (map.nodes.find((n) => n.id === e.from)?.label || "sin título") +
        " → " +
        (map.nodes.find((n) => n.id === e.to)?.label || "sin título")
      );
    },
  };
  return (
    <section
      className={`${common.editor} ${styles.editor}`}
      aria-label="Editor de Cartografía"
      onKeyDown={(e) => {
        if (
          (e.ctrlKey || e.metaKey) &&
          !e.altKey &&
          !(e.target as Element).closest(
            "input,textarea,select,[contenteditable=true]",
          ) &&
          ["z", "y"].includes(e.key.toLowerCase())
        ) {
          e.preventDefault();
          travel(e.shiftKey || e.key.toLowerCase() === "y");
        }
      }}
    >
      <div className={common.editorHeading}>
        <div>
          <p className={common.eyebrow}>
            Proyecto 07 · Prototipo experimental v0.1
          </p>
          <h1>
            Cartografía
            <span className={styles.subtitle}>de Microrealidades</span>
          </h1>
        </div>
        <p className={common.privacyBadge}>
          Solo en este navegador
          <span>
            {dirty ? "Cambios sin guardar en JSON" : "Sin cambios pendientes"}
          </span>
        </p>
      </div>
      <p className={common.modeNote}>
        Exploración psicosocial situada, no evaluación, diagnóstico ni
        tratamiento. Uso personal para mayores de edad. No registres nombres
        reales, domicilios ni datos identificables.
      </p>
      <div className={common.toolbar} aria-label="Controles de cartografía">
        <div className={common.toolbarGroup}>
          {(
            [
              ["guided", "Exploración guiada"],
              ["free", "Modo libre"],
              ["learning", "Aprendizaje"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              aria-pressed={document.mode === id}
              onClick={() => {
                if (discard()) apply((d) => ({ ...d, mode: id }));
              }}
            >
              {label}
            </button>
          ))}
        </div>
        <div className={common.toolbarGroup}>
          <button onClick={() => input.current?.click()}>Importar JSON</button>
          <button disabled={!history.past.length} onClick={() => travel()}>
            Deshacer
          </button>
          <button
            disabled={!history.future.length}
            onClick={() => travel(true)}
          >
            Rehacer
          </button>
          <button aria-pressed={pan} onClick={() => setPan(!pan)}>
            {pan ? "Desplazar activo" : "Desplazar"}
          </button>
          <button
            aria-label="Alejar mapa"
            onClick={() => canvas.current?.zoom(0.8)}
          >
            −
          </button>
          <button
            aria-label="Acercar mapa"
            onClick={() => canvas.current?.zoom(1.25)}
          >
            +
          </button>
          <button
            onClick={() => {
              setTab("canvas");
              fit();
            }}
          >
            Ajustar mapa
          </button>
        </div>
        <div className={common.toolbarGroup}>
          <button
            aria-expanded={versions}
            onClick={() => setVersions(!versions)}
          >
            Versiones temporales
          </button>
          <button
            className={common.primary}
            aria-expanded={exporting}
            onClick={() => {
              if (draft) {
                setError(
                  "Incorpora o descarta los textos pendientes antes de guardar.",
                );
                return;
              }
              setExporting(!exporting);
            }}
          >
            Guardar / exportar
          </button>
          <button
            onClick={() => {
              if (
                confirm(
                  "¿Borrar completamente el mapa, sus versiones y el historial de esta sesión? Esta acción no se puede deshacer.",
                )
              ) {
                const next = newCartography();
                setTimeline({ past: [], present: next, future: [] });
                setSaved(JSON.stringify(next));
                setSelection(null);
                setCategoryId("");
                setComposer(false);
                setDraft(false);
                setRevision((v) => v + 1);
                setFilter("all");
                setStatus(
                  "Mapa, versiones e historial de esta sesión borrados.",
                );
              }
            }}
          >
            Borrar completamente
          </button>
        </div>
      </div>
      <input
        ref={input}
        type="file"
        accept=".json,application/json"
        hidden
        onChange={(e) => {
          void importFile(e.target.files?.[0]);
        }}
        aria-label="Importar cartografía JSON"
      />
      <div className={common.messages}>
        <p role="status">{status}</p>
        {error && (
          <p role="alert" className={common.error}>
            {error}
          </p>
        )}
      </div>
      {document.mode === "guided" && (
        <GuidedJourney
          key={revision + ":" + guide}
          index={guide}
          onIndex={(n) => {
            setDraft(false);
            setGuide(n);
          }}
          onDirty={() => setDraft(true)}
          onAdd={(label, description, question, index) => {
            const target =
              map.categories.find((c) => c.name === dimensions[index][0]) ??
              active;
            setDraft(false);
            const center = canvas.current?.center() ?? { x: 105, y: 36 },
              position = freePosition(canvasGraph(map), {
                x: center.x - 105,
                y: center.y - 36,
              }),
              n: CartographyNode = {
                id: crypto.randomUUID(),
                label: label.trim() || target.name,
                categoryId: target.id,
                x: position.x,
                y: position.y,
                description,
                question,
                reflection: "",
              };
            if (
              apply((d) => ({
                ...d,
                map: { ...d.map, nodes: [...d.map.nodes, n] },
              }))
            ) {
              setStatus("Tu reflexión se incorporó al mapa.");
              setSelection(null);
              fit();
              return true;
            }
            setDraft(true);
            return false;
          }}
        />
      )}
      {document.mode === "learning" && (
        <section className={styles.learning} aria-label="Casos ficticios">
          <h2>Practicar sin datos personales</h2>
          <p>
            Casos escritos para este prototipo, no resultados empíricos ni
            representaciones de comunidades concretas.
          </p>
          <div>
            {learningCases.map((c, i) => (
              <button
                key={c.title}
                onClick={() =>
                  replace({ ...learningMap(i), id: crypto.randomUUID() })
                }
              >
                {c.title}
              </button>
            ))}
          </div>
          <p>{map.reflection}</p>
        </section>
      )}
      <div
        className={common.mobileTabs}
        role="group"
        aria-label="Paneles de cartografía"
      >
        {(
          [
            ["people", "Elementos"],
            ["canvas", "Lienzo"],
            ["properties", "Propiedades"],
          ] as const
        ).map(([id, label]) => (
          <button key={id} aria-pressed={tab === id} onClick={() => setTab(id)}>
            {label}
          </button>
        ))}
      </div>
      <div className={common.workspace} data-active-panel={tab}>
        <aside
          className={common.leftPanel}
          id="cartography-elements"
          aria-label="Elementos y dimensiones"
        >
          <p className={common.panelLabel}>01 / Situar</p>
          <h2>Elementos y dimensiones</h2>
          <Field className={common.field}>
            Dimensión para un nuevo elemento
            <select
              value={active.id}
              onChange={(e) => setActiveCategory(e.target.value)}
            >
              {map.categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name || "Dimensión sin título"}
                </option>
              ))}
            </select>
          </Field>
          <button
            className={common.primary}
            draggable
            onDragStart={(e) => {
              e.dataTransfer.setData(
                "application/x-microrealidades-genogram-symbol",
                active.symbol,
              );
              e.dataTransfer.effectAllowed = "copy";
            }}
            onClick={() => {
              if (addNode(active.id)) {
                if (matchMedia("(max-width:1100px)").matches)
                  setTab("properties");
              }
            }}
          >
            Añadir elemento
          </button>
          <p className={common.help}>
            También puedes arrastrar este botón al lienzo.
          </p>
          <button
            className={common.secondary}
            disabled={map.nodes.length < 2}
            onClick={() => {
              if (discard()) {
                setComposer(true);
                setCategoryId("");
                setSelection(null);
                setTab("properties");
              }
            }}
          >
            Conectar elementos
          </button>
          <Field className={common.field}>
            Filtrar dimensiones
            <select
              value={
                map.categories.some((c) => c.id === filter) ? filter : "all"
              }
              onChange={(e) => {
                if (discard()) {
                  setFilter(e.target.value);
                  setSelection(null);
                  setCategoryId("");
                  setComposer(false);
                  fit();
                }
              }}
            >
              <option value="all">Todas las dimensiones</option>
              {map.categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name || "Dimensión sin título"}
                </option>
              ))}
            </select>
          </Field>
          <p className={common.help}>
            El filtro solo modifica la vista, no elimina datos. Los archivos
            incluyen todo el mapa.
          </p>
          <h3>
            Elementos <span className={common.count}>{map.nodes.length}</span>
          </h3>
          <ul className={common.elementList}>
            {map.nodes
              .filter((n) => filter === "all" || n.categoryId === filter)
              .map((n) => (
                <li key={n.id}>
                  <button
                    aria-pressed={selection?.id === n.id}
                    onClick={() => {
                      const next = { kind: "person" as const, id: n.id };
                      if (choose(next)) inspect(next);
                    }}
                  >
                    {n.label || "Elemento sin título"}
                  </button>
                </li>
              ))}
          </ul>
          <h3>Conexiones</h3>
          <ul className={common.elementList}>
            {graph.relations.map((r) => (
              <li key={r.id}>
                <button
                  onClick={() => {
                    const next = { kind: "relation" as const, id: r.id };
                    if (choose(next)) inspect(next);
                  }}
                >
                  {presentation.relationLabel(r, graph)}
                </button>
              </li>
            ))}
          </ul>
          <details>
            <summary>Editar dimensiones y símbolos</summary>
            {map.categories.map((c) => (
              <button
                key={c.id}
                className={styles.categoryButton}
                onClick={() => {
                  if (!discard()) return;
                  setCategoryId(c.id);
                  setSelection(null);
                  setComposer(false);
                  setTab("properties");
                }}
              >
                {c.name || "Dimensión sin título"}
              </button>
            ))}
            <button
              className={common.secondary}
              disabled={map.categories.length >= 30}
              onClick={() => {
                if (!discard()) return;
                const c = {
                  id: crypto.randomUUID(),
                  name: "Nueva dimensión",
                  color: "blue" as const,
                  symbol: "circle" as const,
                  glyph: "",
                };
                if (
                  apply((d) => ({
                    ...d,
                    map: { ...d.map, categories: [...d.map.categories, c] },
                  }))
                ) {
                  setCategoryId(c.id);
                  setSelection(null);
                  setComposer(false);
                  setTab("properties");
                }
              }}
            >
              Crear dimensión
            </button>
          </details>
        </aside>
        <div className={common.canvasPanel}>
          <GenogramCanvas
            ref={canvas}
            graph={graph}
            advanced
            selection={selection}
            pan={pan}
            presentation={presentation}
            onSelect={choose}
            onInspect={inspect}
            onMove={(id, point) => {
              apply((d) => ({
                ...d,
                map: {
                  ...d.map,
                  nodes: d.map.nodes.map((n) =>
                    n.id === id ? { ...n, ...point } : n,
                  ),
                },
              }));
            }}
            onAdd={(symbol, point) => {
              if (["circle", "square", "diamond"].includes(symbol))
                addNode(active.id, point);
            }}
            onDelete={remove}
          />
          <p className={common.canvasHelp} id="cartography-canvas-help">
            Arrastra los elementos; pellizca con dos dedos para ampliar.
            Teclado: Tab elige; Enter abre propiedades; flechas mueven el
            elemento o desplazan el fondo; +/− amplían; Inicio encuadra.
            Deshacer: Ctrl/Cmd+Z.
          </p>
        </div>
        <aside
          className={common.rightPanel}
          id="cartography-properties"
          aria-label="Propiedades de cartografía"
        >
          <p className={common.panelLabel}>02 / Relacionar y reflexionar</p>
          <button
            className={common.backToCanvas}
            onClick={() => setTab("canvas")}
          >
            Volver al lienzo
          </button>
          {node ? (
            <NodeProperties
              node={node}
              map={map}
              onChange={(patch) => {
                apply((d) => ({
                  ...d,
                  map: {
                    ...d.map,
                    nodes: d.map.nodes.map((n) =>
                      n.id === node.id ? { ...n, ...patch, id: n.id } : n,
                    ),
                  },
                }));
              }}
              onDelete={() => remove({ kind: "person", id: node.id })}
            />
          ) : edge ? (
            <EdgeProperties
              edge={edge}
              map={map}
              onChange={(patch) => {
                apply((d) => ({
                  ...d,
                  map: {
                    ...d.map,
                    edges: d.map.edges.map((e) =>
                      e.id === edge.id ? { ...e, ...patch, id: e.id } : e,
                    ),
                  },
                }));
              }}
              onDelete={() => remove({ kind: "relation", id: edge.id })}
            />
          ) : category ? (
            <CategoryProperties
              category={category}
              onChange={(patch) => {
                apply((d) => ({
                  ...d,
                  map: {
                    ...d.map,
                    categories: d.map.categories.map((c) =>
                      c.id === category.id ? { ...c, ...patch, id: c.id } : c,
                    ),
                  },
                }));
              }}
              onDelete={() => {
                if (
                  map.nodes.some((n) => n.categoryId === category.id) ||
                  map.categories.length === 1
                ) {
                  setError(
                    "Conserva al menos una dimensión y reasigna sus elementos antes de eliminarla.",
                  );
                  return;
                }
                if (confirm("¿Eliminar esta dimensión vacía?")) {
                  apply((d) => ({
                    ...d,
                    map: {
                      ...d.map,
                      categories: d.map.categories.filter(
                        (c) => c.id !== category.id,
                      ),
                    },
                  }));
                  setCategoryId("");
                }
              }}
            />
          ) : composer ? (
            <ConnectionForm
              key={revision}
              map={map}
              onDirty={() => setDraft(true)}
              onSave={(e) => {
                if (
                  !apply((d) => ({
                    ...d,
                    map: { ...d.map, edges: [...d.map.edges, e] },
                  }))
                )
                  return false;
                setDraft(false);
                setComposer(false);
                setSelection({ kind: "relation", id: e.id });
                return true;
              }}
            />
          ) : (
            <div>
              <h2>Un mapa para conversar.</h2>
              <Field className={common.field}>
                Título del mapa
                <input
                  maxLength={160}
                  value={map.title}
                  onChange={(e) => {
                    apply((d) => ({
                      ...d,
                      map: { ...d.map, title: e.target.value },
                    }));
                  }}
                />
              </Field>
              <Field className={common.field}>
                Reflexión general
                <textarea
                  rows={5}
                  maxLength={4000}
                  value={map.reflection}
                  onChange={(e) => {
                    apply((d) => ({
                      ...d,
                      map: { ...d.map, reflection: e.target.value },
                    }));
                  }}
                />
              </Field>
              <h3>Preguntas abiertas</h3>
              <ul className={styles.questions}>
                {criticalQuestions.map((q) => (
                  <li key={q}>{q}</li>
                ))}
              </ul>
              <p className={common.help}>
                No hay interpretaciones ni recomendaciones automáticas. Puedes
                omitir cualquier dimensión.
              </p>
            </div>
          )}
        </aside>
      </div>
      {exporting && (
        <CartographyExports
          document={document}
          onSaved={(d) => setSaved(JSON.stringify(d))}
          onError={setError}
        />
      )}
      {versions && (
        <Versions
          document={document}
          onCapture={(name) => {
            if (discard()) apply((d) => captureVersion(d, name));
          }}
          onRestore={(id) => {
            if (
              !discard() ||
              !confirm("¿Restaurar este momento? Podrás deshacer el cambio.")
            )
              return;
            apply((d) => ({
              ...d,
              map: structuredClone(d.snapshots.find((s) => s.id === id)!.map),
            }));
            setSelection(null);
            setCategoryId("");
            setFilter("all");
            fit();
          }}
          onDelete={(id) => {
            if (confirm("¿Quitar esta versión temporal?"))
              apply((d) => ({
                ...d,
                snapshots: d.snapshots.filter((s) => s.id !== id),
              }));
          }}
        />
      )}
      <section className={styles.legend} aria-label="Leyenda de cartografía">
        <h2>Leyenda disponible durante la exploración</h2>
        <p>
          Apoyo: línea con flecha. Tensión: zigzag. Ambivalencia: línea doble y
          zigzag. Reciprocidad: flechas en ambos sentidos. Dependencia: línea
          discontinua con flecha. Son convenciones del prototipo; expresa su
          significado con una etiqueta o descripción.
        </p>
        <p>
          Las figuras y colores se acompañan del nombre de la dimensión. No
          significan salud, riesgo, cercanía psicológica ni valor de una
          persona.
        </p>
      </section>
      <p className={common.privacyFootnote}>
        No se transmite ni guarda automáticamente el contenido. Solo el JSON
        descargado conserva el trabajo y sus versiones. Los archivos pueden ser
        sensibles. No existe recopilación para investigación ni uso para IA.{" "}
        <Link href="/proyectos/cartografia-de-microrealidades/documentacion">
          Marco teórico, fuentes y limitaciones
        </Link>
        .
      </p>
    </section>
  );
}
