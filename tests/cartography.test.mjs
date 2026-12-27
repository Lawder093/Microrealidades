import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { createTsLoader } from "./load-typescript.mjs";
const load = createTsLoader(undefined, { scoringFixture: false }),
  model = load("lib/cartography/model.ts"),
  content = load("lib/cartography/content.ts"),
  drawing = load("lib/cartography/drawing.ts"),
  history = load("lib/genogram/history.ts"),
  genogram = load("lib/genogram/model.ts"),
  exports = load("lib/genogram/export.ts");
test("Cartografía: catálogo aditivo, ocho dimensiones abiertas y tres casos ficticios válidos", () => {
  const catalog = load("lib/projects.ts");
  assert.equal(
    catalog.projectsForIndex.filter(
      (p) => p.slug === "cartografia-de-microrealidades",
    ).length,
    1,
  );
  assert.ok(catalog.projectsForIndex.some((p) => p.slug === "genograma"));
  assert.equal(content.dimensions.length, 8);
  assert.equal(content.learningCases.length, 3);
  for (let i = 0; i < 3; i++) {
    const d = content.learningMap(i);
    assert.deepEqual(model.validateCartography(d), d);
    assert.match(d.map.reflection, /ficticia/i);
    assert.ok(d.map.nodes.length >= 6);
  }
});
test("Cartografía: sin datos obligatorios, nombres reales, puntuaciones o campos diagnósticos", () => {
  const d = content.newCartography();
  assert.equal(d.map.nodes.length, 0);
  assert.equal(d.map.categories.length, 8);
  assert.deepEqual(model.importCartography(model.cartographyJson(d)), d);
  assert.doesNotMatch(JSON.stringify(d), /diagnosis|score|email|patient/i);
});
test("Cartografía: formato estricto, límites y referencias consistentes", () => {
  const original = content.learningMap(0);
  for (const change of [
    (d) => (d.schemaVersion = 2),
    (d) => (d.map.nodes[0].categoryId = randomUUID()),
    (d) => (d.map.edges[0].to = randomUUID()),
    (d) => (d.map.edges[0].to = d.map.edges[0].from),
    (d) => d.map.nodes.push(d.map.nodes[0]),
    (d) => (d.map.nodes[0].x = Infinity),
    (d) => (d.map.reflection = "\u0000"),
    (d) => (d.map.analysis = "automatic"),
  ]) {
    const d = structuredClone(original);
    change(d);
    assert.throws(() => model.validateCartography(d));
  }
  assert.throws(() =>
    model.importCartography("x".repeat(model.MAX_FILE_BYTES + 1)),
  );
  assert.throws(() =>
    model.importCartography('{"__proto__":{"polluted":true}}'),
  );
  assert.equal({}.polluted, undefined);
});
test("Cartografía y Genograma: JSON incompatibles deliberadamente, sin mezcla de parentesco y territorio", () => {
  const d = content.learningMap(0);
  assert.throws(() => genogram.parseGenogram(model.cartographyJson(d)));
  assert.throws(() =>
    model.importCartography(JSON.stringify(genogram.newGenogram())),
  );
  assert.ok(
    drawing.canvasGraph(d.map).relations.every((r) => r.kind === "emotional"),
  );
  assert.ok(
    drawing
      .canvasGraph(d.map)
      .people.every((p) => p.age === null && !p.birthDate),
  );
});
test("Cartografía: eliminar y deshacer conserva conexiones, notas y versiones históricas", () => {
  let d = content.learningMap(0);
  d = model.captureVersion(d, "Antes");
  let h = { past: [], present: d, future: [] };
  h = history.commitHistory(h, model.removeNode(d, d.map.nodes[0].id));
  assert.equal(h.present.map.nodes.length, d.map.nodes.length - 1);
  assert.equal(h.present.snapshots[0].map.nodes.length, d.map.nodes.length);
  h = history.undoHistory(h);
  assert.deepEqual(h.present, d);
  h = history.redoHistory(h);
  assert.ok(
    h.present.map.edges.every(
      (e) => e.from !== d.map.nodes[0].id && e.to !== d.map.nodes[0].id,
    ),
  );
});
test("Cartografía: versiones temporales independientes, reproducibles y con límites explícitos", () => {
  let d = model.captureVersion(content.learningMap(1), "Primer momento");
  const old = structuredClone(d.snapshots[0].map);
  d.map.nodes[0].label = "Cambio actual";
  assert.deepEqual(d.snapshots[0].map, old);
  for (let i = 1; i < 8; i++) d = model.captureVersion(d, "Momento " + i);
  assert.throws(() => model.captureVersion(d, "Noveno"));
  assert.deepEqual(model.importCartography(model.cartographyJson(d)), d);
});
test("Cartografía: filtrar no modifica el documento; conserva el mapa completo al exportar", () => {
  const d = content.learningMap(0),
    before = model.cartographyJson(d),
    filtered = drawing.canvasGraph(d.map, d.map.categories[0].id);
  assert.equal(filtered.people.length, 1);
  assert.equal(filtered.relations.length, 0);
  assert.equal(model.cartographyJson(d), before);
  const scene = drawing.mapScene(d.map, true),
    svg = exports.sceneSvg(scene);
  for (const n of d.map.nodes)
    assert.ok(scene.primitives.some((p) => p.text === n.label));
  assert.match(svg, /Leyenda/);
  assert.match(svg, /Sin|sin|no representan/);
});
test("Cartografía: símbolos y textos seguros en SVG, sin recursos remotos ni ejecución", () => {
  const d = content.learningMap(0);
  d.map.nodes[0].label = '<script>alert("x")</script>';
  d.map.categories[0].glyph = "<svg>";
  const svg = exports.sceneSvg(drawing.mapScene(d.map));
  assert.doesNotMatch(svg, /<script|<foreignObject|href=|<image/);
  assert.match(svg, /&lt;script&gt;/);
  assert.match(svg, /&lt;svg&gt;/);
  assert.deepEqual(model.importCartography(model.cartographyJson(d)), d);
});
test("Cartografía: cinco tipos de conexiones se diferencian con trazos y flechas", () => {
  const d = content.learningMap(0),
    results = new Set();
  for (const kind of Object.keys(model.edgeLabels)) {
    d.map.edges = [
      {
        id: randomUUID(),
        from: d.map.nodes[0].id,
        to: d.map.nodes[1].id,
        kind,
        label: "",
        description: "",
      },
    ];
    const g = drawing.canvasGraph(d.map);
    results.add(
      JSON.stringify(
        drawing
          .edgeDrawing(g.relations[0], g, d.map)
          .filter((p) => p.tag !== "text"),
      ),
    );
  }
  assert.equal(results.size, 5);
});
