import { z } from "zod";

export const RESEARCH_SCHEMA_VERSION = 1;
export const itemTypes = [
  "likert",
  "single",
  "binary",
  "multiple",
  "semantic",
  "numeric",
  "ranking",
  "case",
  "situational",
  "open",
  "vignette",
  "image",
] as const;
export const itemTypeLabels: Record<(typeof itemTypes)[number], string> = {
  likert: "Escala Likert",
  single: "Selección única",
  binary: "Dicotómica",
  multiple: "Selección múltiple",
  semantic: "Diferencial semántico",
  numeric: "Escala numérica",
  ranking: "Ordenamiento",
  case: "Caso situacional",
  situational: "Juicio situacional",
  open: "Respuesta abierta",
  vignette: "Viñeta profesional",
  image: "Reactivo con imagen",
};
export const stageLabels = {
  theory: "Fundamentación teórica",
  construct: "Definición del constructo",
  operationalization: "Operacionalización",
  dimensions: "Construcción de dimensiones",
  items: "Elaboración de reactivos",
  expert_review: "Revisión por expertos",
  pilot: "Pilotaje",
  analysis: "Análisis",
  modification: "Modificación",
  reapplication: "Nueva aplicación",
  evidence: "Integración de evidencias",
  adequacy: "Adecuación para usos específicos",
  published: "Publicación controlada",
  retired: "Retirado",
} as const;
const text = (max = 5000) => z.string().trim().max(max);
const identifier = z.string().regex(/^[a-zA-Z][a-zA-Z0-9_-]{0,79}$/);
const number = z.number().finite().min(-1e6).max(1e6);
const option = z
  .object({
    id: identifier,
    label: text(1500).min(1),
    value: number.optional(),
  })
  .strict();
export const researchItem = z
  .object({
    id: identifier,
    prompt: text(6000).min(1),
    type: z.enum(itemTypes),
    construct: text(500),
    dimension: identifier,
    indicator: text(1000),
    block: identifier.default("main"),
    required: z.boolean(),
    options: z.array(option).max(30),
    range: z
      .object({
        min: number,
        max: number,
        step: z.number().finite().positive().max(1000),
        left: text(200),
        right: text(200),
      })
      .strict()
      .optional(),
    reverse: z.boolean(),
    weight: z.number().finite().positive().max(100),
    correct: z.array(identifier).max(30).optional(),
    scores: z.record(z.string(), number).optional(),
    scoring: z.enum(["scale", "objective", "rubric", "none"]),
    multipleMethod: z.enum(["exact", "proportion"]).default("exact"),
    imageId: z.string().uuid().optional(),
    imageAlt: text(500).optional(),
    author: text(250),
    references: z.array(text(1000)).max(30),
    notes: text(5000),
    state: z.enum([
      "draft",
      "review",
      "pilot_approved",
      "needs_changes",
      "retired",
    ]),
    bankVersionId: z.string().uuid().optional(),
  })
  .strict()
  .superRefine((item, ctx) => {
    const fail = (message: string) =>
      ctx.addIssue({ code: "custom", message: `${item.id}: ${message}` });
    const ids = item.options.map((o) => o.id),
      numerical = ["likert", "semantic", "numeric"].includes(item.type),
      choice = [
        "single",
        "binary",
        "multiple",
        "case",
        "situational",
        "vignette",
        "image",
      ].includes(item.type);
    if (new Set(ids).size !== ids.length)
      fail("las alternativas deben tener identificadores distintos.");
    if (choice && item.options.length < 2)
      fail("incluye al menos dos alternativas.");
    if (item.type === "binary" && item.options.length !== 2)
      fail("la respuesta dicotómica requiere dos opciones.");
    if (
      item.type === "likert" &&
      (item.options.length < 2 ||
        item.options.some((o) => o.value === undefined) ||
        new Set(item.options.map((o) => o.value)).size !== item.options.length)
    )
      fail(
        "configura etiquetas y valores numéricos distintos en la escala Likert.",
      );
    if (
      ["semantic", "numeric"].includes(item.type) &&
      (!item.range ||
        item.range.max <= item.range.min ||
        (item.range.max - item.range.min) / item.range.step > 100)
    )
      fail("configura un rango creciente de hasta 100 pasos.");
    if (item.type === "semantic" && (!item.range?.left || !item.range?.right))
      fail("describe ambos extremos del diferencial.");
    if (
      item.type === "ranking" &&
      (item.options.length < 2 || item.scoring !== "none")
    )
      fail(
        "el ordenamiento es descriptivo: no se suma a escalas de consistencia interna.",
      );
    if (item.type === "open" && item.scoring !== "none")
      fail("las respuestas abiertas no se califican automáticamente.");
    if (item.reverse && (!numerical || item.scoring !== "scale"))
      fail("la inversión se aplica solo a escalas numéricas.");
    if (item.scoring === "scale" && !numerical)
      fail("selecciona calificación objetiva, rúbrica o sin puntuación.");
    if (
      item.scoring === "objective" &&
      (!choice ||
        !item.correct?.length ||
        item.correct.some((id) => !ids.includes(id)) ||
        (item.type !== "multiple" && item.correct.length !== 1))
    )
      fail("define una clave válida para las alternativas.");
    if (item.correct && new Set(item.correct).size !== item.correct.length)
      fail("la clave no puede repetir alternativas.");
    if (
      item.scoring === "rubric" &&
      (!choice ||
        item.type === "multiple" ||
        !item.scores ||
        ids.some((id) => item.scores?.[id] === undefined) ||
        Object.keys(item.scores).some((id) => !ids.includes(id)))
    )
      fail(
        "define la puntuación de cada alternativa; la rúbrica usa selección única.",
      );
    if (item.type === "image" && (!item.imageId || !item.imageAlt))
      fail("incorpora una imagen autorizada y su descripción accesible.");
    if (!numerical && item.range)
      fail("el rango solo corresponde a reactivos numéricos.");
  });
