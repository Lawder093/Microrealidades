import { z } from "zod";
import {
  answer,
  answerIsCorrect,
  communityId,
  type AecCourse,
  type AecAnswer,
  type PublicAecCourse,
} from "./schema";
export const learnerName = z
  .string()
  .trim()
  .min(2, "Escribe tu nombre completo.")
  .max(160)
  .refine((v) => !/[\u0000-\u001f]/.test(v));
const uuid = z.string().uuid();
export const position = z
  .object({
    stage: z.enum(["lesson", "activity", "communities", "case", "complete"]),
    moduleId: z.string().max(80),
    itemId: z.string().max(80),
    community: communityId.nullable(),
  })
  .strict();
export const learningCommand = z.discriminatedUnion("action", [
  z.object({ action: z.literal("next"), requestKey: uuid }).strict(),
  z.object({ action: z.literal("back"), requestKey: uuid }).strict(),
  z.object({ action: z.literal("communities"), requestKey: uuid }).strict(),
  z
    .object({
      action: z.literal("select"),
      community: communityId,
      requestKey: uuid,
    })
    .strict(),
  z
    .object({
      action: z.literal("attempt"),
      itemId: z.string().max(80),
      response: answer,
      requestKey: uuid,
    })
    .strict(),
  z
    .object({
      action: z.literal("case.submit"),
      community: communityId,
      reflection: z.string().trim().min(40).max(6000),
      finalReflection: z.string().trim().max(3000),
      criteria: z.record(z.string().max(80), z.boolean()),
      requestKey: uuid,
    })
    .strict(),
]);
export type LearningCommand = z.infer<typeof learningCommand>;
export type LearningPosition = z.infer<typeof position>;
export type LearningCase = {
  id: string;
  community: z.infer<typeof communityId>;
  reflection: string;
  finalReflection: string;
  criteria: Record<string, boolean>;
  submittedAt: string;
  review?: string;
  reviewedAt?: string;
  reviewedBy?: string;
};
export type LearningRecord = {
  schemaVersion: 2;
  id: string;
  name: string;
  releaseId: string;
  version: string;
  revision: number;
  startedAt: string;
  completedAt: string | null;
  selected: Array<z.infer<typeof communityId>>;
  mastered: string[];
  completedModules: string[];
  attempts: Array<{
    id: string;
    itemId: string;
    response: AecAnswer;
    understood: boolean;
    at: string;
  }>;
  cases: LearningCase[];
  position: LearningPosition;
};
export type Grade = {
  understood: boolean;
  feedback: string;
  references: AecCourse["modules"][number]["questions"][number]["references"];
};
export type LearningTransport = {
  mode: "local" | "remote";
  course: PublicAecCourse;
  releaseId: string;
  record: LearningRecord | null;
  grade?: Grade;
  storageNotice: string;
};
export const localRecordSchema = z
  .object({
    schemaVersion: z.literal(2),
    id: uuid,
    name: learnerName,
    releaseId: z.string().max(180),
    version: z.string().max(40),
    revision: z.number().int().min(0),
    startedAt: z.string().datetime(),
    completedAt: z.string().datetime().nullable(),
    selected: z.array(communityId).max(4),
    mastered: z.array(z.string().max(80)).max(50),
    completedModules: z.array(z.string().max(80)).max(14),
    attempts: z
      .array(
        z
          .object({
            id: uuid,
            itemId: z.string().max(80),
            response: answer,
            understood: z.boolean(),
            at: z.string().datetime(),
          })
          .strict(),
      )
      .max(5000),
    cases: z
      .array(
        z
          .object({
            id: uuid,
            community: communityId,
            reflection: z.string().max(6000),
            finalReflection: z.string().max(3000),
            criteria: z.record(z.string().max(80), z.boolean()),
            submittedAt: z.string().datetime(),
            review: z.string().max(6000).optional(),
            reviewedAt: z.string().optional(),
            reviewedBy: z.string().optional(),
          })
          .strict(),
      )
      .max(100),
    position,
  })
  .strict();
