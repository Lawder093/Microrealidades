import { z } from "zod";
import { modulePlan, requestedSources } from "./program";
const id = z
  .string()
  .regex(/^[a-z][a-z0-9_-]{0,79}$/)
  .refine(
    (v) => !["constructor", "prototype", "__proto__"].includes(v),
    "Identificador reservado",
  );
const text = (max = 6000) => z.string().trim().min(1).max(max);
export const communityId = z.enum(["ronda", "manada", "tropa", "clan"]);
export const answer = z.union([
  z.string().max(80),
  z.array(z.string().max(80)).max(30),
  z.record(z.string().max(80), z.string().max(80)),
]);
export const citation = z.object({ sourceId: id, locator: text(500) }).strict();
export const question = z
  .object({
    id,
    type: z.enum(["single", "multiple", "order", "matching"]),
    prompt: text(),
    options: z
      .array(z.object({ id, label: text(1500) }).strict())
      .min(2)
      .max(30),
    stems: z
      .array(z.object({ id, label: text(1500) }).strict())
      .max(30)
      .default([]),
    correct: answer,
    feedback: z.object({ correct: text(), revise: text() }).strict(),
    references: z.array(citation).min(1).max(10),
  })
  .strict()
  .superRefine((q, c) => {
    const opts = q.options.map((o) => o.id);
    if (new Set(opts).size !== opts.length)
      c.addIssue({ code: "custom", message: "Opciones repetidas" });
    const a = q.correct;
    if (q.type === "single" && (typeof a !== "string" || !opts.includes(a)))
      c.addIssue({ code: "custom", message: "Clave de opción única inválida" });
    if (
      ["multiple", "order"].includes(q.type) &&
      (!Array.isArray(a) ||
        !a.length ||
        a.some((v) => !opts.includes(v)) ||
        new Set(a).size !== a.length ||
        (q.type === "order" && a.length !== opts.length))
    )
      c.addIssue({ code: "custom", message: "Clave de lista inválida" });
    if (
      q.type === "matching" &&
      (typeof a !== "object" ||
        Array.isArray(a) ||
        q.stems.length < 2 ||
        new Set(q.stems.map((s) => s.id)).size !== q.stems.length ||
        Object.keys(a).length !== q.stems.length ||
        q.stems.some(
          (s) =>
            !Object.hasOwn(a, s.id) ||
            !opts.includes((a as Record<string, string>)[s.id]),
        ))
    )
      c.addIssue({ code: "custom", message: "Asociaciones incompletas" });
  });
