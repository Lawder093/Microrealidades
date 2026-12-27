import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { createTsLoader } from "./load-typescript.mjs";
const load = createTsLoader(undefined, { scoringFixture: false });
const model = load("lib/genogram/model.ts"),
  ops = load("lib/genogram/operations.ts"),
  geometry = load("lib/genogram/geometry.ts"),
  history = load("lib/genogram/history.ts"),
  drawing = load("lib/genogram/drawing.ts"),
  exports = load("lib/genogram/export.ts"),
  pdf = load("lib/genogram/pdf.ts"),
  { exampleGenogram } = load("lib/genogram/example.ts");
const clone = (g) => JSON.parse(JSON.stringify(g));
const emotional = (g, style = "care") => ({
  id: randomUUID(),
  kind: "emotional",
  from: g.people[0].id,
  to: g.people[1].id,
  style,
  label: "",
});

test("Genograma: catálogo público aditivo y ruta propia", () => {
  const catalog = load("lib/projects.ts");
  assert.equal(
    catalog.projectsForIndex.filter((p) => p.slug === "genograma").length,
    1,
  );
  assert.equal(catalog.genogramProject.href, "/proyectos/genograma");
  for (const slug of [
    "acompanamiento-educativo-critico",
    "vidovic-01",
    "escultismo-critico-popular",
    "cerebro",
    "bolitas-de-emocion",
  ])
    assert.ok(catalog.projectsForIndex.some((p) => p.slug === slug));
});
test("Genograma: todos los datos personales son opcionales y las figuras no determinan género", () => {
  let g = ops.addPerson(model.newGenogram(), model.newPerson());
  assert.equal(model.genogramSchema.safeParse(g).success, true);
  assert.equal(g.people[0].label, "");
  g = ops.editPerson(g, g.people[0].id, { gender: "Mujer", symbol: "square" });
  assert.equal(g.people[0].gender, "Mujer");
  assert.equal(g.people[0].symbol, "square");
  assert.deepEqual(model.parseGenogram(exports.genogramJson(g)), g);
});
test("Genograma: ejemplo ficticio reproducible, adopción y pareja homoparental", () => {
  const g = exampleGenogram();
  assert.deepEqual(g, exampleGenogram());
  assert.equal(model.genogramSchema.safeParse(g).success, true);
  assert.equal(g.people.filter((p) => p.reference).length, 1);
  const parentage = g.relations.find(
    (r) => r.kind === "parentage" && r.type === "adoptive",
  );
  assert.equal(parentage.parents.length, 2);
  assert.ok(
    parentage.parents.every(
      (id) => g.people.find((p) => p.id === id).symbol === "circle",
    ),
  );
});
test("Genograma: rechaza referencias rotas, IDs repetidos, ciclos y uniones parentales incompatibles", () => {
  const source = exampleGenogram(),
    fail = (edit) => {
      const g = clone(source);
      edit(g);
      assert.throws(() => model.parseGenogram(JSON.stringify(g)));
    };
  fail((g) => g.people.push(g.people[0]));
  fail((g) => (g.relations[0].parents = [randomUUID()]));
  fail((g) => (g.relations[0].parents = [g.relations[0].child]));
  fail((g) =>
    g.relations.push({
      ...g.relations[0],
      id: randomUUID(),
      parents: [g.people[3].id],
      child: g.people[0].id,
    }),
  );
  fail((g) => (g.relations[2].parents = [g.people[0].id, g.people[1].id]));
  fail((g) => (g.people[0].reference = true));
});
test("Genograma: importación estricta sin instrucciones ejecutables ni formatos incompatibles", () => {
  const g = exampleGenogram();
  for (const raw of [
    "no JSON",
    JSON.stringify({ ...g, schemaVersion: 2 }),
    JSON.stringify({ ...g, fetch: "https://untrusted.invalid" }),
    '{"__proto__":{"polluted":true}}',
    "x".repeat(model.LIMITS.fileBytes + 1),
  ])
    assert.throws(() => model.parseGenogram(raw));
  for (const patch of [
    { age: -1 },
    { age: 2.5 },
    { x: Infinity },
    { birthDate: "2024-02-30" },
    { label: "bad\u0000xml" },
    { label: "\ud800" },
    { events: [{ id: randomUUID(), text: "bad", date: "ayer" }] },
  ])
    assert.throws(() => ops.editPerson(g, g.people[0].id, patch));
  assert.equal({}.polluted, undefined);
});
test("Genograma: varias figuras de crianza sin inventar relaciones de pareja", () => {
  let g = model.newGenogram();
  for (let i = 0; i < 5; i++)
    g = ops.addPerson(g, model.newPerson(i * 230, i === 4 ? 300 : 0));
  g = ops.addRelation(g, {
    id: randomUUID(),
    kind: "parentage",
    parents: g.people.slice(0, 4).map((p) => p.id),
    child: g.people[4].id,
    type: "caregiver",
    unionId: null,
    label: "Red de crianza",
  });
  assert.equal(g.relations.length, 1);
  assert.equal(g.relations[0].parents.length, 4);
  assert.equal(g.relations[0].unionId, null);
});
test("Genograma: eliminar una persona conserva la otra filiación y sus descendientes", () => {
  const g = exampleGenogram(),
    removed = ops.deletePerson(g, g.people[1].id),
    child = removed.relations.find(
      (r) => r.kind === "parentage" && r.child === g.people[3].id,
    );
  assert.deepEqual(child.parents, [g.people[2].id]);
  assert.equal(child.unionId, null);
  assert.ok(removed.people.some((p) => p.id === child.child));
  assert.equal(model.genogramSchema.safeParse(removed).success, true);
  const unlinked = ops.deleteRelation(g, g.relations[1].id);
  assert.equal(unlinked.people.length, g.people.length);
  assert.equal(
    unlinked.relations.find((r) => r.id === g.relations[2].id).unionId,
    null,
  );
});
test("Genograma: añadir familiares explícitos, sin suponer ascendencia para hermanos", () => {
  let g = ops.addPerson(model.newGenogram(), model.newPerson());
  assert.throws(
    () => ops.addRelative(g, g.people[0].id, "sibling"),
    /Primero añade/,
  );
  g = ops.addRelative(g, g.people[0].id, "parent").graph;
  const sibling = ops.addRelative(g, g.people[0].id, "sibling");
  assert.equal(sibling.graph.relations.at(-1).child, sibling.person.id);
  assert.equal(sibling.graph.relations.at(-1).parents[0], g.people[1].id);
  assert.notDeepEqual(
    geometry.personBox(sibling.person),
    geometry.personBox(g.people[0]),
  );
  const partnered = ops.addRelative(g, g.people[0].id, "partner").graph;
  assert.equal(partnered.relations.at(-1).kind, "partnership");
  assert.equal(
    ops.addRelative(g, g.people[0].id, "child").graph.relations.at(-1).type,
    "unspecified",
  );
});
test("Genograma: deshacer y rehacer preservan notas, adopciones y todas las capas", () => {
  const g = exampleGenogram();
  let h = { past: [], present: g, future: [] };
  h = history.commitHistory(
    h,
    ops.editPerson(g, g.people[0].id, {
      notes: "Un acontecimiento ficticio",
      events: [
        { id: randomUUID(), date: "2024-01-01", text: "Mudanza ficticia" },
      ],
    }),
  );
  const saved = clone(h.present);
  h = history.undoHistory(h);
  assert.deepEqual(h.present, g);
  h = history.redoHistory(h);
  assert.deepEqual(h.present, saved);
  assert.strictEqual(history.commitHistory(h, clone(h.present)), h);
  for (let i = 0; i < 70; i++)
    h = history.commitHistory(h, { ...h.present, title: String(i) });
  assert.equal(h.past.length, model.LIMITS.historySteps);
  h = history.undoHistory(h);
  const undone = h.present.title;
  h = history.redoHistory(h);
  assert.equal(h.present.title, "69");
  h = history.undoHistory(h);
  assert.equal(h.present.title, undone);
  h = history.commitHistory(h, { ...h.present, title: "Nueva rama" });
  assert.equal(h.future.length, 0);
});
test("Genograma: organización por generaciones sin alterar datos, relaciones ni estados", () => {
  const g = exampleGenogram(),
    sorted = ops.arrangeGenerations(g);
  for (const r of sorted.relations.filter((r) => r.kind === "parentage"))
    for (const parent of r.parents)
      assert.ok(
        sorted.people.find((p) => p.id === parent).y <
          sorted.people.find((p) => p.id === r.child).y,
      );
  assert.deepEqual(sorted.relations, g.relations);
  assert.deepEqual(
    sorted.people.map((p) =>
      Object.fromEntries(
        Object.entries(p).filter(
          ([key]) => !["x", "y", "generation"].includes(key),
        ),
      ),
    ),
    g.people.map((p) =>
      Object.fromEntries(
        Object.entries(p).filter(
          ([key]) => !["x", "y", "generation"].includes(key),
        ),
      ),
    ),
  );
  let large = model.newGenogram();
  for (let i = 0; i < 150; i++) large = ops.addPerson(large, model.newPerson());
  assert.equal(ops.arrangeGenerations(large).people.length, 150);
  assert.throws(() => ops.addPerson(large, model.newPerson()), /150/);
});
test("Genograma: siete relaciones afectivas distinguibles sin depender del color", () => {
  const g = exampleGenogram(),
    paths = new Set();
  for (const style of Object.keys(model.emotionalLabels)) {
    const relation = emotional(g, style),
      combined = ops.addRelation(g, relation);
    paths.add(
      JSON.stringify(
        drawing.patternedLine(
          [
            { x: 0, y: 0 },
            { x: 140, y: 0 },
          ],
          style,
        ),
      ),
    );
    assert.ok(
      geometry
        .relationRoute(relation, combined)
        .points.every((p) => Number.isFinite(p.x) && Number.isFinite(p.y)),
    );
  }
  assert.equal(paths.size, 7);
  const vertical = drawing.patternedLine(
    [
      { x: 0, y: 0 },
      { x: 0, y: 140 },
    ],
    "close",
  );
  assert.notEqual(vertical[0].attrs.d, vertical[1].attrs.d);
  assert.notEqual(
    vertical[0].attrs.d.split(" ")[0],
    vertical[1].attrs.d.split(" ")[0],
  );
});
test("Genograma: encuadre para diagramas extremos y zoom anclado al puntero", () => {
  let g = model.newGenogram();
  g = ops.addPerson(g, model.newPerson(-20000, -20000));
  g = ops.addPerson(g, model.newPerson(20000, 20000));
  const bounds = geometry.diagramBounds(g),
    v = geometry.fitView(bounds, 320, 430);
  for (const [x, y] of [
    [bounds.x, bounds.y],
    [bounds.x + bounds.width, bounds.y + bounds.height],
  ]) {
    assert.ok(x * v.scale + v.x >= 0 && x * v.scale + v.x <= 320);
    assert.ok(y * v.scale + v.y >= 0 && y * v.scale + v.y <= 430);
  }
  const pointer = { x: 77, y: 93 },
    next = geometry.zoomView(v, pointer, 1.7);
  assert.ok(
    Math.abs(
      geometry.toWorld(v, pointer).x - geometry.toWorld(next, pointer).x,
    ) < 1e-8,
  );
});
test("Genograma: etiquetas extensas y todos los textos exportados permanecen dentro del lienzo", () => {
  let g = exampleGenogram();
  g = {
    ...g,
    title: "W".repeat(160),
    context: "Contexto ficticio ".repeat(100),
  };
  g = ops.editPerson(g, g.people[0].id, {
    label: "W".repeat(120),
    gender: "Identidad definida por la persona ".repeat(3),
    notes: "Observación ficticia",
    events: [
      { id: randomUUID(), date: "2024-01-01", text: "Acontecimiento ficticio" },
    ],
  });
  const scene = drawing.exportScene(g, { advanced: true, notes: true }),
    b = scene.box;
  for (const p of scene.primitives.filter((p) => p.tag === "text")) {
    assert.ok(p.attrs.x >= b.x && p.attrs.x <= b.x + b.width);
    assert.ok(p.attrs.y >= b.y && p.attrs.y <= b.y + b.height, p.text);
  }
  assert.ok(scene.primitives.some((p) => p.text?.includes("Leyenda")));
  assert.ok(scene.primitives.some((p) => p.text === "Observación ficticia"));
  const dimensions = exports.rasterDimensions(scene);
  assert.ok(
    dimensions.width <= 4096 &&
      dimensions.height <= 4096 &&
      dimensions.width * dimensions.height <= 8006000,
  );
});
test("Genograma: SVG y JSON escapan contenido sin ejecutarlo; exportación visual no muta el modelo", () => {
  const original = exampleGenogram(),
    g = ops.editPerson(original, original.people[0].id, {
      label: '<script>alert("x")</script>',
      notes: "Nota privada ficticia",
    });
  const svg = exports.genogramSvg(g, { advanced: true, notes: false });
  assert.doesNotMatch(svg, /<script|<foreignObject|<image|href=/i);
  assert.match(svg, /&lt;script&gt;/);
  assert.doesNotMatch(svg, /Nota privada ficticia/);
  assert.ok(
    exports
      .genogramSvg(g, { advanced: true, notes: true })
      .includes("Nota privada ficticia"),
  );
  assert.deepEqual(model.parseGenogram(exports.genogramJson(g)), g);
  assert.equal(original.people[0].label, "Ada");
  assert.deepEqual(g.relations, original.relations);
});
test("Genograma: PDF autocontenido, offsets binarios correctos y sin URLs remotas", () => {
  const bytes = pdf.pdfFromJpeg(
      new Uint8Array([255, 216, 128, 0, 255, 217]),
      500,
      1000,
    ),
    value = Buffer.from(bytes).toString("latin1"),
    start = Number(/startxref\n(\d+)/.exec(value)[1]);
  assert.equal(value.slice(start, start + 4), "xref");
  const rows = value.slice(start).split("\n").slice(3, 8);
  rows.forEach((row, i) =>
    assert.equal(
      value.slice(Number(row.slice(0, 10)), Number(row.slice(0, 10)) + 7),
      `${i + 1} 0 obj`,
    ),
  );
  assert.match(value, /\/Count 1/);
  assert.match(value, /\/MediaBox \[0 0 841.89 1190.55\]/);
  assert.doesNotMatch(value, /https?:|\/JavaScript|\/OpenAction/);
  assert.throws(() => pdf.pdfFromJpeg(new Uint8Array([0]), 20, 20));
});