type Course = AecCourse | PublicAecCourse;
export function commonComplete(course: Course, r: LearningRecord) {
  return course.modules
    .filter((m) => m.community === null)
    .every((m) => m.questions.every((q) => r.mastered.includes(q.id)));
}
export function routeComplete(
  course: Course,
  r: LearningRecord,
  community: string,
) {
  return (
    commonComplete(course, r) &&
    course.modules
      .filter((m) => m.community === community)
      .every((m) => m.questions.every((q) => r.mastered.includes(q.id)))
  );
}
export function completedModules(course: Course, r: LearningRecord) {
  return course.modules
    .filter((m) => m.questions.every((q) => r.mastered.includes(q.id)))
    .map((m) => m.id);
}
export function newLearningRecord(
  course: Course,
  releaseId: string,
  id: string,
  name: string,
  now: string,
): LearningRecord {
  return {
    schemaVersion: 2,
    id,
    name: learnerName.parse(name),
    releaseId,
    version: course.version,
    revision: 0,
    startedAt: now,
    completedAt: null,
    selected: [],
    mastered: [],
    completedModules: [],
    attempts: [],
    cases: [],
    position: {
      stage: "lesson",
      moduleId: course.modules[0].id,
      itemId: course.modules[0].questions[0].id,
      community: null,
    },
  };
}
function available(course: Course, r: LearningRecord, moduleId: string) {
  const m = course.modules.find((m) => m.id === moduleId);
  if (!m) return false;
  if (
    m.community &&
    (!r.selected.includes(m.community) || !commonComplete(course, r))
  )
    return false;
  const group = course.modules.filter((v) => v.community === m.community);
  return group
    .slice(0, group.indexOf(m))
    .every((v) => v.questions.every((q) => r.mastered.includes(q.id)));
}
export function gradeActivity(
  course: AecCourse,
  itemId: string,
  response: AecAnswer,
): Grade {
  const q = course.modules
    .flatMap((m) => m.questions)
    .find((q) => q.id === itemId);
  if (!q) throw Error("Esta actividad no pertenece a la versión del curso.");
  const ids = q.options.map((o) => o.id);
  let valid = false;
  if (q.type === "single")
    valid = typeof response === "string" && ids.includes(response);
  else if (q.type === "multiple" || q.type === "order")
    valid =
      Array.isArray(response) &&
      response.length > 0 &&
      new Set(response).size === response.length &&
      response.every((v) => ids.includes(v)) &&
      (q.type !== "order" || response.length === ids.length);
  else
    valid =
      typeof response === "object" &&
      !Array.isArray(response) &&
      Object.keys(response).length === q.stems.length &&
      q.stems.every(
        (s) => Object.hasOwn(response, s.id) && ids.includes(response[s.id]),
      );
  if (!valid) throw Error("Revisa las opciones antes de enviar la respuesta.");
  const understood = answerIsCorrect(q, response);
  return {
    understood,
    feedback: understood ? q.feedback.correct : q.feedback.revise,
    references: q.references,
  };
}
/** La persistencia remota ejecuta este mismo motor con el estado de la base; nunca con avance enviado por el navegador. */
export function applyLearning(
  course: Course,
  previous: LearningRecord,
  command: LearningCommand,
  now: string,
  grade?: Grade,
): LearningRecord {
  const r = structuredClone(previous),
    p = r.position,
    m = course.modules.find((m) => m.id === p.moduleId);
  const setLesson = (lesson: Course["modules"][number]) => {
    r.position = {
      stage: "lesson",
      moduleId: lesson.id,
      itemId: lesson.questions[0].id,
      community: lesson.community,
    };
  };
  if (command.action === "attempt") {
    const lesson = course.modules.find((m) =>
      m.questions.some((q) => q.id === command.itemId),
    );
    if (
      !lesson ||
      !available(course, r, lesson.id) ||
      p.stage !== "activity" ||
      p.itemId !== command.itemId ||
      !grade
    )
      throw Error("Completa primero las actividades anteriores.");
    if (r.attempts.some((a) => a.id === command.requestKey)) return r;
    r.attempts.push({
      id: command.requestKey,
      itemId: command.itemId,
      response: command.response,
      understood: grade.understood,
      at: now,
    });
    if (grade.understood && !r.mastered.includes(command.itemId))
      r.mastered.push(command.itemId);
  } else if (command.action === "select") {
    if (!commonComplete(course, r))
      throw Error(
        "Completa el tronco común, incluidas las cinco actividades de protección.",
      );
    if (!r.selected.includes(command.community))
      r.selected.push(command.community);
    setLesson(course.modules.find((m) => m.community === command.community)!);
  } else if (command.action === "case.submit") {
    if (
      !r.selected.includes(command.community) ||
      !routeComplete(course, r, command.community)
    )
      throw Error("Completa la especialización antes de enviar el caso.");
    const c = course.cases.find((c) => c.community === command.community)!;
    if (
      Object.keys(command.criteria).length !== c.criteria.length ||
      !c.criteria.every((k) => command.criteria[k.id] === true)
    )
      throw Error("Revisa los criterios de autoevaluación.");
    if (!r.cases.some((c) => c.id === command.requestKey))
      r.cases.push({
        id: command.requestKey,
        community: command.community,
        reflection: command.reflection,
        finalReflection: command.finalReflection,
        criteria: command.criteria,
        submittedAt: now,
      });
    r.completedAt ??= now;
    r.position = { ...p, community: command.community, stage: "complete" };
  } else if (command.action === "communities") {
    if (!commonComplete(course, r)) throw Error("Completa el tronco común.");
    r.position = { ...p, stage: "communities" };
  } else if (command.action === "next") {
    if (!m || !available(course, r, m.id))
      throw Error("Lección no disponible.");
    const group = course.modules.filter((v) => v.community === m.community),
      index = group.indexOf(m),
      qIndex = m.questions.findIndex((q) => q.id === p.itemId);
    if (p.stage === "lesson")
      r.position = {
        ...p,
        stage: "activity",
        itemId:
          m.questions.find((q) => !r.mastered.includes(q.id))?.id ??
          m.questions[0].id,
      };
    else if (p.stage === "activity") {
      if (!r.mastered.includes(p.itemId))
        throw Error("Revisa esta actividad antes de continuar.");
      if (qIndex < m.questions.length - 1)
        r.position = { ...p, itemId: m.questions[qIndex + 1].id };
      else if (index < group.length - 1) setLesson(group[index + 1]);
      else r.position = { ...p, stage: m.community ? "case" : "communities" };
    } else
      throw Error(
        "Selecciona una comunidad o completa el caso para continuar.",
      );
  } else if (command.action === "back") {
    if (!m) throw Error("No se encontró la lección.");
    const group = course.modules.filter((v) => v.community === m.community),
      index = group.indexOf(m),
      qIndex = m.questions.findIndex((q) => q.id === p.itemId);
    if (p.stage === "activity")
      r.position =
        qIndex > 0
          ? { ...p, itemId: m.questions[qIndex - 1].id }
          : { ...p, stage: "lesson" };
    else if (p.stage === "lesson" && index > 0) {
      const lesson = group[index - 1];
      r.position = {
        stage: "activity",
        moduleId: lesson.id,
        itemId: lesson.questions.at(-1)!.id,
        community: lesson.community,
      };
    } else if (p.stage === "lesson" && m.community)
      r.position = { ...p, stage: "communities" };
    else if (p.stage === "communities") {
      const last = course.modules.filter((m) => m.community === null).at(-1)!;
      r.position = {
        stage: "activity",
        moduleId: last.id,
        itemId: last.questions.at(-1)!.id,
        community: null,
      };
    } else if (p.stage === "case")
      r.position = { ...p, stage: "activity", itemId: m.questions.at(-1)!.id };
    else if (p.stage === "complete") r.position = { ...p, stage: "case" };
  }
  r.completedModules = completedModules(course, r);
  r.revision++;
  return r;
}