export const courseDefinition = z
  .object({
    schemaVersion: z.literal(1),
    version: z.string().regex(/^\d+\.\d+\.\d+$/),
    title: text(250),
    sourceFile: z.literal("AEC_Induccion_Escultismo_Critico_Prototipo.html"),
    sourceSha256: z.string().regex(/^[a-f0-9]{64}$/),
    reviewStatus: z.literal("reviewed"),
    reviewNote: text(5000).min(30),
    sources: z
      .array(
        z
          .object({
            id,
            title: text(600),
            authors: text(600),
            locator: text(1000),
            distribution: z.enum([
              "reference_only",
              "excerpt_authorized",
              "own_material",
            ]),
          })
          .strict(),
      )
      .min(7)
      .max(30),
    communityAges: z
      .object({
        ronda: text(120),
        manada: text(120),
        tropa: text(120),
        clan: text(120),
      })
      .strict(),
    modules: z
      .array(
        z
          .object({
            id,
            community: communityId.nullable(),
            title: text(300),
            objective: text(),
            content: z
              .array(
                z
                  .object({
                    kind: z.enum([
                      "documented",
                      "institutional",
                      "aec_proposal",
                      "own_example",
                    ]),
                    text: text(12000),
                    references: z.array(citation).min(1),
                  })
                  .strict(),
              )
              .min(1)
              .max(20),
            questions: z.array(question).min(1).max(5),
          })
          .strict(),
      )
      .length(14),
    cases: z
      .array(
        z
          .object({
            community: communityId,
            title: text(300),
            prompt: text(12000),
            criteria: z
              .array(z.object({ id, label: text(1000) }).strict())
              .min(2)
              .max(10),
            references: z.array(citation).min(1),
          })
          .strict(),
      )
      .length(4),
  })
  .strict()
  .superRefine((d, c) => {
    const ids = d.modules.flatMap((m) => m.questions.map((q) => q.id));
    if (ids.length !== 50 || new Set(ids).size !== 50)
      c.addIssue({
        code: "custom",
        message: "Se requieren 50 reactivos con ID único",
      });
    modulePlan.forEach((p, i) => {
      const m = d.modules[i];
      if (
        !m ||
        m.id !== p.id ||
        m.community !== p.community ||
        m.questions.length !== p.count
      )
        c.addIssue({
          code: "custom",
          message:
            "La distribución y el orden deben ser 18 comunes + 8 por comunidad",
        });
    });
    if (new Set(d.cases.map((k) => k.community)).size !== 4)
      c.addIssue({ code: "custom", message: "Falta un caso por comunidad" });
    const sourceIds = d.sources.map((s) => s.id);
    if (
      new Set(sourceIds).size !== sourceIds.length ||
      requestedSources.some(([key]) => !sourceIds.includes(key))
    )
      c.addIssue({
        code: "custom",
        message: "Faltan las siete fuentes documentales requeridas",
      });
    for (const ref of [
      ...d.modules.flatMap((m) => [
        ...m.content.flatMap((t) => t.references),
        ...m.questions.flatMap((q) => q.references),
      ]),
      ...d.cases.flatMap((k) => k.references),
    ])
      if (!sourceIds.includes(ref.sourceId))
        c.addIssue({
          code: "custom",
          message: "Referencia sin fuente registrada",
        });
    for (const k of d.cases)
      if (new Set(k.criteria.map((v) => v.id)).size !== k.criteria.length)
        c.addIssue({ code: "custom", message: "Criterios de caso repetidos" });
  });
export type AecCourse = z.infer<typeof courseDefinition>;
export type AecQuestion = z.infer<typeof question>;
export type AecAnswer = z.infer<typeof answer>;
export function publicCourse(d: AecCourse) {
  return {
    schemaVersion: d.schemaVersion,
    title: d.title,
    version: d.version,
    sourceFile: d.sourceFile,
    sourceSha256: d.sourceSha256,
    sources: d.sources,
    communityAges: d.communityAges,
    cases: d.cases,
    modules: d.modules.map((m) => ({
      ...m,
      questions: m.questions.map((q) => ({
        id: q.id,
        type: q.type,
        prompt: q.prompt,
        options: q.options,
        stems: q.stems,
        references: q.references,
      })),
    })),
  };
}
export type PublicAecCourse = ReturnType<typeof publicCourse>;
export function answerIsCorrect(q: AecQuestion, value: AecAnswer) {
  if (q.type === "single")
    return typeof value === "string" && value === q.correct;
  if (q.type === "matching")
    return (
      !Array.isArray(value) &&
      typeof value === "object" &&
      Object.keys(value).length === q.stems.length &&
      q.stems.every(
        (s) => value[s.id] === (q.correct as Record<string, string>)[s.id],
      )
    );
  if (!Array.isArray(value)) return false;
  const expected = q.correct as string[];
  return (
    value.length === expected.length &&
    new Set(value).size === value.length &&
    (q.type === "order"
      ? value.every((v, i) => v === expected[i])
      : expected.every((v) => value.includes(v)))
  );
}
export function moduleUnlocked(
  d: AecCourse,
  mastered: string[],
  moduleId: string,
  selected: string[],
) {
  const lesson = d.modules.find((m) => m.id === moduleId);
  if (!lesson) return false;
  const common = d.modules.filter((m) => m.community === null);
  if (
    lesson.community &&
    (!common.every((m) => m.questions.every((q) => mastered.includes(q.id))) ||
      !selected.includes(lesson.community))
  )
    return false;
  const previous = d.modules.filter((m) => m.community === lesson.community),
    index = previous.findIndex((m) => m.id === moduleId);
  return previous
    .slice(0, index)
    .every((m) => m.questions.every((q) => mastered.includes(q.id)));
}
export const AEC_RULES = "aec-formative/1.0.0";
