import { z } from "zod";
export const LIMITS = {
  people: 150,
  relations: 400,
  fileBytes: 2 * 1024 * 1024,
  historyBytes: 12 * 1024 * 1024,
  historySteps: 40,
} as const;
const id = z.string().uuid(),
  text = (max: number) =>
    z
      .string()
      .max(max)
      .refine(
        (v) =>
          !/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/u.test(v) &&
          !Array.from(v).some(
            (c) =>
              c.length === 1 &&
              c.charCodeAt(0) >= 0xd800 &&
              c.charCodeAt(0) <= 0xdfff,
          ),
        "El texto contiene caracteres que no pueden representarse.",
      ),
  coordinate = z.number().finite().min(-20000).max(20000);
const date = z
  .string()
  .refine(
    (v) =>
      v === "" ||
      (/^\d{4}-\d{2}-\d{2}$/.test(v) &&
        Number.isFinite(Date.parse(v)) &&
        new Date(v + "T12:00:00Z").toISOString().slice(0, 10) === v),
    "Fecha inválida; usa una fecha completa o deja el campo vacío.",
  );
export const personSchema = z
  .object({
    id,
    label: text(120),
    symbol: z.enum(["diamond", "circle", "square"]),
    gender: text(120),
    age: z.number().int().min(0).max(150).nullable(),
    birthDate: date,
    deceased: z.boolean(),
    deathDate: date,
    reference: z.boolean(),
    generation: z.number().int().min(-20).max(20),
    x: coordinate,
    y: coordinate,
    notes: text(2000),
    events: z.array(z.object({ id, date, text: text(600) }).strict()).max(20),
  })
  .strict();
export const partnershipSchema = z
  .object({
    id,
    kind: z.literal("partnership"),
    members: z.tuple([id, id]),
    status: z.enum(["union", "married", "separated", "divorced", "former"]),
    label: text(100),
    since: date,
    until: date,
  })
  .strict();
export const parentageSchema = z
  .object({
    id,
    kind: z.literal("parentage"),
    parents: z.array(id).min(1).max(4),
    child: id,
    type: z.enum(["unspecified", "biological", "adoptive", "caregiver"]),
    unionId: id.nullable(),
    label: text(100),
  })
  .strict();
export const emotionalSchema = z
  .object({
    id,
    kind: z.literal("emotional"),
    from: id,
    to: id,
    style: z.enum([
      "close",
      "support",
      "distant",
      "conflict",
      "ambivalent",
      "cutoff",
      "care",
    ]),
    label: text(100),
  })
  .strict();
export const relationSchema = z.discriminatedUnion("kind", [
  partnershipSchema,
  parentageSchema,
  emotionalSchema,
]);
export const genogramSchema = z
  .object({
    format: z.literal("microrealidades-genogram"),
    schemaVersion: z.literal(1),
    id,
    title: text(160),
    context: text(4000),
    people: z.array(personSchema).max(LIMITS.people),
    relations: z.array(relationSchema).max(LIMITS.relations),
  })
  .strict()
  .superRefine((g, c) => {
    const people = new Set(g.people.map((p) => p.id)),
      ids = [...g.people.map((p) => p.id), ...g.relations.map((r) => r.id)];
    const issue = (message: string) => c.addIssue({ code: "custom", message });
    if (people.size !== g.people.length || new Set(ids).size !== ids.length)
      issue("Hay identificadores repetidos.");
    if (g.people.filter((p) => p.reference).length > 1)
      issue("Solo puede haber una persona de referencia.");
    const children = new Map<string, string[]>();
    for (const p of g.people) {
      if (new Set(p.events.map((e) => e.id)).size !== p.events.length)
        issue("Hay acontecimientos con identificadores repetidos.");
    }
    for (const r of g.relations) {
      const refs =
        r.kind === "partnership"
          ? r.members
          : r.kind === "emotional"
            ? [r.from, r.to]
            : [...r.parents, r.child];
      if (refs.some((v) => !people.has(v)))
        issue("Un vínculo apunta a una persona que no existe.");
      if (new Set(refs).size !== refs.length)
        issue(
          "Una persona no puede vincularse consigo misma en la misma relación.",
        );
      if (r.kind === "parentage") {
        for (const p of r.parents)
          children.set(p, [...(children.get(p) ?? []), r.child]);
        if (r.unionId) {
          const union = g.relations.find((v) => v.id === r.unionId);
          if (
            !union ||
            union.kind !== "partnership" ||
            r.parents.length !== 2 ||
            !union.members.every((m) => r.parents.includes(m))
          )
            issue("La unión parental no corresponde a las personas indicadas.");
        }
      }
    }
    const visiting = new Set<string>(),
      visited = new Set<string>();
    const walk = (key: string): boolean => {
      if (visiting.has(key)) return true;
      if (visited.has(key)) return false;
      visiting.add(key);
      for (const child of children.get(key) ?? []) if (walk(child)) return true;
      visiting.delete(key);
      visited.add(key);
      return false;
    };
    if ([...people].some(walk))
      issue(
        "La filiación o crianza forma un ciclo. Para cuidados entre generaciones utiliza un vínculo afectivo de cuidado.",
      );
  });
