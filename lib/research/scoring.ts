import type {
  InstrumentDefinition,
  ResearchItem,
  ResearchAnswer,
  ResearchAnswers,
} from "@/lib/research/schema";

export const SCORING_ALGORITHM = "micro-research-declarative/1.0.0";
export function validateResearchAnswers(
  definition: InstrumentDefinition,
  input: unknown,
  complete = false,
): ResearchAnswers {
  if (!input || Array.isArray(input) || typeof input !== "object")
    throw Error("Respuestas inválidas.");
  const source = input as Record<string, unknown>,
    ids = new Set(definition.items.map((i) => i.id));
  if (Object.keys(source).some((id) => !ids.has(id)))
    throw Error("La respuesta contiene un reactivo ajeno a esta versión.");
  const answer: ResearchAnswers = {};
  for (const item of definition.items) {
    const value = source[item.id];
    if (value === undefined || value === null || value === "") {
      if (complete && item.required) throw Error(`Falta responder ${item.id}.`);
      answer[item.id] = null;
      continue;
    }
    const fail = () => {
      throw Error(`Respuesta fuera de la configuración de ${item.id}.`);
    };
    if (item.type === "open") {
      if (typeof value !== "string" || value.length > 8000) fail();
      answer[item.id] = value as string;
    } else if (["numeric", "semantic"].includes(item.type)) {
      if (
        typeof value !== "number" ||
        !Number.isFinite(value) ||
        !item.range ||
        value < item.range.min ||
        value > item.range.max ||
        Math.abs(
          (value - item.range.min) / item.range.step -
            Math.round((value - item.range.min) / item.range.step),
        ) > 1e-7
      )
        fail();
      answer[item.id] = value as number;
    } else if (item.type === "likert") {
      if (
        typeof value !== "number" ||
        !item.options.some((o) => o.value === value)
      )
        fail();
      answer[item.id] = value as number;
    } else if (item.type === "multiple" || item.type === "ranking") {
      if (
        !Array.isArray(value) ||
        value.some(
          (id) =>
            typeof id !== "string" || !item.options.some((o) => o.id === id),
        ) ||
        new Set(value).size !== value.length ||
        value.length === 0 ||
        (item.type === "ranking" && value.length !== item.options.length)
      )
        fail();
      answer[item.id] = value as string[];
    } else {
      if (
        typeof value !== "string" ||
        !item.options.some((o) => o.id === value)
      )
        fail();
      answer[item.id] = value as string;
    }
  }
  return answer;
}
export function itemRange(item: ResearchItem): [number, number] | null {
  if (item.scoring === "none") return null;
  if (item.scoring === "objective") return [0, 1];
  if (item.scoring === "rubric") {
    const values = Object.values(item.scores ?? {});
    return [Math.min(...values), Math.max(...values)];
  }
  if (item.type === "likert") {
    const values = item.options.map((o) => o.value!);
    return [Math.min(...values), Math.max(...values)];
  }
  return item.range ? [item.range.min, item.range.max] : null;
}
export function scoreResearchItem(
  item: ResearchItem,
  value: ResearchAnswer,
): number | null {
  if (value === null || item.scoring === "none") return null;
  if (item.scoring === "objective") {
    const selected = Array.isArray(value) ? value : [String(value)],
      correct = item.correct ?? [];
    if (item.type === "multiple" && item.multipleMethod === "proportion")
      return Math.max(
        0,
        (selected.filter((v) => correct.includes(v)).length -
          selected.filter((v) => !correct.includes(v)).length) /
          correct.length,
      );
    return selected.length === correct.length &&
      selected.every((v) => correct.includes(v))
      ? 1
      : 0;
  }
  if (item.scoring === "rubric") return item.scores?.[String(value)] ?? null;
  const n = Number(value),
    range = itemRange(item)!;
  return item.reverse ? range[0] + range[1] - n : n;
}
export function scoreResearchDimensions(
  definition: InstrumentDefinition,
  adjusted: Record<string, number | null>,
) {
  const dimensions = definition.dimensions.map((d) => {
    const contains = (id: string): boolean =>
      id === d.id ||
      Boolean(
        definition.dimensions.find((v) => v.id === id)?.parent &&
        contains(definition.dimensions.find((v) => v.id === id)!.parent!),
      );
    const items = definition.items.filter(
        (i) => contains(i.dimension) && i.scoring !== "none",
      ),
      observed = items.filter((i) => adjusted[i.id] !== null),
      enough =
        items.length > 0 &&
        (observed.length / items.length) * 100 >=
          definition.scoring.minimumAnsweredPercent &&
        (definition.scoring.missing !== "complete" ||
          observed.length === items.length);
    let value: number | null = null;
    if (enough) {
      const sum = observed.reduce((s, i) => s + adjusted[i.id]!, 0);
      switch (definition.scoring.aggregation) {
        case "sum":
          value = sum;
          break;
        case "mean":
          value = sum / observed.length;
          break;
        case "weighted_mean":
          value =
            observed.reduce((s, i) => s + adjusted[i.id]! * i.weight, 0) /
            observed.reduce((s, i) => s + i.weight, 0);
          break;
        case "percentage": {
          const ranged = observed.map((i) => ({
            v: adjusted[i.id]!,
            range: itemRange(i)!,
            weight: i.weight,
          }));
          const denominator = ranged.reduce(
            (s, i) => s + (i.range[1] - i.range[0]) * i.weight,
            0,
          );
          value = denominator
            ? (ranged.reduce((s, i) => s + (i.v - i.range[0]) * i.weight, 0) /
                denominator) *
              100
            : null;
        }
      }
    }
    return {
      id: d.id,
      name: d.name,
      n: observed.length,
      total: items.length,
      value,
      missing: items.length - observed.length,
      reason: enough
        ? value === null
          ? "Rango sin variabilidad de puntuación."
          : null
        : "No se cumplen las reglas de datos faltantes para esta dimensión.",
    };
  });
  return dimensions;
}
export function scoreResearch(
  definition: InstrumentDefinition,
  input: unknown,
) {
  if (definition.scoringAlgorithm !== SCORING_ALGORITHM)
    throw Error(
      "La versión requiere un motor de calificación que no está disponible.",
    );
  const answers = validateResearchAnswers(definition, input, true),
    adjusted = Object.fromEntries(
      definition.items.map((i) => [i.id, scoreResearchItem(i, answers[i.id])]),
    );
  const dimensions = scoreResearchDimensions(definition, adjusted);
  return {
    algorithm: SCORING_ALGORITHM,
    schemaVersion: definition.schemaVersion,
    adjusted,
    dimensions,
    answered: Object.values(answers).filter((v) => v !== null).length,
    total: definition.items.length,
    interpretations:
      definition.interpretationApproval.length >= 30
        ? definition.interpretations
            .filter((r) => {
              const d = dimensions.find((d) => d.id === r.dimension);
              return (
                d?.value !== null &&
                d?.value !== undefined &&
                d.value >= r.min &&
                d.value <= r.max
              );
            })
            .map((r) => ({ dimension: r.dimension, text: r.text }))
        : [],
  };
}
export type ResearchScore = ReturnType<typeof scoreResearch>;
