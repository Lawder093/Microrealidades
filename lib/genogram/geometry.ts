import {
  personName,
  partnerLabels,
  type Genogram,
  type Person,
  type Relation,
  type Point,
  type View,
} from "./model";
export const PERSON_WIDTH = 210;
export type Box = { x: number; y: number; width: number; height: number };
function charWidth(c: string, size: number) {
  return (
    size *
    (/[ilI.,:;'!|]/.test(c)
      ? 0.32
      : /[MWmw@]/.test(c)
        ? 0.95
        : /[A-Z]/.test(c)
          ? 0.8
          : /\s/.test(c)
            ? 0.36
            : (c.codePointAt(0) ?? 0) > 0x2ff
              ? 1.15
              : 0.68)
  );
}
export function wrapText(value: string, width: number, size = 16): string[] {
  const result: string[] = [];
  let line = "";
  const push = () => {
    result.push(line.trim());
    line = "";
  };
  for (const word of value.replace(/\s+/g, " ").trim().split(" ")) {
    if (!word) continue;
    const measured = (v: string) =>
      Array.from(v).reduce((n, c) => n + charWidth(c, size), 0);
    if (line && measured(line + " " + word) > width) push();
    for (const c of Array.from((line ? " " : "") + word)) {
      if (line && measured(line + c) > width) push();
      line += c;
    }
  }
  if (line || !result.length) push();
  return result;
}
export function personText(p: Person) {
  const name = wrapText(personName(p), PERSON_WIDTH - 24, 16),
    details: string[] = [];
  if (p.age !== null) details.push(p.age + " años");
  if (p.birthDate) details.push("Nac. " + p.birthDate);
  if (p.gender) details.push(...wrapText(p.gender, PERSON_WIDTH - 20, 13));
  if (p.deceased)
    details.push(
      p.deathDate ? "Fallecimiento " + p.deathDate : "Fallecimiento",
    );
  return { name, details };
}
export function personBox(p: Person): Box {
  const t = personText(p);
  return {
    x: p.x,
    y: p.y,
    width: PERSON_WIDTH,
    height:
      84 + t.name.length * 20 + t.details.length * 17 + (p.reference ? 18 : 0),
  };
}
export function personCenter(p: Person): Point {
  return { x: p.x + PERSON_WIDTH / 2, y: p.y + 36 };
}
export function pointsPath(points: Point[]) {
  return points
    .map((p, i) => (i ? "L" : "M") + p.x.toFixed(2) + " " + p.y.toFixed(2))
    .join(" ");
}
export type RelationRoute = {
  points: Point[];
  label: string;
  labelPoint: Point;
  bounds: Box;
  adopted?: string;
};
export function relationRoute(r: Relation, g: Genogram): RelationRoute {
  const byId = (id: string) => g.people.find((p) => p.id === id)!;
  let points: Point[], label: string;
  if (r.kind === "partnership") {
    const p = personCenter(byId(r.members[0])),
      q = personCenter(byId(r.members[1]));
    const sign = q.x >= p.x ? 1 : -1;
    p.x += sign * 29;
    q.x -= sign * 29;
    const mid = (p.x + q.x) / 2;
    points = [p, { x: mid, y: p.y }, { x: mid, y: q.y }, q];
    label =
      [r.label, r.since && "Desde " + r.since, r.until && "Hasta " + r.until]
        .filter(Boolean)
        .join(" · ") || partnerLabels[r.status];
  } else if (r.kind === "emotional") {
    const from = byId(r.from),
      to = byId(r.to),
      a = personCenter(from),
      b = personCenter(to),
      lane =
        36 +
        g.relations
          .filter((v) => v.kind === "emotional")
          .findIndex((v) => v.id === r.id) *
          13;
    points = [
      { x: a.x, y: from.y + personBox(from).height + 6 },
      {
        x: a.x,
        y:
          Math.max(
            from.y + personBox(from).height,
            to.y + personBox(to).height,
          ) + lane,
      },
      {
        x: b.x,
        y:
          Math.max(
            from.y + personBox(from).height,
            to.y + personBox(to).height,
          ) + lane,
      },
      { x: b.x, y: to.y + personBox(to).height + 6 },
    ];
    label = r.label;
  } else {
    const child = byId(r.child),
      parents = r.parents.map(byId),
      centers = parents.map(personCenter);
    let origin: Point;
    const union = r.unionId
      ? g.relations.find((v) => v.id === r.unionId)
      : null;
    if (union?.kind === "partnership") {
      const p = personCenter(byId(union.members[0])),
        q = personCenter(byId(union.members[1]));
      origin = { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 };
    } else
      origin = {
        x: centers.reduce((n, c) => n + c.x, 0) / centers.length,
        y: Math.max(...parents.map((p) => p.y + personBox(p).height)) + 20,
      };
    const target = { x: child.x + PERSON_WIDTH / 2, y: child.y + 6 },
      bus =
        target.y >= origin.y
          ? (origin.y + target.y) / 2
          : Math.max(origin.y, target.y) + 48;
    points = [origin, { x: origin.x, y: bus }, { x: target.x, y: bus }, target];
    label =
      r.label ||
      (r.type === "unspecified"
        ? "Filiación ?"
        : r.type === "caregiver"
          ? "Crianza / tutela"
          : "");
  }
  const a = points[Math.floor((points.length - 1) / 2)],
    b = points[Math.ceil((points.length - 1) / 2)],
    labelPoint = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 + 17 },
    xs = points.map((p) => p.x),
    ys = points.map((p) => p.y),
    lines = wrapText(label, 175, 12);
  return {
    points,
    label,
    labelPoint,
    bounds: {
      x: Math.min(...xs, labelPoint.x - 95) - 10,
      y: Math.min(...ys, labelPoint.y) - 12,
      width:
        Math.max(...xs, labelPoint.x + 95) -
        Math.min(...xs, labelPoint.x - 95) +
        20,
      height:
        Math.max(...ys, labelPoint.y + lines.length * 15) -
        Math.min(...ys, labelPoint.y) +
        24,
    },
    ...(r.kind === "parentage" && r.type === "adoptive"
      ? { adopted: r.child }
      : {}),
  };
}
export function combineBounds(boxes: Box[], padding = 40): Box {
  if (!boxes.length) return { x: -100, y: -100, width: 800, height: 550 };
  const x = Math.min(...boxes.map((b) => b.x)) - padding,
    y = Math.min(...boxes.map((b) => b.y)) - padding;
  return {
    x,
    y,
    width: Math.max(...boxes.map((b) => b.x + b.width)) - x + padding,
    height: Math.max(...boxes.map((b) => b.y + b.height)) - y + padding,
  };
}
export function diagramBounds(g: Genogram, advanced = true) {
  return combineBounds([
    ...g.people.map(personBox),
    ...g.relations
      .filter((r) => advanced || r.kind !== "emotional")
      .map((r) => relationRoute(r, g).bounds),
  ]);
}
export function fitView(box: Box, width: number, height: number): View {
  const scale = Math.max(
    0.001,
    Math.min(
      2,
      (width - 60) / Math.max(1, box.width),
      (height - 60) / Math.max(1, box.height),
    ),
  );
  return {
    scale,
    x: width / 2 - (box.x + box.width / 2) * scale,
    y: height / 2 - (box.y + box.height / 2) * scale,
  };
}
export function zoomView(v: View, point: Point, factor: number): View {
  const scale = Math.max(0.001, Math.min(3.5, v.scale * factor));
  return {
    scale,
    x: point.x - ((point.x - v.x) / v.scale) * scale,
    y: point.y - ((point.y - v.y) / v.scale) * scale,
  };
}
export const toWorld = (v: View, p: Point): Point => ({
  x: (p.x - v.x) / v.scale,
  y: (p.y - v.y) / v.scale,
});