export type Person = z.infer<typeof personSchema>;
export type Partnership = z.infer<typeof partnershipSchema>;
export type Parentage = z.infer<typeof parentageSchema>;
export type Emotional = z.infer<typeof emotionalSchema>;
export type Relation = z.infer<typeof relationSchema>;
export type Genogram = z.infer<typeof genogramSchema>;
export type Selection = { kind: "person" | "relation"; id: string } | null;
export type Point = { x: number; y: number };
export type View = { x: number; y: number; scale: number };
export const symbolLabels = {
  diamond: "Rombo · sin especificar u otra representación",
  circle: "Círculo",
  square: "Cuadrado",
};
export const partnerLabels = {
  union: "Pareja / convivencia",
  married: "Matrimonio",
  separated: "Separación",
  divorced: "Divorcio",
  former: "Expareja",
};
export const parentLabels = {
  unspecified: "Filiación sin especificar",
  biological: "Filiación biológica",
  adoptive: "Adopción",
  caregiver: "Crianza / tutela",
};
export const emotionalLabels = {
  close: "Cercanía",
  support: "Apoyo",
  distant: "Distanciamiento",
  conflict: "Conflicto",
  ambivalent: "Ambivalencia",
  cutoff: "Ruptura de contacto",
  care: "Cuidado",
};
export function newGenogram(): Genogram {
  return {
    format: "microrealidades-genogram",
    schemaVersion: 1,
    id: crypto.randomUUID(),
    title: "Mi genograma",
    context: "",
    people: [],
    relations: [],
  };
}
export function newPerson(
  x = 0,
  y = 0,
  symbol: Person["symbol"] = "diamond",
  generation = 0,
): Person {
  return {
    id: crypto.randomUUID(),
    label: "",
    symbol,
    gender: "",
    age: null,
    birthDate: "",
    deceased: false,
    deathDate: "",
    reference: false,
    generation,
    x,
    y,
    notes: "",
    events: [],
  };
}
export const personName = (p: Person) => p.label.trim() || "Persona sin datos";
export function relationName(r: Relation, g: Genogram) {
  const name = (id: string) => {
    const p = g.people.find((p) => p.id === id);
    return p ? personName(p) : "Persona";
  };
  return r.kind === "partnership"
    ? partnerLabels[r.status] + ": " + r.members.map(name).join(" y ")
    : r.kind === "emotional"
      ? emotionalLabels[r.style] + ": " + name(r.from) + " → " + name(r.to)
      : parentLabels[r.type] +
        ": " +
        r.parents.map(name).join(", ") +
        " → " +
        name(r.child);
}
export function parseGenogram(raw: string): Genogram {
  if (new TextEncoder().encode(raw).length > LIMITS.fileBytes)
    throw Error("El JSON supera 2 MB.");
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    throw Error("No es un archivo JSON válido.");
  }
  const result = genogramSchema.safeParse(value);
  if (!result.success)
    throw Error(
      result.error.issues
        .slice(0, 3)
        .map((i) =>
          i.code === "custom"
            ? i.message
            : "Revisa el formato, los límites y la versión del archivo.",
        )
        .join(" "),
    );
  return result.data;
}
