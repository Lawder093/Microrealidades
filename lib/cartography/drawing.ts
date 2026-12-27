import type { Genogram, Person, Relation } from "@/lib/genogram/model";
import {
  personDrawing,
  patternedLine,
  PAPER,
  INK,
  BLUE,
  PINK,
  type Primitive,
  type Scene,
} from "@/lib/genogram/drawing";
import {
  personCenter,
  relationRoute,
  diagramBounds,
  wrapText,
} from "@/lib/genogram/geometry";
import { colors, edgeLabels, type MapData } from "./model";
const styleMap = {
  support: "support",
  tension: "conflict",
  ambivalence: "ambivalent",
  reciprocity: "support",
  dependency: "care",
} as const;
export function canvasGraph(map: MapData, filter = "all"): Genogram {
  const nodes = map.nodes.filter(
      (n) => filter === "all" || n.categoryId === filter,
    ),
    ids = new Set(nodes.map((n) => n.id));
  return {
    format: "microrealidades-genogram",
    schemaVersion: 1,
    id: "10000000-0000-4000-8000-999999999999",
    title: map.title,
    context: "",
    people: nodes.map((n) => {
      const category = map.categories.find((c) => c.id === n.categoryId)!;
      return {
        id: n.id,
        label: n.label,
        symbol: category.symbol,
        gender: category.name,
        age: null,
        birthDate: "",
        deceased: false,
        deathDate: "",
        reference: false,
        generation: 0,
        x: n.x,
        y: n.y,
        notes: "",
        events: [],
      };
    }),
    relations: map.edges
      .filter((e) => ids.has(e.from) && ids.has(e.to))
      .map((e) => ({
        id: e.id,
        kind: "emotional",
        from: e.from,
        to: e.to,
        style: styleMap[e.kind],
        label: e.label || edgeLabels[e.kind],
      })),
  };
}
const label = (
  x: number,
  y: number,
  value: string,
  size = 14,
  extra: Record<string, string | number> = {},
): Primitive => ({
  tag: "text",
  attrs: {
    x,
    y,
    fontFamily: "Arial, sans-serif",
    fontSize: size,
    fill: INK,
    ...extra,
  },
  text: value,
});
export function nodeDrawing(p: Person, map: MapData): Primitive[] {
  const node = map.nodes.find((n) => n.id === p.id)!,
    category = map.categories.find((c) => c.id === node.categoryId)!,
    center = personCenter(p);
  return [
    ...personDrawing(p).map((v) =>
      ["circle", "rect", "polygon"].includes(v.tag)
        ? { ...v, attrs: { ...v.attrs, fill: colors[category.color] } }
        : v,
    ),
    ...(category.glyph
      ? [
          label(center.x, center.y + 4, category.glyph, 11, {
            textAnchor: "middle",
            fill: category.color === "ink" ? PAPER : INK,
          }),
        ]
      : []),
  ];
}
export function edgeDrawing(
  r: Relation,
  g: Genogram,
  map: MapData,
): Primitive[] {
  const edge = map.edges.find((e) => e.id === r.id)!,
    route = relationRoute(r, g),
    color =
      edge.kind === "tension" || edge.kind === "ambivalence" ? PINK : BLUE;
  return [
    ...patternedLine(route.points, styleMap[edge.kind], color),
    ...(edge.kind === "reciprocity"
      ? patternedLine([...route.points].reverse(), "support", color).slice(-1)
      : []),
    ...wrapText(route.label, 175, 12).map((s, i) =>
      label(route.labelPoint.x, route.labelPoint.y + i * 15, s, 12, {
        textAnchor: "middle",
        paintOrder: "stroke",
        stroke: PAPER,
        strokeWidth: 5,
        fill: color,
      }),
    ),
  ];
}
export function mapScene(map: MapData, annotations = true): Scene {
  const g = canvasGraph(map),
    b = diagramBounds(g),
    width = Math.max(1000, b.width),
    left = b.x,
    title = wrapText(
      map.title || "Cartografía de Microrealidades",
      width - 20,
      24,
    ),
    top = b.y - 65 - title.length * 30;
  const out: Primitive[] = [
    ...title.map((s, i) =>
      label(left, top + 28 + i * 30, s, 24, { fontWeight: 600 }),
    ),
    label(
      left,
      b.y - 18,
      "Microrealidades · Prototipo experimental v0.1 · sin interpretación psicológica",
      13,
    ),
    ...g.relations.flatMap((r) => edgeDrawing(r, g, map)),
    ...g.people.flatMap((p) => nodeDrawing(p, map)),
  ];
  let y = b.y + b.height + 45;
  out.push(
    label(
      left,
      y,
      "Leyenda · conexiones expresadas por quien construye el mapa",
      18,
      { fontWeight: 600 },
    ),
  );
  y += 35;
  for (const [kind, name] of Object.entries(edgeLabels)) {
    const points = [
      { x: left + 5, y },
      { x: left + 70, y },
    ];
    out.push(
      ...patternedLine(points, styleMap[kind as keyof typeof styleMap], BLUE),
      ...(kind === "reciprocity"
        ? patternedLine([...points].reverse(), "support", BLUE).slice(-1)
        : []),
      label(left + 90, y + 5, name, 14),
    );
    y += 33;
  }
  const add = (text: string, size = 14) => {
    for (const s of wrapText(text, width - 25, size)) {
      out.push(label(left, y, s, size));
      y += size + 6;
    }
  };
  y += 12;
  add(
    "Las relaciones, la posición y los colores no representan puntuaciones ni indicadores psicológicos. Dependencia describe una relación o recurso según quien mapea, no una característica de una persona.",
  );
  y += 15;
  for (const c of map.categories)
    add((c.glyph ? c.glyph + " · " : "") + c.name, 13);
  if (annotations) {
    y += 20;
    add("Descripciones, preguntas y reflexiones", 18);
    if (map.reflection) add(map.reflection);
    for (const n of map.nodes) {
      if (!n.description && !n.question && !n.reflection) continue;
      y += 15;
      add(n.label || "Elemento sin título", 16);
      if (n.description) add(n.description);
      if (n.question) add("Pregunta: " + n.question);
      if (n.reflection) add("Reflexión: " + n.reflection);
    }
    for (const e of map.edges)
      if (e.description) {
        y += 10;
        add(
          edgeLabels[e.kind] + ": " + (e.label || "") + " · " + e.description,
        );
      }
  }
  const box = {
    x: left - 30,
    y: top - 10,
    width: width + 60,
    height: y - top + 45,
  };
  return {
    box,
    primitives: [
      {
        tag: "rect",
        attrs: {
          x: box.x,
          y: box.y,
          width: box.width,
          height: box.height,
          fill: PAPER,
        },
      },
      ...out,
    ],
  };
}