export type ResearchItem = z.infer<typeof researchItem>;

export const instrumentDefinition = z
  .object({
    schemaVersion: z.literal(1),
    scoringAlgorithm: z.literal("micro-research-declarative/1.0.0"),
    name: text(200).min(3),
    abbreviation: text(40),
    description: text(5000),
    authors: text(1500),
    area: text(160).min(2),
    construct: text(500).min(2),
    theory: text(15000),
    objective: text(5000),
    population: text(3000),
    context: text(3000),
    instructions: text(10000).min(1),
    limitations: text(10000),
    references: z.array(text(1500)).max(100),
    estimatedMinutes: z.number().int().min(1).max(240).nullable(),
    dimensions: z
      .array(
        z
          .object({
            id: identifier,
            name: text(200).min(1),
            parent: identifier.nullable(),
            description: text(3000),
          })
          .strict(),
      )
      .min(1)
      .max(40),
    blocks: z
      .array(
        z
          .object({
            id: identifier,
            name: text(200).min(1),
            instructions: text(3000),
          })
          .strict(),
      )
      .min(1)
      .max(30),
    items: z.array(researchItem).min(1).max(150),
    navigation: z
      .object({
        back: z.boolean(),
        skipOptional: z.boolean(),
        randomizeItems: z.boolean(),
        randomizeOptions: z.boolean(),
        timeLimitMinutes: z.number().int().min(1).max(240).nullable(),
      })
      .strict(),
    scoring: z
      .object({
        aggregation: z.enum(["sum", "mean", "weighted_mean", "percentage"]),
        missing: z.enum(["complete", "available"]),
        minimumAnsweredPercent: z.number().min(1).max(100),
      })
      .strict(),
    interpretations: z
      .array(
        z
          .object({
            dimension: identifier,
            min: number,
            max: number,
            text: text(3000).min(1),
          })
          .strict(),
      )
      .max(50),
    interpretationApproval: text(3000),
    origin: z
      .object({
        system: z.literal("microtalento"),
        testId: text(120),
        copiedAt: z.string().datetime(),
      })
      .strict()
      .optional(),
  })
  .strict()
  .superRefine((definition, ctx) => {
    const fail = (message: string) => ctx.addIssue({ code: "custom", message });
    const dimensionIds = definition.dimensions.map((d) => d.id),
      blockIds = definition.blocks.map((b) => b.id);
    if (
      new Set(dimensionIds).size !== dimensionIds.length ||
      new Set(blockIds).size !== blockIds.length ||
      new Set(definition.items.map((i) => i.id)).size !==
        definition.items.length
    )
      fail(
        "Los identificadores de dimensiones, bloques y reactivos deben ser únicos.",
      );
    for (const d of definition.dimensions) {
      let parent = d.parent;
      const seen = new Set([d.id]);
      while (parent) {
        if (seen.has(parent) || !dimensionIds.includes(parent)) {
          fail(
            "La jerarquía de dimensiones contiene un ciclo o una referencia inexistente.",
          );
          break;
        }
        seen.add(parent);
        parent =
          definition.dimensions.find((d) => d.id === parent)?.parent ?? null;
      }
    }
    for (const i of definition.items) {
      if (!dimensionIds.includes(i.dimension) || !blockIds.includes(i.block))
        fail(`${i.id}: dimensión o bloque inexistente.`);
    }
    if (
      definition.interpretations.length &&
      definition.interpretationApproval.length < 30
    )
      fail(
        "Documenta la autorización de las reglas interpretativas; no se asumen aprobadas.",
      );
    for (const rule of definition.interpretations)
      if (!dimensionIds.includes(rule.dimension) || rule.max < rule.min)
        fail("Revisa el ámbito y rango de las interpretaciones.");
  });
