import test from "node:test";
import assert from "node:assert/strict";
import { createTsLoader } from "./load-typescript.mjs";
const load = createTsLoader(undefined, { scoringFixture: false }),
  lab = load("lib/brain-atlas/laboratory.ts"),
  connectivity = load("lib/brain-atlas/connectivity.ts"),
  state = load("lib/brain-atlas/state.ts"),
  development = load("lib/brain-atlas/development.ts"),
  { TRANSMITTERS } = load("lib/brain-atlas/transmitters.ts"),
  { STRUCTURE_BY_ID } = load("lib/brain-atlas/structures.ts"),
  { REFERENCE_BY_ID } = load("lib/brain-atlas/references.ts");
test("Cerebro 2: conexiones curadas con regiones, tipos y fuentes válidas", () => {
  assert.deepEqual(connectivity.validateConnections(), []);
  assert.ok(connectivity.CONNECTIONS.length > 10);
  for (const e of connectivity.CONNECTIONS) {
    assert.ok(e.rationale.length > 40);
    assert.ok(e.references.every((id) => REFERENCE_BY_ID[id]));
  }
  assert.deepEqual(connectivity.selectConnections({ kind: "functional" }), []);
});
test("Cerebro 2: la conectividad no depende del orden de las regiones", () => {
  const nodes = ["amygdala", "hippocampus", "pfc-medial"],
    a = connectivity.selectConnections({ kind: "schematic", nodes }),
    b = connectivity.selectConnections({
      kind: "schematic",
      nodes: [...nodes].reverse(),
    });
  assert.deepEqual(a, b);
  assert.ok(a.length >= 2);
  const limited = connectivity.selectConnections({
    kind: "schematic",
    nodes: ["hippocampus", "amygdala"],
  });
  assert.equal(limited.length, 1);
  assert.equal(limited[0].id, "context-hippocampus-model");
});
test("Cerebro 2: vías dopaminérgicas explícitas, sin sustituir origen no segmentado", () => {
  for (const route of [
    "mesolimbic",
    "mesocortical",
    "nigrostriatal",
    "tuberoinfundibular",
  ]) {
    const rows = connectivity.selectConnections({
      kind: "neurochemical",
      transmitter: "dopamine",
      route,
    });
    assert.equal(rows.length, 1);
    assert.equal(rows[0].id, route);
  }
  assert.match(
    connectivity.CONNECTIONS.find((e) => e.id === "tuberoinfundibular")
      .rationale,
    /vascular/,
  );
});
test("Cerebro 2: reloj virtual determinista, acotado y configurable", () => {
  assert.equal(lab.advanceLabClock(0, 0.1, 1), 0.1);
  assert.equal(lab.advanceLabClock(0, 0.1, 2), 0.2);
  assert.equal(lab.advanceLabClock(6.9, 100, 2), 7);
  assert.throws(() => lab.advanceLabClock(NaN, 0.1, 1));
  assert.throws(() => lab.labSnapshot(Infinity, lab.DEFAULT_LAB));
  assert.throws(() => lab.labSnapshot(0, { ...lab.DEFAULT_LAB, release: 101 }));
});
test("Cerebro 2: conservación de marcadores del modelo ilustrativo, no cinética validada", () => {
  for (let phase = 0; phase <= 7; phase += 0.125)
    for (const release of [0, 50, 100])
      for (const receptors of [0, 100])
        for (const clearance of [0, 100]) {
          const p = { ...lab.DEFAULT_LAB, release, receptors, clearance },
            s = lab.labSnapshot(phase, p);
          assert.equal(s.free + s.bound + s.removed, s.released);
          assert.ok(
            [s.free, s.bound, s.removed].every(
              (n) => n >= 0 && Number.isInteger(n),
            ),
          );
          if (release === 0) assert.equal(s.released, 0);
          if (receptors === 0) assert.equal(s.bound, 0);
          if (clearance === 0) assert.equal(s.removed, 0);
          assert.deepEqual(s, lab.labSnapshot(phase, p));
        }
});
test("Cerebro 2: sinapsis eléctrica no genera mensajeros químicos ni receptores ocupados", () => {
  for (let i = 0; i <= 7; i++) {
    const s = lab.labSnapshot(i, { ...lab.DEFAULT_LAB, kind: "electrical" });
    assert.deepEqual([s.released, s.free, s.bound, s.removed], [0, 0, 0, 0]);
  }
});
test("Cerebro 2: ocho sustancias, retiro adecuado y acciones dependientes del receptor", () => {
  assert.equal(TRANSMITTERS.length, 8);
  for (const t of TRANSMITTERS) {
    const guide = lab.transmitterTeaching[t.id];
    assert.ok(guide.family && guide.origin && guide.withdrawal);
    assert.ok(guide.receptors.length > 0);
    assert.ok(t.references.every((id) => REFERENCE_BY_ID[id]));
  }
  assert.match(lab.transmitterTeaching.oxytocin.family, /Neuropéptido/);
  assert.match(lab.transmitterTeaching.acetylcholine.withdrawal, /Hidrólisis/);
  assert.match(lab.transmitterTeaching.glutamate.withdrawal, /glial/);
  assert.match(lab.transmitterTeaching.gaba.receptors[0].effect, /gradiente/);
});
test("Cerebro 2: transformaciones preservan la geometría y permiten reensamblaje exacto", () => {
  const view = {
    ...state.DEFAULT_VIEW,
    separation: 0.3,
    explosion: 0.4,
    offsets: { hippocampus: [0.2, 0.1, -0.1] },
  };
  assert.equal(state.viewSchema.safeParse(view).success, true);
  const original = state.selectedPoint("hippocampus", state.DEFAULT_VIEW),
    changed = state.selectedPoint("hippocampus", view);
  assert.notDeepEqual(changed, original);
  assert.deepEqual(
    state.selectedPoint("hippocampus", state.DEFAULT_VIEW),
    original,
  );
  assert.deepEqual(
    state.structureOffset("hippocampus", "left", state.DEFAULT_VIEW),
    [0, 0, 0],
  );
  assert.equal(
    state.viewSchema.safeParse({ ...view, offsets: { unknown: [0, 0, 0] } })
      .success,
    false,
  );
  assert.equal(
    state.viewSchema.safeParse({ ...view, roll: 10 }).success,
    false,
  );
});
test("Cerebro 2: cinco etapas sin edades universales y contextos ficticios sin diagnósticos", () => {
  assert.equal(development.DEVELOPMENT_PHASES.length, 5);
  for (const phase of development.DEVELOPMENT_PHASES) {
    assert.ok(phase.structures.every((id) => STRUCTURE_BY_ID[id]));
    assert.ok(phase.question.endsWith("?"));
  }
  assert.ok(
    development.DEVELOPMENT_REFERENCES.every((id) => REFERENCE_BY_ID[id]),
  );
  for (const context of Object.values(development.SCENARIO_CONTEXTS))
    assert.match(context, /Caso ficticio:/);
  for (const scenario of load("lib/brain-atlas/scenarios.ts").SCENARIOS)
    assert.match(development.SCENARIO_CONTEXTS[scenario.id], /Caso ficticio:/);
  assert.match(development.DEVELOPMENT_LIMIT, /malla adulta/);
});
test("Cerebro 2: encuadre de región y separación independiente por hemisferio", () => {
  const bounds = state.structureBounds("hippocampus", state.DEFAULT_VIEW);
  assert.ok(bounds && bounds.radius > 0);
  assert.equal(state.structureBounds("spinal-cord", state.DEFAULT_VIEW), null);
  const view = {
    ...state.DEFAULT_VIEW,
    hemisphere: "left",
    offsets: { "hippocampus:left": [0.4, 0.1, 0.2] },
  };
  assert.equal(state.viewSchema.safeParse(view).success, true);
  assert.deepEqual(
    state.structureOffset("hippocampus", "left", view),
    [0.4, 0.1, 0.2],
  );
  assert.deepEqual(
    state.structureOffset("hippocampus", "right", view),
    [0, 0, 0],
  );
  assert.ok(
    state.selectedPoint("hippocampus", {
      ...state.DEFAULT_VIEW,
      hemisphere: "right",
    })[0] < 0,
  );
});
