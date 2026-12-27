"use client";
import {
  forwardRef,
  useImperativeHandle,
  useRef,
  useState,
  useEffect,
} from "react";
import {
  personName,
  relationName,
  type Genogram,
  type Person,
  type Selection,
  type Point,
  type View,
} from "@/lib/genogram/model";
import {
  diagramBounds,
  fitView,
  zoomView,
  toWorld,
  personBox,
  relationRoute,
  pointsPath,
} from "@/lib/genogram/geometry";
import {
  personDrawing,
  relationDrawing,
  adoptionDrawing,
  generationDrawing,
  type Primitive,
} from "@/lib/genogram/drawing";
import { Drawing } from "./drawing";
import styles from "./genogram.module.css";
export type CanvasApi = {
  fit: () => void;
  zoom: (factor: number) => void;
  center: () => Point;
};
export type CanvasPresentation = {
  label: string;
  helpId: string;
  emptyText: string;
  showGenerations: boolean;
  person: (person: Person) => Primitive[];
  relation: (
    relation: Genogram["relations"][number],
    graph: Genogram,
  ) => Primitive[];
  personLabel: (person: Person) => string;
  relationLabel: (
    relation: Genogram["relations"][number],
    graph: Genogram,
  ) => string;
};
type Props = {
  graph: Genogram;
  advanced: boolean;
  selection: Selection;
  pan: boolean;
  onSelect: (s: Selection) => boolean;
  onInspect: (s: Selection) => void;
  onMove: (id: string, p: Point) => void;
  onAdd: (symbol: Person["symbol"], p: Point) => void;
  onDelete: (s: NonNullable<Selection>) => void;
  presentation?: CanvasPresentation;
};
export const GenogramCanvas = forwardRef<CanvasApi, Props>(
  function GenogramCanvas(
    {
      graph,
      advanced,
      selection,
      pan,
      onSelect,
      onInspect,
      onMove,
      onAdd,
      onDelete,
      presentation,
    },
    ref,
  ) {
    const svg = useRef<SVGSVGElement>(null),
      container = useRef<HTMLDivElement>(null),
      [size, setSize] = useState({ width: 900, height: 620 }),
      [view, setView] = useState<View>({ x: 90, y: 80, scale: 1 }),
      viewRef = useRef(view),
      [preview, setPreview] = useState<{ id: string; p: Point } | null>(null),
      pointers = useRef(new Map<number, Point>()),
      drag = useRef<{
        id: string;
        origin: Point;
        person: Person;
        latest: Point;
        moved: boolean;
      } | null>(null),
      panning = useRef<{ point: Point; view: View } | null>(null),
      pinch = useRef<{ distance: number; mid: Point; view: View } | null>(null),
      tap = useRef<Selection>(null),
      lastSize = useRef({ width: 900, height: 620 }),
      initialScene = useRef({ graph, advanced }),
      firstResize = useRef(true);
    const updateView = (v: View) => {
      viewRef.current = v;
      setView(v);
    };
    useEffect(() => {
      const el = container.current;
      if (!el) return;
      const observer = new ResizeObserver((entries) => {
        const { width, height } = entries[0].contentRect;
        if (!width || !height) return;
        setSize({ width, height });
        const old = lastSize.current;
        updateView(
          firstResize.current
            ? fitView(
                diagramBounds(
                  initialScene.current.graph,
                  initialScene.current.advanced,
                ),
                width,
                height,
              )
            : {
                ...viewRef.current,
                x: viewRef.current.x + (width - old.width) / 2,
                y: viewRef.current.y + (height - old.height) / 2,
              },
        );
        firstResize.current = false;
        lastSize.current = { width, height };
      });
      observer.observe(el);
      return () => observer.disconnect();
    }, []);
    const fit = () =>
      updateView(
        fitView(diagramBounds(graph, advanced), size.width, size.height),
      );
    useImperativeHandle(ref, () => ({
      fit,
      zoom: (factor) =>
        updateView(
          zoomView(
            viewRef.current,
            { x: size.width / 2, y: size.height / 2 },
            factor,
          ),
        ),
      center: () =>
        toWorld(viewRef.current, { x: size.width / 2, y: size.height / 2 }),
    }));
    useEffect(() => {
      const el = svg.current;
      if (!el) return;
      const wheel = (e: WheelEvent) => {
        e.preventDefault();
        const box = el.getBoundingClientRect();
        if (e.shiftKey)
          updateView({
            ...viewRef.current,
            x: viewRef.current.x - e.deltaY,
            y: viewRef.current.y - e.deltaX,
          });
        else
          updateView(
            zoomView(
              viewRef.current,
              { x: e.clientX - box.left, y: e.clientY - box.top },
              Math.exp(-Math.max(-100, Math.min(100, e.deltaY)) * 0.007),
            ),
          );
      };
      el.addEventListener("wheel", wheel, { passive: false });
      return () => el.removeEventListener("wheel", wheel);
    }, []);
    const location = (e: { clientX: number; clientY: number }) => {
      const b = svg.current!.getBoundingClientRect();
      return { x: e.clientX - b.left, y: e.clientY - b.top };
    };
    const display = preview
      ? {
          ...graph,
          people: graph.people.map((p) =>
            p.id === preview.id ? { ...p, ...preview.p } : p,
          ),
        }
      : graph;
    function finishDrag() {
      const d = drag.current;
      if (d?.moved) onMove(d.id, d.latest);
      drag.current = null;
      setPreview(null);
    }
    function down(e: React.PointerEvent<SVGSVGElement>) {
      if (e.button !== 0) return;
      const p = location(e);
      pointers.current.set(e.pointerId, p);
      svg.current?.setPointerCapture(e.pointerId);
      if (pointers.current.size >= 2) {
        finishDrag();
        tap.current = null;
        panning.current = null;
        const [a, b] = [...pointers.current.values()];
        pinch.current = {
          distance: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)),
          mid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 },
          view: viewRef.current,
        };
        return;
      }
      const target = e.target as Element,
        person = target.closest("[data-person]")?.getAttribute("data-person"),
        relation = target
          .closest("[data-relation]")
          ?.getAttribute("data-relation");
      tap.current = person
        ? { kind: "person", id: person }
        : relation
          ? { kind: "relation", id: relation }
          : null;
      if (!pan && person) {
        const record = graph.people.find((v) => v.id === person)!;
        if (!onSelect({ kind: "person", id: person })) {
          pointers.current.delete(e.pointerId);
          tap.current = null;
          return;
        }
        drag.current = {
          id: person,
          origin: toWorld(viewRef.current, p),
          person: record,
          latest: { x: record.x, y: record.y },
          moved: false,
        };
        (target.closest("[data-person]") as SVGElement | null)?.focus();
      } else {
        if (!pan && !onSelect(tap.current)) {
          pointers.current.delete(e.pointerId);
          tap.current = null;
          return;
        }
        panning.current = { point: p, view: viewRef.current };
      }
    }
    function move(e: React.PointerEvent<SVGSVGElement>) {
      if (!pointers.current.has(e.pointerId)) return;
      const p = location(e);
      pointers.current.set(e.pointerId, p);
      if (pointers.current.size >= 2 && pinch.current) {
        const [a, b] = [...pointers.current.values()],
          mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 },
          start = pinch.current,
          next = zoomView(
            start.view,
            start.mid,
            Math.hypot(a.x - b.x, a.y - b.y) / start.distance,
          );
        updateView({
          ...next,
          x: next.x + mid.x - start.mid.x,
          y: next.y + mid.y - start.mid.y,
        });
        return;
      }
      if (drag.current) {
        const d = drag.current,
          world = toWorld(viewRef.current, p),
          x = Math.max(
            -20000,
            Math.min(20000, Math.round(d.person.x + world.x - d.origin.x)),
          ),
          y = Math.max(
            -20000,
            Math.min(20000, Math.round(d.person.y + world.y - d.origin.y)),
          );
        if (Math.abs(x - d.person.x) + Math.abs(y - d.person.y) > 3)
          d.moved = true;
        d.latest = { x, y };
        setPreview({ id: d.id, p: d.latest });
      } else if (panning.current) {
        const start = panning.current;
        updateView({
          ...start.view,
          x: start.view.x + p.x - start.point.x,
          y: start.view.y + p.y - start.point.y,
        });
        if (Math.hypot(p.x - start.point.x, p.y - start.point.y) > 5)
          tap.current = null;
      }
    }
    function up(e: React.PointerEvent<SVGSVGElement>) {
      const wasDragging = drag.current?.moved;
      finishDrag();
      pointers.current.delete(e.pointerId);
      if (pointers.current.size === 0) {
        if (tap.current && !wasDragging && !pinch.current && !pan)
          onInspect(tap.current);
        tap.current = null;
        panning.current = null;
        pinch.current = null;
      } else {
        pinch.current = null;
        const point = [...pointers.current.values()][0];
        panning.current = { point, view: viewRef.current };
      }
      try {
        svg.current?.releasePointerCapture(e.pointerId);
      } catch {}
    }
    return (
      <div className={styles.canvasWrap} ref={container}>
        <svg
          ref={svg}
          className={`${styles.canvas} ${pan ? styles.pan : ""}`}
          viewBox={`0 0 ${size.width} ${size.height}`}
          role="group"
          tabIndex={0}
          aria-label={presentation?.label ?? "Lienzo del genograma"}
          aria-describedby={presentation?.helpId ?? "genogram-canvas-help"}
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={(e) => {
            pointers.current.delete(e.pointerId);
            drag.current = null;
            panning.current = null;
            pinch.current = null;
            setPreview(null);
          }}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            const symbol = e.dataTransfer.getData(
              "application/x-microrealidades-genogram-symbol",
            );
            if (["circle", "square", "diamond"].includes(symbol)) {
              const p = toWorld(viewRef.current, location(e));
              onAdd(symbol as Person["symbol"], { x: p.x - 105, y: p.y - 36 });
            }
          }}
          onKeyDown={(e) => {
            if (e.target !== svg.current) return;
            if (
              ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(
                e.key,
              )
            ) {
              e.preventDefault();
              updateView({
                ...viewRef.current,
                x:
                  viewRef.current.x +
                  (e.key === "ArrowLeft"
                    ? 40
                    : e.key === "ArrowRight"
                      ? -40
                      : 0),
                y:
                  viewRef.current.y +
                  (e.key === "ArrowUp" ? 40 : e.key === "ArrowDown" ? -40 : 0),
              });
            }
            if (e.key === "+" || e.key === "=" || e.key === "-") {
              e.preventDefault();
              updateView(
                zoomView(
                  viewRef.current,
                  { x: size.width / 2, y: size.height / 2 },
                  e.key === "-" ? 0.8 : 1.25,
                ),
              );
            }
            if (e.key === "Home") {
              e.preventDefault();
              fit();
            }
          }}
        >
          <rect width="100%" height="100%" fill="#F1EFE8" />
          <g transform={`translate(${view.x} ${view.y}) scale(${view.scale})`}>
            <g aria-hidden="true">
              <Drawing
                items={
                  presentation && !presentation.showGenerations
                    ? []
                    : generationDrawing(display)
                }
              />
            </g>
            {display.relations
              .filter((r) => advanced || r.kind !== "emotional")
              .map((r) => (
                <g
                  key={r.id}
                  data-relation={r.id}
                  role="button"
                  tabIndex={0}
                  aria-label={
                    presentation?.relationLabel(r, display) ??
                    relationName(r, display)
                  }
                  aria-pressed={
                    selection?.kind === "relation" && selection.id === r.id
                  }
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      if (onSelect({ kind: "relation", id: r.id }))
                        onInspect({ kind: "relation", id: r.id });
                    }
                    if (e.key === "Delete" || e.key === "Backspace") {
                      e.preventDefault();
                      onDelete({ kind: "relation", id: r.id });
                    }
                  }}
                >
                  <path
                    d={pointsPath(relationRoute(r, display).points)}
                    fill="none"
                    stroke={
                      selection?.kind === "relation" && selection.id === r.id
                        ? "#F4B82799"
                        : "transparent"
                    }
                    strokeWidth={18}
                  />
                  <Drawing
                    items={
                      presentation?.relation(r, display) ??
                      relationDrawing(r, display)
                    }
                  />
                </g>
              ))}
            {display.people.map((p) => {
              const b = personBox(p),
                selected =
                  selection?.kind === "person" && selection.id === p.id;
              return (
                <g
                  key={p.id}
                  data-person={p.id}
                  role="button"
                  tabIndex={0}
                  aria-label={
                    presentation?.personLabel(p) ??
                    personName(p) +
                      (p.reference ? ", persona de referencia" : "")
                  }
                  aria-pressed={selected}
                  onKeyDown={(e) => {
                    if (
                      [
                        "ArrowLeft",
                        "ArrowRight",
                        "ArrowUp",
                        "ArrowDown",
                      ].includes(e.key)
                    ) {
                      e.preventDefault();
                      e.stopPropagation();
                      const step = e.shiftKey ? 50 : 10;
                      onMove(p.id, {
                        x: Math.max(
                          -20000,
                          Math.min(
                            20000,
                            p.x +
                              (e.key === "ArrowRight"
                                ? step
                                : e.key === "ArrowLeft"
                                  ? -step
                                  : 0),
                          ),
                        ),
                        y: Math.max(
                          -20000,
                          Math.min(
                            20000,
                            p.y +
                              (e.key === "ArrowDown"
                                ? step
                                : e.key === "ArrowUp"
                                  ? -step
                                  : 0),
                          ),
                        ),
                      });
                    }
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      if (onSelect({ kind: "person", id: p.id }))
                        onInspect({ kind: "person", id: p.id });
                    }
                    if (e.key === "Delete" || e.key === "Backspace") {
                      e.preventDefault();
                      onDelete({ kind: "person", id: p.id });
                    }
                  }}
                >
                  <rect
                    x={b.x - 7}
                    y={b.y - 7}
                    width={b.width + 14}
                    height={b.height + 14}
                    rx={8}
                    fill={selected ? "#25749c0c" : "transparent"}
                    stroke={selected ? "#25749C" : "transparent"}
                    strokeWidth={2}
                    strokeDasharray={selected ? "6 4" : undefined}
                  />
                  <Drawing
                    items={presentation?.person(p) ?? personDrawing(p)}
                  />
                </g>
              );
            })}
            <g aria-hidden="true">
              <Drawing items={adoptionDrawing(display)} />
            </g>
          </g>
          {graph.people.length === 0 && (
            <text
              x={size.width / 2}
              y={size.height / 2}
              textAnchor="middle"
              fill="#514c53"
              fontFamily="Arial, sans-serif"
              fontSize={16}
            >
              {presentation?.emptyText ??
                "Añade una persona o arrastra un símbolo aquí."}
            </text>
          )}
        </svg>
        <span className={styles.zoomReadout} aria-live="off">
          {Math.round(view.scale * 100)} %
        </span>
      </div>
    );
  },
);