export type InstrumentDefinition = z.infer<typeof instrumentDefinition>;
export type ResearchAnswer = string | number | string[] | null;
export type ResearchAnswers = Record<string, ResearchAnswer>;

export const consentDefinition = z
  .object({
    title: text(200).min(3),
    responsible: text(500).min(3),
    contact: text(500).min(5),
    purpose: text(5000).min(20),
    procedure: text(5000).min(20),
    risks: text(5000).min(10),
    voluntary: text(5000).min(20),
    dataUse: text(5000).min(20),
    withdrawal: text(5000).min(20),
    retention: text(3000).min(10),
    ethicsReference: text(2000).min(5),
  })
  .strict();
export type ResearchConsent = z.infer<typeof consentDefinition>;
export const demographicKeys = [
  "age_band",
  "occupation",
  "education",
  "experience_band",
  "region",
  "gender",
] as const;
export const campaignDefinition = z
  .object({
    name: text(200).min(3),
    objective: text(6000).min(10),
    population: text(3000).min(3),
    modality: z.enum(["open", "private", "invitation"]),
    versionIds: z.array(z.string().uuid()).min(1).max(8),
    consentVersionId: z.string().uuid(),
    opensAt: z.string().datetime(),
    closesAt: z.string().datetime(),
    target: z.number().int().min(1).max(100000),
    retentionDays: z.number().int().min(1).max(3650),
    feedback: z.enum(["none", "authorized"]),
    synthetic: z.boolean(),
    demographics: z
      .array(
        z
          .object({
            key: z.enum(demographicKeys),
            label: text(200).min(1),
            options: z.array(text(160).min(1)).min(2).max(25),
          })
          .strict(),
      )
      .max(6),
  })
  .strict()
  .superRefine((v, c) => {
    if (new Date(v.closesAt) <= new Date(v.opensAt))
      c.addIssue({
        code: "custom",
        message: "El cierre debe ser posterior a la apertura.",
      });
    if (
      new Set(v.versionIds).size !== v.versionIds.length ||
      new Set(v.demographics.map((d) => d.key)).size !== v.demographics.length
    )
      c.addIssue({
        code: "custom",
        message: "No repitas versiones ni variables demográficas.",
      });
  });
