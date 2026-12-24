import assert from "node:assert/strict";
import test from "node:test";
import { createTsLoader } from "./load-typescript.mjs";
import { syntheticResearch } from "./research-fixtures.mjs";
const load = createTsLoader(),
  stats = load("lib/research/statistics.ts"),
  engine = load("lib/research/scoring.ts"),
  schema = load("lib/research/schema.ts"),
  csv = load("lib/research/exports.ts");
const close = (actual, expected) =>
  assert.ok(Math.abs(actual - expected) < 1e-10, `${actual} ≠ ${expected}`);
test("descriptivos de referencia: varianza N−1, Fisher-Pearson corregido y exceso de Fisher corregido", () => {
  const d = stats.extendedDescribe([1, 2, 3, 4, 5]);
  assert.equal(d.n, 5);
  assert.equal(d.mean, 3);
  assert.equal(d.median, 3);
  close(d.variance, 2.5);
  close(d.sd, Math.sqrt(2.5));
  assert.equal(d.skewness, 0);
  close(d.kurtosisExcess, -1.2);
  assert.equal(stats.extendedDescribe([]).mean, null);
  assert.equal(stats.extendedDescribe([3]).sd, null);
  assert.equal(stats.extendedDescribe([2, 2, 2]).skewness, null);
  assert.equal(stats.extendedDescribe([1, 2, 3]).kurtosisExcess, null);
});
test("alfa y KR-20 coinciden para reactivos dicotómicos con corrección finita", () => {
  const matrix = [
      [0, 0, 0],
      [0, 0, 1],
      [0, 1, 0],
      [1, 1, 1],
      [1, 1, 1],
      [1, 1, 0],
    ],
    { alpha } = load("lib/laboratory-statistics.ts");
  close(alpha(matrix), 0.6136363636363636);
  close(stats.kr20(matrix), alpha(matrix));
  assert.equal(
    stats.kr20([
      [1, 0.5],
      [0, 1],
      [1, 1],
    ]),
    null,
  );
  assert.equal(
    stats.kr20([
      [1, 1],
      [1, 1],
      [1, 1],
    ]),
    null,
  );
  const reference = [
    [1, 2, 1],
    [2, 2, 2],
    [3, 4, 3],
    [4, 3, 4],
    [5, 5, 5],
  ];
  close(alpha(reference), 0.9625668449197861);
  close(stats.pearson([1, 2, 3, 4], [2, 4, 6, 8]), 1);
  assert.equal(stats.pearson([1, 1, 1], [1, 2, 3]), null);
});
test("analizar no mezcla versiones y usa las mismas reglas de puntuación y omisiones que el motor", () => {
  const { definition: d } = syntheticResearch();
  const rows = Array.from({ length: 6 }, (_, i) => ({
    sessionId: "s" + i,
    participantId: "p" + i,
    answers: {
      q1: (i % 5) + 1,
      q2: 5 - (i % 5),
      q3: (i % 5) + 1,
      q4: i % 2 ? "b" : "a",
      q5: null,
    },
    completedAt: "2026-12-23T12:00:00Z",
    durationSeconds: 120,
    excluded: i === 5,
    exclusionReason: i === 5 ? "Exclusión ficticia documentada" : null,
  }));
  const result = stats.analyzeResearch(d, rows, {
    campaignId: "c",
    versionId: "v",
    definitionHash: "h",
  });
  assert.equal(result.nReceived, 6);
  assert.equal(result.nIncluded, 5);
  assert.equal(result.nExcluded, 1);
  assert.equal(result.dimensions[0].n, 5);
  const expected = rows
    .slice(0, 5)
    .map((row) => engine.scoreResearch(d, row.answers).dimensions[0].value);
  close(
    result.dimensions[0].summary.mean,
    stats.extendedDescribe(expected).mean,
  );
  assert.equal(
    result.dimensions[0].itemStats.find((i) => i.id === "q2").reverse,
    true,
  );
  assert.equal(result.extensions.omega.available, false);
  assert.deepEqual(rows[0].answers, { q1: 1, q2: 5, q3: 1, q4: "a", q5: null });
});
test("V de Aiken y acuerdo exacto declaran N y no convierten una valoración en validación", () => {
  const { expertCriteria } = schema,
    reviews = [3, 4, 5].map((v, i) => ({
      reviewer_id: "r" + i,
      revision: 1,
      ratings: { q1: Object.fromEntries(expertCriteria.map((c) => [c, v])) },
    }));
  const result = stats.summarizeExpertReviews(reviews, ["q1"]);
  close(result[0].criteria[0].aikenV, 0.75);
  assert.equal(result[0].criteria[0].n, 3);
  assert.equal(result[0].criteria[0].exactAgreement, 0);
  assert.equal(
    stats.summarizeExpertReviews(reviews.slice(0, 2), ["q1"])[0].criteria[0]
      .aikenV,
    null,
  );
});
test("exportaciones seguras y diccionario de procedencia conservan omisiones", () => {
  const { definition } = syntheticResearch(),
    text = csv.scientificCsv([
      ["value"],
      ['=HYPERLINK("https://example.invalid")'],
      ["normal"],
      [null],
    ]);
  assert.ok(text.includes("'=HYPERLINK"));
  assert.ok(text.includes('""'));
  const dictionary = csv.researchDictionary(definition);
  assert.equal(dictionary.length, 5);
  assert.equal(dictionary[1].inverso, true);
});
test("motor genérico valida todos los tipos de respuesta y rechaza valores ajenos", () => {
  const base = schema.emptyInstrument(),
    original = schema.newResearchItem("q"),
    options = [
      { id: "a", label: "Uno" },
      { id: "b", label: "Dos" },
    ];
  for (const type of schema.itemTypes) {
    let item = { ...original, type, options, scoring: "none" };
    let value = "a";
    if (type === "likert") {
      item = { ...original };
      value = 3;
    }
    if (type === "numeric" || type === "semantic") {
      item.range = {
        min: 0,
        max: 10,
        step: 1,
        left: "Un extremo",
        right: "Otro extremo",
      };
      value = 5;
    }
    if (type === "multiple") value = ["a"];
    if (type === "ranking") value = ["b", "a"];
    if (type === "open") value = "Comentario sintético";
    if (type === "image") {
      item.imageId = "11111111-1111-4111-8111-111111111111";
      item.imageAlt = "Imagen sintética de referencia";
    }
    const definition = schema.instrumentDefinition.parse({
      ...base,
      items: [item],
    });
    assert.deepEqual(
      engine.validateResearchAnswers(definition, { q: value }, true).q,
      value,
    );
    assert.throws(() =>
      engine.validateResearchAnswers(
        definition,
        { q: { unexpected: 1 } },
        true,
      ),
    );
  }
});

test("las omisiones de texto abierto usan presencia sin cargar ni publicar el contenido", () => {
  const { definition, answers } = syntheticResearch();
  const row = {
    sessionId: "ficticia",
    participantId: "pseudonimo",
    answers: Object.fromEntries(
      Object.entries(answers).filter(([id]) => id !== "q5"),
    ),
    presence: { q1: true, q2: true, q3: true, q4: true, q5: true },
    completedAt: "2026-12-23T00:00:00Z",
    durationSeconds: 60,
    excluded: false,
  };
  const result = stats.analyzeResearch(definition, [row], {
    campaignId: "ficticia",
    versionId: "ficticia",
    definitionHash: "ficticia",
  });
  assert.equal(result.missing.find((i) => i.id === "q5").count, 0);
  assert.equal(JSON.stringify(result).includes("Comentario sintético"), false);
  delete row.presence;
  assert.equal(
    stats
      .analyzeResearch(definition, [row], result.scope)
      .missing.find((i) => i.id === "q5").count,
    null,
  );
});
