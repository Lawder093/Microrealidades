"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { ResearchField as Field } from "@/components/research/field";
import {
  LIMITS,
  newGenogram,
  newPerson,
  parseGenogram,
  personName,
  relationName,
  symbolLabels,
  type Genogram,
  type Person,
  type Point,
  type Selection,
  type Relation,
} from "@/lib/genogram/model";
import {
  addPerson,
  addRelative,
  addRelation,
  arrangeGenerations,
  checkGraph,
  deletePerson,
  deleteRelation,
  editPerson,
  editRelation,
  freePosition,
} from "@/lib/genogram/operations";
import {
  commitHistory,
  redoHistory,
  undoHistory,
  type History,
} from "@/lib/genogram/history";
import { exampleGenogram } from "@/lib/genogram/example";
import { symbolDrawing } from "@/lib/genogram/drawing";
import { Drawing } from "./drawing";
import { GenogramCanvas, type CanvasApi } from "./canvas";
import { PersonPanel } from "./person-panel";
import { RelationPanel } from "./relation-panel";
import { ExportPanel } from "./export-panel";
import { GenogramLegend } from "./legend";
import { useLeaveGuard, leaveMessage } from "./use-leave-guard";
import styles from "./genogram.module.css";

type MobileTab = "people" | "canvas" | "properties";
export function GenogramEditor({
  initial,
  initialSaved,
}: {
  initial: Genogram;
  initialSaved: boolean;
}) {
  const [history, setHistory] = useState<History>({
      past: [],
      present: initial,
      future: [],
    }),
    historyRef = useRef(history);
  const [saved, setSaved] = useState(
      initialSaved ? JSON.stringify(initial) : "",
    ),
    [selection, setSelection] = useState<Selection>(null);
  const [advanced, setAdvanced] = useState(false),
    [pan, setPan] = useState(false),
    [tab, setTab] = useState<MobileTab>("canvas");
  const [composing, setComposing] = useState(false),
    [draftDirty, setDraftDirty] = useState(false),
    [draftRevision, setDraftRevision] = useState(0),
    [error, setError] = useState(""),
    [status, setStatus] = useState(""),
    [exporting, setExporting] = useState(false);
  const canvas = useRef<CanvasApi>(null),
    properties = useRef<HTMLElement>(null),
    importer = useRef<HTMLInputElement>(null),
    root = useRef<HTMLElement>(null);
  const graph = history.present,
    fingerprint = useMemo(() => JSON.stringify(graph), [graph]),
    dirty = fingerprint !== saved || draftDirty;
  const person =
    selection?.kind === "person"
      ? graph.people.find((p) => p.id === selection.id)
      : undefined;
  const relation =
    selection?.kind === "relation"
      ? graph.relations.find((r) => r.id === selection.id)
      : undefined;
  useLeaveGuard(dirty);

  function updateHistory(next: History) {
    historyRef.current = next;
    setHistory(next);
  }
  function apply(operation: (g: Genogram) => Genogram): boolean {
    try {
      const next = checkGraph(operation(historyRef.current.present));
      updateHistory(commitHistory(historyRef.current, next));
      setError("");
      return true;
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "No se pudo aplicar el cambio.",
      );
      return false;
    }
  }
  function discardDraft(): boolean {
    if (
      draftDirty &&
      !window.confirm(
        "Este vínculo tiene cambios sin aplicar. ¿Quieres descartarlos?",
      )
    )
      return false;
    if (draftDirty) setDraftRevision((v) => v + 1);
    setDraftDirty(false);
    return true;
  }
  function choose(next: Selection): boolean {
    if (
      !composing &&
      selection?.kind === next?.kind &&
      selection?.id === next?.id
    )
      return true;
    if (!discardDraft()) return false;
    setComposing(false);
    setSelection(next);
    setError("");
    return true;
  }
  function inspect(next: Selection) {
    if (window.matchMedia("(max-width: 1100px)").matches) setTab("properties");
    requestAnimationFrame(() =>
      properties.current
        ?.querySelector<HTMLElement>("input, select, textarea")
        ?.focus(),
    );
    setSelection(next);
  }
  function fitSoon() {
    requestAnimationFrame(() => canvas.current?.fit());
  }
  useEffect(() => {
    canvas.current?.fit();
  }, []);

  function add(symbol: Person["symbol"], position?: Point) {
    if (!discardDraft()) return;
    const center = canvas.current?.center() ?? { x: 105, y: 36 },
      point = freePosition(
        graph,
        position ?? { x: center.x - 105, y: center.y - 36 },
      );
    const p = newPerson(point.x, point.y, symbol);
    if (apply((g) => addPerson(g, p))) {
      setComposing(false);
      setSelection({ kind: "person", id: p.id });
      setStatus("Persona añadida. Puedes editar sus datos opcionales.");
      if (!position) fitSoon();
      inspect({ kind: "person", id: p.id });
    }
  }
  function relative(kind: "partner" | "parent" | "child" | "sibling") {
    if (!person || !discardDraft()) return;
    let created: Person | undefined;
    if (
      apply((g) => {
        const result = addRelative(g, person.id, kind);
        created = result.person;
        return result.graph;
      }) &&
      created
    ) {
      setSelection({ kind: "person", id: created.id });
      fitSoon();
    }
  }
  function remove(target: NonNullable<Selection>) {
    if (!discardDraft()) return;
    if (
      !window.confirm(
        target.kind === "person"
          ? "¿Eliminar esta persona y sus vínculos? Los demás datos se conservarán. Puedes deshacer este cambio."
          : "¿Eliminar este vínculo? Puedes deshacer este cambio.",
      )
    )
      return;
    if (
      apply((g) =>
        target.kind === "person"
          ? deletePerson(g, target.id)
          : deleteRelation(g, target.id),
      )
    ) {
      setSelection(null);
      setComposing(false);
      setStatus("Elemento eliminado. Deshacer permite recuperarlo.");
    }
  }
  function travel(direction: "undo" | "redo") {
    if (!discardDraft()) return;
    updateHistory(
      (direction === "undo" ? undoHistory : redoHistory)(historyRef.current),
    );
    setSelection(null);
    setComposing(false);
    setError("");
  }
  function replace(next: Genogram, isSaved: boolean) {
    if (
      dirty &&
      !window.confirm(
        leaveMessage.replace("Si sales", "Si reemplazas el documento"),
      )
    )
      return;
    updateHistory({ past: [], present: next, future: [] });
    setSelection(null);
    setComposing(false);
    setDraftDirty(false);
    setSaved(isSaved ? JSON.stringify(next) : "");
    setError("");
    setTab("canvas");
    fitSoon();
  }
  async function importFile(file: File | undefined) {
    if (!file) return;
    try {
      if (file.size > LIMITS.fileBytes) throw Error("El JSON supera 2 MB.");
      const next = parseGenogram(await file.text());
      replace(next, true);
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "No se pudo importar el archivo.",
      );
    } finally {
      if (importer.current) importer.current.value = "";
    }
  }
  function connect() {
    if (!discardDraft()) return;
    if (graph.people.length < 2) {
      setStatus("Añade al menos dos personas para conectarlas.");
      setTab("people");
      return;
    }
    setSelection(null);
    setComposing(true);
    setTab("properties");
    setError("");
  }
  function saveRelation(next: Relation) {
    const existing = graph.relations.some((r) => r.id === next.id);
    if (
      !apply((g) => (existing ? editRelation(g, next) : addRelation(g, next)))
    )
      return false;
    setDraftDirty(false);
    setSelection({ kind: "relation", id: next.id });
    setComposing(false);
    setStatus("Vínculo aplicado al genograma.");
    return true;
  }
  const visibleRelations = graph.relations.filter(
    (r) => advanced || r.kind !== "emotional",
  );
  return (
    <section
      className={styles.editor}
      ref={root}
      aria-label="Editor de Genograma"
      onKeyDown={(e) => {
        if (
          !(e.ctrlKey || e.metaKey) ||
          e.altKey ||
          (e.target as Element).closest(
            "input, textarea, select, [contenteditable=true]",
          )
        )
          return;
        if (e.key.toLowerCase() === "z" || e.key.toLowerCase() === "y") {
          e.preventDefault();
          travel(e.shiftKey || e.key.toLowerCase() === "y" ? "redo" : "undo");
        }
      }}
    >
      <div className={styles.editorHeading}>
        <div>
          <p className={styles.eyebrow}>
            Proyecto 06 · acceso público y gratuito
          </p>
          <h1>Genograma</h1>
        </div>
        <p className={styles.privacyBadge}>
          Solo en tu navegador
          <span>
            {dirty ? "Cambios sin guardar en JSON" : "Sin cambios pendientes"}
          </span>
        </p>
      </div>
      <div className={styles.toolbar} aria-label="Controles del genograma">
        <div className={styles.toolbarGroup}>
          <button onClick={() => replace(newGenogram(), true)}>Nuevo</button>
          <button onClick={() => importer.current?.click()}>
            Importar JSON
          </button>
          <button
            onClick={() =>
              replace({ ...exampleGenogram(), id: crypto.randomUUID() }, false)
            }
          >
            Ejemplo ficticio
          </button>
        </div>
        <div className={styles.toolbarGroup}>
          <button
            disabled={!history.past.length}
            onClick={() => travel("undo")}
            title="Ctrl o Cmd + Z"
          >
            Deshacer
          </button>
          <button
            disabled={!history.future.length}
            onClick={() => travel("redo")}
            title="Ctrl o Cmd + Shift + Z"
          >
            Rehacer
          </button>
        </div>
        <div className={styles.toolbarGroup}>
          <button aria-pressed={!pan} onClick={() => setPan(false)}>
            Seleccionar
          </button>
          <button aria-pressed={pan} onClick={() => setPan(true)}>
            Desplazar
          </button>
          <button
            aria-label="Alejar lienzo"
            onClick={() => canvas.current?.zoom(0.8)}
          >
            −
          </button>
          <button
            aria-label="Acercar lienzo"
            onClick={() => canvas.current?.zoom(1.25)}
          >
            +
          </button>
          <button
            onClick={() => {
              setTab("canvas");
              fitSoon();
            }}
          >
            Ajustar vista
          </button>
          <button
            onClick={() => {
              if (!discardDraft()) return;
              if (apply(arrangeGenerations)) fitSoon();
            }}
          >
            Organizar generaciones
          </button>
        </div>
        <div className={styles.toolbarGroup}>
          <button
            aria-pressed={advanced}
            onClick={() => {
              if (!discardDraft()) return;
              setAdvanced(!advanced);
              setComposing(false);
              if (relation?.kind === "emotional") setSelection(null);
            }}
          >
            {advanced ? "Modo avanzado" : "Modo básico"}
          </button>
          <a href="#genogram-legend">Leyenda</a>
          <button
            className={styles.primary}
            aria-expanded={exporting}
            aria-controls="genogram-export"
            onClick={() => setExporting(!exporting)}
          >
            Guardar / exportar
          </button>
        </div>
      </div>
      <input
        ref={importer}
        type="file"
        accept=".json,application/json"
        hidden
        aria-label="Importar archivo de genograma"
        onChange={(e) => {
          void importFile(e.target.files?.[0]);
        }}
      />
      <p className={styles.modeNote}>
        {advanced
          ? "Modo avanzado: vínculos afectivos, acontecimientos y contexto disponibles."
          : "Modo básico: personas y estructura familiar. Puedes activar el modo avanzado sin perder información."}{" "}
        No es una evaluación ni un diagnóstico.
      </p>
      <div className={styles.messages}>
        <p role="status">{status}</p>
        {error && (
          <p role="alert" className={styles.error}>
            {error}
          </p>
        )}
      </div>
      <div
        className={styles.mobileTabs}
        role="tablist"
        aria-label="Paneles del editor"
      >
        {(
          [
            ["people", "Personas y vínculos"],
            ["canvas", "Lienzo"],
            ["properties", "Propiedades"],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            id={"genogram-tab-" + id}
            role="tab"
            aria-selected={tab === id}
            aria-controls={"genogram-" + id}
            tabIndex={tab === id ? 0 : -1}
            onClick={() => setTab(id)}
            onKeyDown={(e) => {
              if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key))
                return;
              e.preventDefault();
              const tabs: MobileTab[] = ["people", "canvas", "properties"],
                index = tabs.indexOf(tab),
                next =
                  e.key === "Home"
                    ? 0
                    : e.key === "End"
                      ? 2
                      : (index + (e.key === "ArrowRight" ? 1 : 2)) % 3;
              setTab(tabs[next]);
              document.getElementById("genogram-tab-" + tabs[next])?.focus();
            }}
          >
            {label}
          </button>
        ))}
      </div>
      <div className={styles.workspace} data-active-panel={tab}>
        <aside
          id="genogram-people"
          className={styles.leftPanel}
          aria-label="Personas, símbolos y relaciones"
        >
          <p className={styles.panelLabel}>01 / Construir</p>
          <h2>Personas y vínculos</h2>
          <p className={styles.help}>
            Pulsa un símbolo o arrástralo al lienzo. No se requiere ningún dato
            personal.
          </p>
          <div className={styles.palette}>
            {(Object.keys(symbolLabels) as Person["symbol"][]).map((symbol) => (
              <button
                key={symbol}
                draggable
                onDragStart={(e) => {
                  e.dataTransfer.setData(
                    "application/x-microrealidades-genogram-symbol",
                    symbol,
                  );
                  e.dataTransfer.effectAllowed = "copy";
                }}
                onClick={() => add(symbol)}
                aria-label={"Añadir persona: " + symbolLabels[symbol]}
              >
                <svg viewBox="0 0 64 64" aria-hidden="true">
                  <Drawing items={symbolDrawing(32, 32, symbol)} />
                </svg>
                <span>
                  {symbol === "diamond" ? "Rombo" : symbolLabels[symbol]}
                </span>
              </button>
            ))}
          </div>
          <button className={styles.secondary} onClick={connect}>
            Conectar personas
          </button>
          <h3>
            Personas <span className={styles.count}>{graph.people.length}</span>
          </h3>
          <ul className={styles.elementList}>
            {graph.people.map((p, i) => (
              <li key={p.id}>
                <button
                  aria-pressed={
                    selection?.kind === "person" && selection.id === p.id
                  }
                  onClick={() => {
                    const next = { kind: "person" as const, id: p.id };
                    if (choose(next)) inspect(next);
                  }}
                >
                  <span className={styles.listIndex}>
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  {personName(p)}
                  {p.reference && (
                    <span className={styles.referenceMark}>Referencia</span>
                  )}
                </button>
              </li>
            ))}
          </ul>
          <h3>
            Vínculos{" "}
            <span className={styles.count}>{visibleRelations.length}</span>
          </h3>
          <ul className={styles.elementList}>
            {visibleRelations.map((r) => (
              <li key={r.id}>
                <button
                  aria-pressed={
                    selection?.kind === "relation" && selection.id === r.id
                  }
                  onClick={() => {
                    const next = { kind: "relation" as const, id: r.id };
                    if (choose(next)) inspect(next);
                  }}
                >
                  {relationName(r, graph)}
                </button>
              </li>
            ))}
          </ul>
          {!graph.people.length && (
            <p className={styles.help}>
              Empieza por una persona. Puedes añadir su pareja, descendientes o
              figuras de crianza desde Propiedades.
            </p>
          )}
        </aside>
        <div
          id="genogram-canvas"
          className={styles.canvasPanel}
          aria-label="Zona del lienzo"
        >
          <GenogramCanvas
            ref={canvas}
            graph={graph}
            advanced={advanced}
            pan={pan}
            selection={selection}
            onSelect={choose}
            onInspect={inspect}
            onAdd={add}
            onMove={(id, point) => {
              apply((g) => editPerson(g, id, point));
            }}
            onDelete={remove}
          />
          <p id="genogram-canvas-help" className={styles.canvasHelp}>
            Arrastra para mover. Pellizca con dos dedos o usa + / − para
            ampliar. Teclado: Tab para elegir, Enter para editar, flechas para
            mover (Mayús: pasos mayores), Supr para eliminar. En el fondo:
            flechas desplazan; Inicio ajusta.
          </p>
        </div>
        <aside
          id="genogram-properties"
          ref={properties}
          className={styles.rightPanel}
          aria-label="Propiedades del elemento seleccionado"
        >
          <p className={styles.panelLabel}>02 / Detallar</p>
          <button
            className={styles.backToCanvas}
            onClick={() => setTab("canvas")}
          >
            Volver al lienzo
          </button>
          {person ? (
            <PersonPanel
              person={person}
              advanced={advanced}
              onEdit={(patch) => {
                apply((g) => editPerson(g, person.id, patch));
              }}
              onRelative={relative}
              onDelete={() => remove({ kind: "person", id: person.id })}
            />
          ) : (composing || relation) && graph.people.length >= 2 ? (
            <RelationPanel
              key={
                (relation?.id ?? "new") + ":" + draftRevision + ":" + advanced
              }
              graph={graph}
              relation={relation}
              advanced={advanced}
              onSave={saveRelation}
              onDirty={setDraftDirty}
              onDelete={
                relation
                  ? () => remove({ kind: "relation", id: relation.id })
                  : undefined
              }
            />
          ) : (
            <div>
              <h2>Tu historia, a tu ritmo.</h2>
              <p>
                Selecciona una persona o un vínculo para editarlo. Todos los
                campos son opcionales.
              </p>
              <Field className={styles.field}>
                Título del genograma
                <input
                  maxLength={160}
                  value={graph.title}
                  onChange={(e) => {
                    apply((g) => ({ ...g, title: e.target.value }));
                  }}
                />
              </Field>
              {advanced && (
                <Field className={styles.field}>
                  Contexto social y redes (opcional)
                  <textarea
                    maxLength={4000}
                    rows={5}
                    value={graph.context}
                    onChange={(e) => {
                      apply((g) => ({ ...g, context: e.target.value }));
                    }}
                  />
                </Field>
              )}
              <p className={styles.help}>
                No se guardan datos automáticamente. Descarga un JSON para
                conservar el trabajo y retomarlo mediante Importar JSON.
              </p>
            </div>
          )}
        </aside>
      </div>
      <div id="genogram-export">
        {exporting && (
          <ExportPanel
            graph={graph}
            onSaved={(g) => setSaved(JSON.stringify(g))}
            onError={setError}
          />
        )}
      </div>
      <GenogramLegend />
      <p className={styles.privacyFootnote}>
        Tu genograma permanece en la memoria de este navegador. No se envía a
        Microrealidades, Supabase, sistemas de analítica ni servicios de IA.
        Cerrar o recargar descarta el trabajo no exportado. Los archivos
        descargados pueden contener información sensible: consérvalos y
        compártelos con cuidado.
      </p>
    </section>
  );
}