export type ResearchCampaignDefinition = z.infer<typeof campaignDefinition>;
export const expertCriteria = [
  "clarity",
  "pertinence",
  "coherence",
  "relevance",
  "sufficiency",
  "representativeness",
  "culturalFit",
  "biasAwareness",
] as const;
export const expertCriteriaLabels: Record<
  (typeof expertCriteria)[number],
  string
> = {
  clarity: "Claridad",
  pertinence: "Pertinencia",
  coherence: "Coherencia",
  relevance: "Relevancia",
  sufficiency: "Suficiencia",
  representativeness: "Representatividad",
  culturalFit: "Adecuación cultural",
  biasAwareness: "Ausencia de sesgos identificados",
};

export function emptyInstrument(
  name = "Nuevo instrumento experimental",
): InstrumentDefinition {
  return {
    schemaVersion: 1,
    scoringAlgorithm: "micro-research-declarative/1.0.0",
    name,
    abbreviation: "",
    description: "",
    authors: "",
    area: "Evaluación psicológica",
    construct: "Constructo en desarrollo",
    theory: "",
    objective: "",
    population: "",
    context: "",
    instructions:
      "Lee cada enunciado y elige la opción que represente tu respuesta.",
    limitations:
      "Instrumento experimental, sin evidencia de adecuación para decisiones clínicas o laborales.",
    references: [],
    estimatedMinutes: null,
    dimensions: [
      {
        id: "general",
        name: "Dimensión general",
        parent: null,
        description: "",
      },
    ],
    blocks: [{ id: "main", name: "Reactivos", instructions: "" }],
    items: [newResearchItem("item_1")],
    navigation: {
      back: true,
      skipOptional: true,
      randomizeItems: false,
      randomizeOptions: false,
      timeLimitMinutes: null,
    },
    scoring: {
      aggregation: "mean",
      missing: "complete",
      minimumAnsweredPercent: 100,
    },
    interpretations: [],
    interpretationApproval: "",
  };
}
export function newResearchItem(
  id: string,
  dimension = "general",
): ResearchItem {
  return {
    id,
    prompt: "Nuevo enunciado",
    type: "likert",
    construct: "",
    dimension,
    indicator: "",
    block: "main",
    required: true,
    options: [
      { id: "r1", label: "Totalmente en desacuerdo", value: 1 },
      { id: "r2", label: "En desacuerdo", value: 2 },
      { id: "r3", label: "Ni de acuerdo ni en desacuerdo", value: 3 },
      { id: "r4", label: "De acuerdo", value: 4 },
      { id: "r5", label: "Totalmente de acuerdo", value: 5 },
    ],
    reverse: false,
    weight: 1,
    scoring: "scale",
    multipleMethod: "exact",
    author: "",
    references: [],
    notes: "",
    state: "draft",
  };
}

/** DTO público: lista positiva, nunca enviar claves, rúbricas, inversiones o fórmulas. */
export function publicInstrument(definition: InstrumentDefinition) {
  return {
    schemaVersion: 1 as const,
    name: definition.name,
    description: definition.description,
    instructions: definition.instructions,
    objective: definition.objective,
    population: definition.population,
    limitations: definition.limitations,
    estimatedMinutes: definition.estimatedMinutes,
    navigation: { ...definition.navigation },
    blocks: definition.blocks.map((b) => ({ ...b })),
    items: definition.items.map((item) => ({
      id: item.id,
      prompt: item.prompt,
      type: item.type,
      block: item.block,
      required: item.required,
      options: item.options.map((o) => ({
        id: o.id,
        label: o.label,
        ...(item.type === "likert" ? { value: o.value } : {}),
      })),
      ...(item.range ? { range: { ...item.range } } : {}),
      ...(item.imageId
        ? { imageId: item.imageId, imageAlt: item.imageAlt }
        : {}),
    })),
  };
}
export type PublicResearchInstrument = ReturnType<typeof publicInstrument>;
