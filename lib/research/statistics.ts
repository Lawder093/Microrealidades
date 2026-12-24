import { describe, alpha } from "@/lib/laboratory-statistics";
import {
  itemRange,
  scoreResearchItem,
  scoreResearchDimensions,
  validateResearchAnswers,
} from "@/lib/research/scoring";
import {
  expertCriteria,
  type InstrumentDefinition,
  type ResearchAnswers,
} from "@/lib/research/schema";

export const ANALYSIS_ALGORITHM = "micro-research-classical/1.0.0";
export type ResearchObservation = {
  sessionId: string;
  participantId: string;
  answers: ResearchAnswers;
  completedAt: string;
  durationSeconds: number | null;
  demographics?: Record<string, string>;
  presence?: Record<string, boolean>;
  excluded: boolean;
  exclusionReason?: string | null;
};
export function extendedDescribe(values: number[]) {
  const base = describe(values),
    n = values.length,
    mean = base.mean;
  if (mean === null)
    return {
      ...base,
      variance: null,
      min: null,
      max: null,
      skewness: null,
      kurtosisExcess: null,
    };
  const m2 = values.reduce((s, x) => s + (x - mean) ** 2, 0) / n,
    m3 = values.reduce((s, x) => s + (x - mean) ** 3, 0) / n,
    m4 = values.reduce((s, x) => s + (x - mean) ** 4, 0) / n;
  return {
    ...base,
    variance: base.sd === null ? null : base.sd ** 2,
    min: Math.min(...values),
    max: Math.max(...values),
    skewness:
      n >= 3 && m2 > 0
        ? ((Math.sqrt(n * (n - 1)) / (n - 2)) * m3) / m2 ** 1.5
        : null,
    kurtosisExcess:
      n >= 4 && m2 > 0
        ? ((n - 1) / ((n - 2) * (n - 3))) * ((n + 1) * (m4 / m2 ** 2 - 3) + 6)
        : null,
  };
}
export function pearson(a: number[], b: number[]) {
  if (a.length !== b.length || a.length < 3) return null;
  const ma = describe(a).mean!,
    mb = describe(b).mean!;
  const aa = a.reduce((s, v) => s + (v - ma) ** 2, 0),
    bb = b.reduce((s, v) => s + (v - mb) ** 2, 0);
  return aa && bb
    ? a.reduce((s, v, i) => s + (v - ma) * (b[i] - mb), 0) / Math.sqrt(aa * bb)
    : null;
}
export function kr20(matrix: number[][]) {
  const n = matrix.length,
    k = matrix[0]?.length ?? 0;
  if (
    n < 3 ||
    k < 2 ||
    matrix.some(
      (row) => row.length !== k || row.some((v) => v !== 0 && v !== 1),
    )
  )
    return null;
  const totals = matrix.map((row) => row.reduce((s, v) => s + v, 0)),
    summary = extendedDescribe(totals),
    populationVariance =
      summary.variance === null ? null : (summary.variance * (n - 1)) / n;
  if (!populationVariance) return null;
  return (
    (k / (k - 1)) *
    (1 -
      matrix[0].reduce((sum, _, j) => {
        const p = matrix.reduce((s, row) => s + row[j], 0) / n;
        return sum + p * (1 - p);
      }, 0) /
        populationVariance)
  );
}
function histogram(values: number[]) {
  const summary = extendedDescribe(values);
  if (summary.min === null || summary.max === null) return [];
  if (summary.min === summary.max)
    return [{ from: summary.min, to: summary.max, count: values.length }];
  const width = (summary.max - summary.min) / 10;
  return Array.from({ length: 10 }, (_, j) => ({
    from: summary.min! + j * width,
    to: summary.min! + (j + 1) * width,
    count: values.filter(
      (v) =>
        v >= summary.min! + j * width &&
        (j === 9 ? v <= summary.max! : v < summary.min! + (j + 1) * width),
    ).length,
  }));
}
function discrimination(matrix: number[][], column: number) {
  const n = matrix.length,
    g = Math.floor(n * 0.27);
  if (g < 3)
    return {
      value: null,
      n,
      reason:
        "Se necesitan al menos tres casos en cada grupo extremo del 27 %.",
    };
  const ranked = matrix
    .map((row) => ({
      rest: row.reduce((s, v, j) => s + (j === column ? 0 : v), 0),
      value: row[column],
    }))
    .sort((a, b) => a.rest - b.rest);
  if (
    ranked[g - 1].rest === ranked[g].rest ||
    ranked[n - g - 1].rest === ranked[n - g].rest ||
    ranked[g - 1].rest === ranked[n - g].rest
  )
    return {
      value: null,
      n,
      reason:
        "Empates en los límites de los grupos; no se divide arbitrariamente a los participantes.",
    };
  return {
    value:
      describe(ranked.slice(n - g).map((v) => v.value)).mean! -
      describe(ranked.slice(0, g).map((v) => v.value)).mean!,
    n,
    groupSize: g,
    reason: null,
  };
}

