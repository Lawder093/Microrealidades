import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import { database, asUser, ids } from "./ecosystem-db.mjs";
import { createTsLoader } from "./load-typescript.mjs";
test("investigación: esquema aditivo desactivado, RLS completo y privilegios mínimos", async () => {
  const db = await database();
  try {
    const tables = (
      await db.query(
        "select relname,relrowsecurity from pg_class join pg_namespace n on n.oid=relnamespace where n.nspname='public' and relkind='r' and relname like 'micro_research_%'",
      )
    ).rows;
    assert.equal(tables.length, 28);
    assert.ok(tables.every((t) => t.relrowsecurity));
    assert.equal(
      (
        await db.query(
          "select enabled,allow_real_data from micro_research_settings",
        )
      ).rows[0].enabled,
      false,
    );
    assert.equal(
      (
        await asUser(db, ids.root, (tx) =>
          tx.query("select micro_research_access_role() role"),
        )
      ).rows[0].role,
      null,
    );
    for (const table of tables) {
      assert.equal(
        (
          await db.query("select has_table_privilege($1,$2,$3) value", [
            "authenticated",
            "public." + table.relname,
            "INSERT",
          ])
        ).rows[0].value,
        false,
      );
    }
    await db.exec(
      await readFile(
        new URL("../supabase/setup/research/00_preflight.sql", import.meta.url),
        "utf8",
      ),
    );
    const checks = await db.exec(
      await readFile(
        new URL("../supabase/setup/research/01_verificar.sql", import.meta.url),
        "utf8",
      ),
    );
    assert.equal(checks[1].rows[0].veintiocho_tablas, true);
    assert.equal(checks[1].rows[0].todas_con_rls, true);
    assert.equal(checks.at(-1).rows.length, 0);
    await db.exec("update micro_research_settings set enabled=true");
    assert.equal(
      (
        await asUser(db, ids.root, (tx) =>
          tx.query("select micro_research_access_role() role"),
        )
      ).rows[0].role,
      "root",
    );
    assert.equal(
      (
        await asUser(db, ids.professional, (tx) =>
          tx.query("select micro_research_access_role() role"),
        )
      ).rows[0].role,
      null,
    );
    await assert.rejects(
      asUser(db, ids.professional, (tx) =>
        tx.query(
          "insert into micro_research_access(user_id,role,granted_by)values($1,'investigator',$1)",
          [ids.professional],
        ),
      ),
    );
    assert.deepEqual(
      (
        await asUser(db, ids.professional, (tx) =>
          tx.query("select * from micro_research_instruments"),
        )
      ).rows,
      [],
    );
    assert.equal(
      (
        await db.query(
          "select has_function_privilege('anon','micro_research_access_role()','EXECUTE') value",
        )
      ).rows[0].value,
      false,
    );
  } finally {
    await db.close();
  }
});

test("motor declarativo: inversión, rúbricas, omisiones y DTO público sin claves", () => {
  const load = createTsLoader(),
    schema = load("lib/research/schema.ts"),
    engine = load("lib/research/scoring.ts");
  const d = schema.emptyInstrument("Instrumento sintético de referencia");
  d.items = [
    schema.newResearchItem("q1"),
    { ...schema.newResearchItem("q2"), reverse: true },
    {
      ...schema.newResearchItem("q3"),
      type: "single",
      options: [
        { id: "a", label: "Alternativa uno" },
        { id: "b", label: "Alternativa dos" },
      ],
      correct: ["b"],
      scoring: "objective",
    },
  ];
  const def = schema.instrumentDefinition.parse(d),
    result = engine.scoreResearch(def, { q1: 5, q2: 1, q3: "b" });
  assert.deepEqual(result.adjusted, { q1: 5, q2: 5, q3: 1 });
  assert.equal(result.dimensions[0].value, 11 / 3);
  assert.throws(() => engine.scoreResearch(def, { q1: 6, q2: 1, q3: "b" }));
  assert.throws(() => engine.scoreResearch(def, { q1: 5, q2: 1, q3: "x" }));
  assert.throws(() => engine.scoreResearch(def, { q1: 5, q2: 1 }));
  assert.throws(() => engine.validateResearchAnswers(def, { other: "x" }));
  const dto = schema.publicInstrument(def);
  for (const item of dto.items)
    for (const field of ["correct", "scores", "reverse", "weight", "scoring"])
      assert.equal(field in item, false);
  assert.equal("scoring" in dto, false);
  const optional = structuredClone(def);
  optional.items[1].required = false;
  assert.equal(
    engine.scoreResearch(optional, { q1: 5, q3: "b" }).dimensions[0].value,
    null,
  );
  optional.scoring.missing = "available";
  optional.scoring.minimumAnsweredPercent = 50;
  assert.equal(
    engine.scoreResearch(optional, { q1: 5, q3: "b" }).dimensions[0].value,
    3,
  );
  const invalid = structuredClone(def);
  invalid.dimensions[0].parent = "general";
  assert.equal(schema.instrumentDefinition.safeParse(invalid).success, false);
  assert.equal(
    schema.instrumentDefinition.safeParse({
      ...def,
      scoring: { formula: "eval(1)" },
    }).success,
    false,
  );
});
