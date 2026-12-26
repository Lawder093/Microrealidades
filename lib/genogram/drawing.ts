import {
  emotionalLabels,
  personName,
  type Genogram,
  type Person,
  type Relation,
  type Point,
} from "./model";
import {
  PERSON_WIDTH,
  personCenter,
  personText,
  personBox,
  relationRoute,
  pointsPath,
  diagramBounds,
  wrapText,
  type Box,
} from "./geometry";
export const INK = "#101114",
  PAPER = "#F1EFE8",
  BLUE = "#25749C",
  PINK = "#DD316D",
  YELLOW = "#F4B827";
export type Primitive = {
  tag: "path" | "rect" | "circle" | "polygon" | "text" | "line";
  attrs: Record<string, string | number>;
  text?: string;
};
const line = (
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  extra: Primitive["attrs"] = {},
): Primitive => ({
  tag: "line",
  attrs: { x1, y1, x2, y2, stroke: INK, strokeWidth: 2, ...extra },
});
const text = (
  x: number,
  y: number,
  value: string,
  size = 14,
  extra: Primitive["attrs"] = {},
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
export function symbolDrawing(
  x: number,
  y: number,
  symbol: Person["symbol"],
  reference = false,
  deceased = false,
): Primitive[] {
  const base = { fill: PAPER, stroke: INK, strokeWidth: 2 };
  const shape = (r: number): Primitive =>
    symbol === "circle"
      ? { tag: "circle", attrs: { cx: x, cy: y, r, ...base } }
      : symbol === "square"
        ? {
            tag: "rect",
            attrs: { x: x - r, y: y - r, width: r * 2, height: r * 2, ...base },
          }
        : {
            tag: "polygon",
            attrs: {
              points: `${x},${y - (24 * r) / 22} ${x + r},${y} ${x},${y + (24 * r) / 22} ${x - r},${y}`,
              ...base,
            },
          };
  return [
    ...(reference ? [shape(28)] : []),
    shape(22),
    ...(deceased
      ? [
          line(x - 25, y - 25, x + 25, y + 25),
          line(x - 25, y + 25, x + 25, y - 25),
        ]
      : []),
  ];
}
export function personDrawing(p: Person): Primitive[] {
  const c = personCenter(p),
    t = personText(p),
    out = symbolDrawing(c.x, c.y, p.symbol, p.reference, p.deceased);
  let y = p.y + 82;
  for (const s of t.name) {
    out.push(text(c.x, y, s, 16, { textAnchor: "middle", fontWeight: 600 }));
    y += 20;
  }
  for (const s of t.details) {
    out.push(text(c.x, y, s, 13, { textAnchor: "middle" }));
    y += 17;
  }
  if (p.reference)
    out.push(
      text(c.x, y, "Persona de referencia", 12, { textAnchor: "middle" }),
    );
  return out;
}
function shifted(points: Point[], distance: number) {
  return points.map((p, index) => {
    const before =
      points
        .slice(0, index)
        .reverse()
        .find((v) => v.x !== p.x || v.y !== p.y) ?? p;
    const after =
      points.slice(index + 1).find((v) => v.x !== p.x || v.y !== p.y) ?? p;
    const normal = (a: Point, b: Point) => {
      const length = Math.hypot(b.x - a.x, b.y - a.y);
      return length
        ? { x: -(b.y - a.y) / length, y: (b.x - a.x) / length }
        : null;
    };
    const prior = normal(before, p),
      next = normal(p, after),
      fallback = prior ?? next ?? { x: 0, y: 1 };
    let x = (prior?.x ?? 0) + (next?.x ?? 0),
      y = (prior?.y ?? 0) + (next?.y ?? 0),
      length = Math.hypot(x, y);
    if (length < 0.01) {
      x = fallback.x;
      y = fallback.y;
      length = 1;
    }
    return {
      x: p.x + (distance * x) / length,
      y: p.y + (distance * y) / length,
    };
  });
}
function zigzag(points: Point[]): Point[] {
  const out: Point[] = [points[0]];
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1],
      b = points[i],
      dx = b.x - a.x,
      dy = b.y - a.y,
      len = Math.hypot(dx, dy),
      steps = Math.min(128, Math.max(1, Math.floor(len / 12)));
    for (let k = 1; k <= steps; k++) {
      const t = k / steps,
        off = k === steps ? 0 : k % 2 ? 4 : -4;
      out.push({
        x: a.x + dx * t - (dy / Math.max(1, len)) * off,
        y: a.y + dy * t + (dx / Math.max(1, len)) * off,
      });
    }
  }
  return out;
}
function arrow(points: Point[], color: string): Primitive {
  const b = points.at(-1)!,
    a = points.at(-2)!,
    angle = Math.atan2(b.y - a.y, b.x - a.x),
    u = {
      x: b.x - 11 * Math.cos(angle - 0.5),
      y: b.y - 11 * Math.sin(angle - 0.5),
    },
    v = {
      x: b.x - 11 * Math.cos(angle + 0.5),
      y: b.y - 11 * Math.sin(angle + 0.5),
    };
  return {
    tag: "path",
    attrs: {
      d: pointsPath([u, b, v]),
      stroke: color,
      strokeWidth: 2,
      fill: "none",
    },
  };
}
export function patternedLine(
  points: Point[],
  style: string,
  color = INK,
): Primitive[] {
  const make = (pts: Point[], dash?: string): Primitive => ({
    tag: "path",
    attrs: {
      d: pointsPath(pts),
      stroke: color,
      strokeWidth: 2,
      fill: "none",
      strokeLinecap: "round",
      strokeLinejoin: "round",
      ...(dash ? { strokeDasharray: dash } : {}),
    },
  });
  if (style === "close")
    return [make(shifted(points, -3)), make(shifted(points, 3))];
  if (style === "conflict") return [make(zigzag(points))];
  if (style === "ambivalent")
    return [
      make(shifted(points, -5)),
      make(shifted(points, 5)),
      make(zigzag(points)),
    ];
  if (style === "cutoff") {
    const a = points[Math.floor((points.length - 1) / 2)],
      b = points[Math.ceil((points.length - 1) / 2)],
      x = (a.x + b.x) / 2,
      y = (a.y + b.y) / 2;
    return [
      make(points, "20 7"),
      line(x - 7, y - 8, x - 7, y + 8, { stroke: color }),
      line(x + 7, y - 8, x + 7, y + 8, { stroke: color }),
    ];
  }
  if (style === "support" || style === "care")
    return [
      make(points, style === "care" ? "9 5" : undefined),
      arrow(points, color),
    ];
  return [
    make(
      points,
      style === "distant"
        ? "2 7"
        : style === "adoptive"
          ? "8 5"
          : style === "caregiver"
            ? "10 4 2 4"
            : style === "unspecified"
              ? "3 4"
              : style === "union"
                ? "9 5"
                : style === "former"
                  ? "3 7"
                  : undefined,
    ),
  ];
}
export function relationDrawing(r: Relation, g: Genogram): Primitive[] {
  const route = relationRoute(r, g),
    color =
      r.kind === "emotional"
        ? r.style === "conflict" || r.style === "ambivalent"
          ? PINK
          : BLUE
        : INK,
    style =
      r.kind === "emotional"
        ? r.style
        : r.kind === "partnership"
          ? r.status
          : r.type;
  const out = patternedLine(route.points, style, color);
  if (
    r.kind === "partnership" &&
    (r.status === "separated" || r.status === "divorced")
  ) {
    const a = route.points[1],
      b = route.points[2],
      x = (a.x + b.x) / 2,
      y = (a.y + b.y) / 2;
    out.push(line(x - 6, y + 9, x + 6, y - 9));
    if (r.status === "divorced") out.push(line(x + 4, y + 9, x + 16, y - 9));
  }
  if (r.kind === "parentage" && !r.unionId) {
    const parents = r.parents.map((id) => g.people.find((p) => p.id === id)!),
      origin = route.points[0];
    for (const p of parents) {
      const b = personBox(p),
        x = p.x + PERSON_WIDTH / 2;
      out.push({
        tag: "path",
        attrs: {
          d: pointsPath([{ x, y: b.y + b.height }, { x, y: origin.y }, origin]),
          fill: "none",
          stroke: INK,
          strokeWidth: 1.5,
          strokeDasharray: r.type === "caregiver" ? "10 4 2 4" : "",
        },
      });
    }
  }
  if (route.label) {
    let y = route.labelPoint.y;
    for (const s of wrapText(route.label, 175, 12)) {
      out.push(
        text(route.labelPoint.x, y, s, 12, {
          textAnchor: "middle",
          paintOrder: "stroke",
          stroke: PAPER,
          strokeWidth: 5,
          strokeLinejoin: "round",
          fill: color,
        }),
      );
      y += 15;
    }
  }
  return out;
}
export function adoptionDrawing(g: Genogram): Primitive[] {
  const ids = new Set(
    g.relations
      .filter((r) => r.kind === "parentage" && r.type === "adoptive")
      .map((r) => (r.kind === "parentage" ? r.child : "")),
  );
  return g.people
    .filter((p) => ids.has(p.id))
    .flatMap((p) => {
      const c = personCenter(p);
      return [
        {
          tag: "path" as const,
          attrs: {
            d: `M${c.x - 30} ${c.y - 29}h-5v58h5 M${c.x + 30} ${c.y - 29}h5v58h-5`,
            fill: "none",
            stroke: INK,
            strokeWidth: 2,
          },
        },
      ];
    });
}
export function generationDrawing(g: Genogram, width = 1200): Primitive[] {
  const rows = new Map<number, number>();
  for (const p of g.people)
    rows.set(p.generation, Math.min(rows.get(p.generation) ?? Infinity, p.y));
  return [...rows]
    .sort(([a], [b]) => a - b)
    .flatMap(([level, y], i) => [
      line(-100, y - 34, width, y - 34, {
        stroke: "#10111424",
        strokeDasharray: "3 8",
        strokeWidth: 1,
      }),
      text(-95, y - 44, "Generación " + (i + 1) + " · nivel " + level, 12, {
        fill: BLUE,
      }),
    ]);
}
export type Scene = { box: Box; primitives: Primitive[] };
export function legendDrawing(
  x: number,
  y: number,
  width = 920,
): { primitives: Primitive[]; height: number } {
  const out: Primitive[] = [
    text(x, y, "Leyenda · estructura familiar y vínculos afectivos", 19, {
      fontWeight: 600,
    }),
  ];
  const left = x,
    right = x + width / 2,
    top = y + 40;
  out.push(
    ...symbolDrawing(left + 28, top + 10, "circle"),
    text(left + 72, top + 15, "Círculo · representación elegida", 13),
  );
  out.push(
    ...symbolDrawing(left + 28, top + 70, "square"),
    text(left + 72, top + 75, "Cuadrado · representación elegida", 13),
  );
  out.push(
    ...symbolDrawing(left + 28, top + 130, "diamond"),
    text(left + 72, top + 135, "Rombo · sin especificar / otra", 13),
  );
  let row = top + 195;
  for (const [style, label] of [
    ["married", "Matrimonio: línea continua"],
    ["union", "Pareja / convivencia: discontinua"],
    ["separated", "Separación: una barra"],
    ["divorced", "Divorcio: dos barras"],
    ["biological", "Filiación biológica: continua"],
    ["adoptive", "Adopción: discontinua y corchetes"],
    ["caregiver", "Crianza / tutela: trazo-punto"],
    ["unspecified", "Filiación sin especificar: punteada"],
  ]) {
    out.push(
      ...patternedLine(
        [
          { x: left + 8, y: row },
          { x: left + 60, y: row },
        ],
        style,
      ),
    );
    if (style === "separated" || style === "divorced") {
      out.push(line(left + 30, row + 7, left + 40, row - 7));
      if (style === "divorced")
        out.push(line(left + 39, row + 7, left + 49, row - 7));
    }
    out.push(text(left + 72, row + 5, label, 13));
    row += 32;
  }
  let ey = top + 8;
  for (const [style, label] of Object.entries(emotionalLabels)) {
    out.push(
      ...patternedLine(
        [
          { x: right + 8, y: ey },
          { x: right + 67, y: ey },
        ],
        style,
        BLUE,
      ),
      text(right + 82, ey + 5, label, 14),
    );
    ey += 45;
  }
  out.push(
    ...symbolDrawing(right + 30, ey + 20, "diamond", true),
    text(right + 82, ey + 25, "Persona de referencia: doble contorno", 13),
  );
  ey += 75;
  out.push(
    ...symbolDrawing(right + 30, ey + 20, "diamond", false, true),
    text(right + 82, ey + 25, "Fallecimiento: aspa y texto", 13),
  );
  let bottom = Math.max(row, ey + 60);
  for (const s of wrapText(
    "La figura no determina el género ni el parentesco. Los vínculos afectivos son una capa distinta de la estructura familiar; los trazos son una adaptación educativa, no una notación clínica universal.",
    width - 20,
    13,
  )) {
    out.push(text(x, bottom, s, 13));
    bottom += 18;
  }
  return { primitives: out, height: bottom - y + 20 };
}
export function exportScene(
  g: Genogram,
  options: { advanced: boolean; notes: boolean } = {
    advanced: true,
    notes: false,
  },
): Scene {
  const b = diagramBounds(g, options.advanced),
    width = Math.max(1000, b.width),
    left = b.x,
    title = wrapText(g.title || "Genograma", width - 20, 24),
    headerTop = b.y - 48 - title.length * 30;
  let y = b.y + b.height + 50;
  const out: Primitive[] = [
    ...title.map((s, i) =>
      text(left, headerTop + 28 + i * 30, s, 24, { fontWeight: 600 }),
    ),
    text(
      left,
      b.y - 12,
      "Microrealidades · representación personal, no evaluación ni diagnóstico",
      13,
    ),
    ...g.relations
      .filter((r) => options.advanced || r.kind !== "emotional")
      .flatMap((r) => relationDrawing(r, g)),
    ...g.people.flatMap(personDrawing),
    ...adoptionDrawing(g),
  ];
  const legend = legendDrawing(left, y, width);
  out.push(...legend.primitives);
  y += legend.height + 25;
  if (options.notes) {
    out.push(
      text(left, y, "Acontecimientos, observaciones y contexto", 19, {
        fontWeight: 600,
      }),
    );
    y += 30;
    const add = (value: string, size = 14) => {
      for (const s of wrapText(value, width - 30, size)) {
        out.push(text(left, y, s, size));
        y += size + 6;
      }
    };
    if (g.context) add("Contexto: " + g.context);
    for (const p of g.people) {
      if (p.notes || p.events.some((e) => e.text || e.date)) {
        y += 12;
        add(personName(p), 16);
        if (p.notes) add(p.notes);
        for (const e of p.events)
          if (e.text || e.date)
            add([e.date, e.text].filter(Boolean).join(" · "));
      }
    }
  }
  const box = {
    x: left - 30,
    y: headerTop - 12,
    width: width + 60,
    height: y - (headerTop - 12) + 30,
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