export function analyzeResearch(
  definition: InstrumentDefinition,
  observations: ResearchObservation[],
  scope: { campaignId: string; versionId: string; definitionHash: string },
) {
  if (observations.length > 2000)
    throw Error(
      "El análisis interactivo admite hasta 2,000 protocolos. Reduce el periodo o utiliza exportaciones por lotes.",
    );
  const included = observations.filter((row) => !row.excluded),
    rows = included.map((row) =>
      validateResearchAnswers(definition, row.answers, false),
    ),
    adjusted = rows.map((row) =>
      definition.items.map((item) => scoreResearchItem(item, row[item.id])),
    );
  const configured = adjusted.map((row) =>
    scoreResearchDimensions(
      definition,
      Object.fromEntries(definition.items.map((item, j) => [item.id, row[j]])),
    ),
  );
  const dimensions = definition.dimensions.map((d) => {
    const contains = (id: string): boolean =>
      id === d.id ||
      Boolean(
        definition.dimensions.find((v) => v.id === id)?.parent &&
        contains(definition.dimensions.find((v) => v.id === id)!.parent!),
      );
    const indices = definition.items.flatMap((item, j) =>
        contains(item.dimension) && item.scoring !== "none" ? [j] : [],
      ),
      matrix = adjusted
        .map((row) => indices.map((j) => row[j]))
        .filter((row): row is number[] => row.every((v) => v !== null));
    const families = new Set(indices.map((j) => definition.items[j].scoring)),
      coherent =
        families.size === 1 &&
        indices.every((j) => definition.items[j].type !== "ranking"),
      totals = coherent
        ? matrix.map((row) => row.reduce((s, v) => s + v, 0))
        : [];
    const internalConsistency = coherent ? alpha(matrix) : null,
      binary =
        coherent &&
        indices.every((j) => definition.items[j].scoring === "objective")
          ? kr20(matrix)
          : null;
    return {
      id: d.id,
      name: d.name,
      items: indices.length,
      n: matrix.length,
      omitted: rows.length - matrix.length,
      summary: extendedDescribe(
        configured.flatMap((scores) => {
          const value = scores.find((s) => s.id === d.id)?.value;
          return value === null || value === undefined ? [] : [value];
        }),
      ),
      rawSumSummary: extendedDescribe(totals),
      histogram: histogram(
        configured.flatMap((scores) => {
          const value = scores.find((s) => s.id === d.id)?.value;
          return value === null || value === undefined ? [] : [value];
        }),
      ),
      alpha: internalConsistency,
      kr20: binary,
      reliabilityNote: !coherent
        ? "Tipos de puntuación distintos: no se estima una consistencia conjunta."
        : indices.length < 2
          ? "Se requieren al menos dos reactivos."
          : matrix.length < 3
            ? "Se requieren al menos tres casos completos; una muestra pequeña sigue siendo inestable."
            : internalConsistency === null
              ? "La suma no tiene varianza; el coeficiente no es estimable."
              : "Alfa exploratorio con puntuaciones ajustadas sin ponderaciones. No acredita unidimensionalidad ni validez.",
      itemStats: indices.map((index, column) => {
        const item = definition.items[index],
          observed = adjusted.flatMap((row) =>
            row[index] === null ? [] : [row[index]!],
          ),
          range = itemRange(item)!,
          rest = matrix.map((row) =>
            row.reduce((s, v, j) => s + (j === column ? 0 : v), 0),
          ),
          values = matrix.map((row) => row[column]),
          objective = item.scoring === "objective";
        const frequencies = (
          item.type === "likert"
            ? item.options.map((o) => o.value!)
            : ["numeric", "semantic"].includes(item.type)
              ? [
                  ...new Set(
                    rows
                      .map((r) => r[item.id])
                      .filter((v) => typeof v === "number"),
                  ),
                ].sort((a, b) => Number(a) - Number(b))
              : item.options.map((o) => o.id)
        ).map((value) => {
          const count = rows.filter((row) =>
            Array.isArray(row[item.id])
              ? (row[item.id] as string[]).includes(String(value))
              : row[item.id] === value,
          ).length;
          return {
            value,
            count,
            percent: observed.length ? (count / observed.length) * 100 : null,
          };
        });
        return {
          id: item.id,
          prompt: item.prompt,
          reverse: item.reverse,
          ...extendedDescribe(observed),
          missing: rows.length - observed.length,
          difficulty:
            objective && observed.length ? describe(observed).mean : null,
          correctedItemTotal:
            coherent && indices.length >= 2 ? pearson(values, rest) : null,
          correlationN: matrix.length,
          alphaIfDeleted:
            coherent && indices.length > 2
              ? alpha(matrix.map((row) => row.filter((_, j) => j !== column)))
              : null,
          discrimination:
            objective && coherent
              ? discrimination(matrix, column)
              : {
                  value: null,
                  n: matrix.length,
                  reason:
                    "Se aplica a reactivos objetivos en dimensiones homogéneas.",
                },
          floorPercent: observed.length
            ? (observed.filter((v) => v === range[0]).length /
                observed.length) *
              100
            : null,
          ceilingPercent: observed.length
            ? (observed.filter((v) => v === range[1]).length /
                observed.length) *
              100
            : null,
          frequencies,
          distractors: objective
            ? item.options.map((option) => {
                const count = rows.filter((row) =>
                  Array.isArray(row[item.id])
                    ? (row[item.id] as string[]).includes(option.id)
                    : row[item.id] === option.id,
                ).length;
                return {
                  id: option.id,
                  label: option.label,
                  correct: item.correct?.includes(option.id) ?? false,
                  count,
                  percent: observed.length
                    ? (count / observed.length) * 100
                    : null,
                };
              })
            : [],
        };
      }),
      correlationMatrix: indices.map((a) =>
        indices.map((b) => {
          const pairs = adjusted.filter(
            (row) => row[a] !== null && row[b] !== null,
          );
          return {
            a: definition.items[a].id,
            b: definition.items[b].id,
            n: pairs.length,
            r: pearson(
              pairs.map((r) => r[a]!),
              pairs.map((r) => r[b]!),
            ),
          };
        }),
      ),
    };
  });
  const patterns = rows.map((row) =>
      JSON.stringify(definition.items.map((item) => row[item.id])),
    ),
    durations = included.flatMap((row) =>
      row.durationSeconds === null ? [] : [row.durationSeconds],
    );
  return {
    algorithm: ANALYSIS_ALGORITHM,
    scope,
    nReceived: observations.length,
    nIncluded: included.length,
    nExcluded: observations.length - included.length,
    excludedSessions: observations
      .filter((r) => r.excluded)
      .map((r) => ({
        sessionId: r.sessionId,
        reason: r.exclusionReason ?? "Decisión documentada",
      })),
    sessionIds: included.map((r) => r.sessionId),
    sample: [
      ...new Set(included.flatMap((r) => Object.keys(r.demographics ?? {}))),
    ]
      .sort()
      .map((key) => ({
        variable: key,
        n: included.length,
        missing: included.filter((r) => !r.demographics?.[key]).length,
        frequencies: [
          ...new Set(
            included.flatMap((r) =>
              r.demographics?.[key] ? [r.demographics[key]] : [],
            ),
          ),
        ]
          .sort()
          .map((value) => ({
            value,
            count: included.filter((r) => r.demographics?.[key] === value)
              .length,
          })),
      })),
    missing: definition.items.map((item) => ({
      id: item.id,
      count:
        item.type === "open"
          ? included.every(
              (row) =>
                row.presence !== undefined ||
                Object.hasOwn(row.answers, item.id),
            )
            ? included.filter((row) =>
                row.presence
                  ? row.presence[item.id] !== true
                  : row.answers[item.id] === null ||
                    row.answers[item.id] === "",
              ).length
            : null
          : rows.filter((row) => row[item.id] === null).length,
      denominator: rows.length,
    })),
    dimensions,
    durationSeconds: extendedDescribe(durations),
    quality: {
      repeatedPatterns: patterns.length - new Set(patterns).size,
      unusuallyFast:
        definition.estimatedMinutes === null
          ? null
          : included
              .filter(
                (row) =>
                  row.durationSeconds !== null &&
                  row.durationSeconds < definition.estimatedMinutes! * 60 * 0.1,
              )
              .map((row) => row.sessionId),
      rule: "Tiempo inferior al 10 % de la duración estimada: señal descriptiva para revisión, sin exclusión automática.",
    },
    extensions: {
      omega: {
        available: false,
        reason: "Requiere un modelo factorial apropiado estimado y verificado.",
      },
      factorAnalysis: {
        available: false,
        reason:
          "AFE, AFC, análisis paralelo y correlaciones policóricas/tetracóricas no están implementados.",
      },
      irt: {
        available: false,
        reason:
          "TRI, Rasch, DIF e invarianza requieren motores y diseños específicos.",
      },
      testRetest: {
        available: false,
        reason:
          "No se infieren pares entre campañas sin un diseño y un vínculo legítimo autorizados.",
      },
    },
    warnings: [
      "Resultados exploratorios de una campaña y versión. No son baremos, diagnósticos ni una certificación de validez.",
      "Casos completos por dimensión para confiabilidad y correlación ítem-resto. No se imputan datos faltantes.",
      "Las correlaciones de la matriz utilizan pares disponibles; la matriz puede no ser definida positiva y no es una matriz policórica.",
      "Alfa y KR-20 evalúan consistencia interna bajo sus supuestos; una cifra alta no prueba unidimensionalidad, estabilidad temporal ni ausencia de sesgos.",
      "Alfa sin un reactivo usa los mismos casos completos; no es una recomendación automática de eliminación.",
      "La dificultad es proporción de acierto o crédito definido para el reactivo, sin puntos de corte clínicos.",
      "Las frecuencias son respuestas originales. Los porcentajes de selección múltiple pueden sumar más de 100 %.",
      "No se excluyen patrones repetidos o respuestas rápidas automáticamente. No demuestran que una persona haya participado varias veces.",
      "La media, varianza, asimetría y curtosis de categorías ordinales son resúmenes numéricos exploratorios. Asimetría Fisher-Pearson corregida; curtosis de exceso de Fisher corregida.",
    ],
  };
}
export type ResearchAnalysis = ReturnType<typeof analyzeResearch>;

