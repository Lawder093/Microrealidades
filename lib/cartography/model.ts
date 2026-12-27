import { z } from "zod";
const uuid = z.string().uuid();
const safe = (limit: number) =>
  z
    .string()
    .max(limit)
    .refine(
      (v) =>
        !/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/u.test(v) &&
        !Array.from(v).some(
          (c) =>
            c.length === 1 &&
            c.charCodeAt(0) >= 0xd800 &&
            c.charCodeAt(0) <= 0xdfff,
        ),
      "El texto contiene caracteres no representables.",
    );
export const colors = {
  pink: "#DD316D",
  blue: "#25749C",
  yellow: "#F4B827",
  ink: "#101114",
  paper: "#F1EFE8",
} as const;
export const edgeLabels = {
  support: "Apoyo",
  tension: "Tensión",
  ambivalence: "Ambivalencia",
  reciprocity: "Reciprocidad",
  dependency: "Dependencia",
} as const;
const categorySchema = z
  .object({
    id: uuid,
    name: safe(120),
    color: z.enum(["pink", "blue", "yellow", "ink", "paper"]),
    symbol: z.enum(["circle", "square", "diamond"]),
    glyph: safe(8),
  })
  .strict();
const nodeSchema = z
  .object({
    id: uuid,
    label: safe(160),
    categoryId: uuid,
    x: z.number().finite().min(-20000).max(20000),
    y: z.number().finite().min(-20000).max(20000),
    description: safe(2000),
    question: safe(600),
    reflection: safe(2000),
  })
  .strict();
const edgeSchema = z
  .object({
    id: uuid,
    from: uuid,
    to: uuid,
    kind: z.enum([
      "support",
      "tension",
      "ambivalence",
      "reciprocity",
      "dependency",
    ]),
    label: safe(100),
    description: safe(1600),
  })
  .strict();
const mapSchema = z
  .object({
    title: safe(160),
    reflection: safe(4000),
    categories: z.array(categorySchema).min(1).max(30),
    nodes: z.array(nodeSchema).max(150),
    edges: z.array(edgeSchema).max(400),
  })
  .strict()
  .superRefine((m, c) => {
    const fail = (message: string) => c.addIssue({ code: "custom", message }),
      categories = new Set(m.categories.map((v) => v.id)),
      nodes = new Set(m.nodes.map((v) => v.id)),
      ids = [
        ...m.categories.map((v) => v.id),
        ...m.nodes.map((v) => v.id),
        ...m.edges.map((v) => v.id),
      ];
    if (new Set(ids).size !== ids.length)
      fail("Hay identificadores repetidos.");
    if (m.nodes.some((n) => !categories.has(n.categoryId)))
      fail("Un elemento utiliza una categoría inexistente.");
    if (
      m.edges.some(
        (e) => !nodes.has(e.from) || !nodes.has(e.to) || e.from === e.to,
      )
    )
      fail("Una conexión no tiene dos elementos diferentes y existentes.");
  });
const snapshotSchema = z
  .object({
    id: uuid,
    label: safe(120),
    capturedAt: z.string().datetime(),
    map: mapSchema,
  })
  .strict();
export const documentSchema = z
  .object({
    format: z.literal("microrealidades-cartography"),
    schemaVersion: z.literal(1),
    id: uuid,
    mode: z.enum(["guided", "free", "learning"]),
    map: mapSchema,
    snapshots: z.array(snapshotSchema).max(8),
  })
  .strict()
  .superRefine((d, c) => {
    if (new Set(d.snapshots.map((s) => s.id)).size !== d.snapshots.length)
      c.addIssue({
        code: "custom",
        message: "Hay versiones con identificadores repetidos.",
      });
  });
export type Category = z.infer<typeof categorySchema>;
export type CartographyNode = z.infer<typeof nodeSchema>;
export type CartographyEdge = z.infer<typeof edgeSchema>;
export type MapData = z.infer<typeof mapSchema>;
export type Cartography = z.infer<typeof documentSchema>;
export const MAX_FILE_BYTES = 2 * 1024 * 1024;
export function validateCartography(value: unknown): Cartography {
  const result = documentSchema.safeParse(value);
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
  if (
    new TextEncoder().encode(JSON.stringify(result.data) + "\n").length >
    MAX_FILE_BYTES
  )
    throw Error(
      "El archivo supera 2 MB. Exporta y conserva versiones por separado.",
    );
  return result.data;
}
export function importCartography(raw: string) {
  if (new TextEncoder().encode(raw).length > MAX_FILE_BYTES)
    throw Error("El JSON supera 2 MB.");
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    throw Error("No es un archivo JSON válido.");
  }
  return validateCartography(value);
}
export function cartographyJson(d: Cartography) {
  const valid = validateCartography(d);
  let raw = JSON.stringify(valid, null, 2) + "\n";
  if (new TextEncoder().encode(raw).length > MAX_FILE_BYTES)
    raw = JSON.stringify(valid) + "\n";
  return raw;
}
export function removeNode(d: Cartography, id: string): Cartography {
  return {
    ...d,
    map: {
      ...d.map,
      nodes: d.map.nodes.filter((n) => n.id !== id),
      edges: d.map.edges.filter((e) => e.from !== id && e.to !== id),
    },
  };
}
export function captureVersion(d: Cartography, label: string): Cartography {
  return validateCartography({
    ...d,
    snapshots: [
      ...d.snapshots,
      {
        id: crypto.randomUUID(),
        label: label.trim() || "Momento " + (d.snapshots.length + 1),
        capturedAt: new Date().toISOString(),
        map: structuredClone(d.map),
      },
    ],
  });
}
