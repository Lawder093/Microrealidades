import test from "node:test";
import assert from "node:assert/strict";
import { createTsLoader } from "./load-typescript.mjs";
test("adaptadores de MicroTalento: copias independientes válidas de todos los bancos disponibles", async () => {
  const load = createTsLoader(),
    { talentResearchSources, importTalentInstrument } = load(
      "lib/research/adapters.ts",
    ),
    sources = talentResearchSources();
  assert.ok(sources.length >= 8);
  for (const source of sources) {
    const definition = await importTalentInstrument(source.id);
    assert.equal(definition.origin.system, "microtalento");
    assert.equal(definition.origin.testId, source.id);
    assert.ok(definition.items.length > 0);
    assert.match(definition.limitations, /experimental/i);
    assert.equal(definition.interpretations.length, 0);
  }
});