export function summarizeExpertReviews(
  reviews: Array<{
    reviewer_id: string;
    revision: number;
    status?: string;
    ratings: Record<string, Record<string, number>>;
  }>,
  itemIds: string[],
) {
  const latest = new Map<string, (typeof reviews)[number]>();
  for (const r of reviews.filter((r) => r.status !== "draft"))
    if (
      !latest.has(r.reviewer_id) ||
      latest.get(r.reviewer_id)!.revision < r.revision
    )
      latest.set(r.reviewer_id, r);
  return itemIds.map((id) => ({
    id,
    criteria: expertCriteria.map((criterion) => {
      const values = [...latest.values()].flatMap((r) => {
        const v = r.ratings[id]?.[criterion];
        return Number.isInteger(v) && v >= 1 && v <= 5 ? [v] : [];
      });
      const n = values.length,
        counts = [1, 2, 3, 4, 5].map(
          (v) => values.filter((x) => x === v).length,
        );
      return {
        criterion,
        n,
        aikenV: n >= 3 ? values.reduce((s, v) => s + v - 1, 0) / (n * 4) : null,
        exactAgreement:
          n >= 2
            ? counts.reduce((s, c) => s + (c * (c - 1)) / 2, 0) /
              ((n * (n - 1)) / 2)
            : null,
        note:
          n < 3
            ? "Se requieren al menos tres especialistas con la misma escala 1–5."
            : "V de Aiken descriptiva; acuerdo exacto sin corrección por azar. Sin intervalos de confianza ni decisiones automáticas.",
      };
    }),
  }));
}
