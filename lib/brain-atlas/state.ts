import { z } from "zod";
import geometrySource from "./geometry.json";
import { geometrySchema } from "./schema";
const geometry = z.array(geometrySchema).parse(geometrySource);
import { STRUCTURES, STRUCTURE_BY_ID, structureIds } from "./structures";
import { SCENARIOS } from "./scenarios";
import { TRANSMITTERS } from "./transmitters";
import { CONDITIONS } from "./conditions";
import { REFERENCE_BY_ID } from "./references";
export type AtlasMode =
  | "anatomy"
  | "networks"
  | "transmission"
  | "body"
  | "conditions";
export type AtlasScale = "brain" | "region" | "network" | "neuron" | "synapse";
export type AtlasSlice = "none" | "sagittal" | "coronal" | "axial";
export type AtlasLayer = "all" | "cortex" | "deep" | "tracts";
export const viewSchema = z.object({
  opacity: z.number().min(0.08).max(1),
  separation: z.number().min(0).max(0.6),
  slice: z.enum(["none", "sagittal", "coronal", "axial"]),
  sliceOffset: z.number().min(-1.4).max(1.4),
  layer: z.enum(["all", "cortex", "deep", "tracts"]),
  hemisphere: z.enum(["both", "left", "right"]),
  isolate: z.boolean(),
  explosion: z.number().min(0).max(0.8).default(0),
  roll: z.number().min(-Math.PI).max(Math.PI).default(0),
  offsets: z
    .record(
      z.string(),
      z.tuple([
        z.number().finite().min(-1.2).max(1.2),
        z.number().finite().min(-1.2).max(1.2),
        z.number().finite().min(-1.2).max(1.2),
      ]),
    )
    .refine(
      (v) =>
        Object.keys(v).length <= 80 &&
        Object.keys(v).every((key) => {
          const [id, side, ...rest] = key.split(":");
          return (
            Boolean(STRUCTURE_BY_ID[id]) &&
            rest.length === 0 &&
            (!side || ["left", "right", "midline"].includes(side))
          );
        }),
      "Separación individual inválida",
    )
    .default({}),
});
export type AtlasView = z.infer<typeof viewSchema>;
export const DEFAULT_VIEW: AtlasView = {
  opacity: 0.65,
  separation: 0,
  slice: "none",
  sliceOffset: 0,
  layer: "all",
  hemisphere: "both",
  isolate: false,
  explosion: 0,
  roll: 0,
  offsets: {},
};
export const SLICE_NORMALS: Record<
  Exclude<AtlasSlice, "none">,
  [number, number, number]
> = { sagittal: [1, 0, 0], coronal: [0, 0, 1], axial: [0, 1, 0] };
export function shiftedCenter(
  center: readonly number[],
  side: string,
  separation: number,
): [number, number, number] {
  return [
    center[0] +
      (side === "left" ? separation : side === "right" ? -separation : 0),
    center[1],
    center[2],
  ];
}
export function selectedPoint(
  id: string,
  separation: number | AtlasView = 0,
): [number, number, number] | null {
  const ids = structureIds(id),
    matches = geometry.filter((g) => ids.includes(g.id));
  if (!matches.length) return null;
  // Una mitad evita centrar conexiones en el vacío interhemisférico; no es un origen fisiológico.
  const side =
    typeof separation === "number" || separation.hemisphere === "both"
      ? "left"
      : separation.hemisphere;
  const g = matches.find((g) => g.hemisphere === side) || matches[0];
  if (typeof separation === "number")
    return shiftedCenter(g.center, g.hemisphere, separation);
  const offset = structureOffset(g.id, g.hemisphere, separation);
  return [
    g.center[0] + offset[0],
    g.center[1] + offset[1],
    g.center[2] + offset[2],
  ];
}
/** Traslada mallas disponibles; no cambia su anatomía ni inventa tejido. */
export function structureOffset(
  id: string,
  side: string,
  view: AtlasView,
): [number, number, number] {
  const meta = geometry.find((g) => g.id === id && g.hemisphere === side),
    center = meta?.center ?? [0, 0, 0],
    length = Math.hypot(...center) || 1,
    individual = view.offsets[id + ":" + side] ??
      view.offsets[id] ??
      Object.entries(view.offsets).find(([key]) => {
        const [root, hemisphere] = key.split(":");
        return (
          (!hemisphere || hemisphere === side) &&
          structureIds(root).includes(id)
        );
      })?.[1] ?? [0, 0, 0];
  return [
    (center[0] / length) * view.explosion +
      individual[0] +
      (side === "left"
        ? view.separation
        : side === "right"
          ? -view.separation
          : 0),
    (center[1] / length) * view.explosion + individual[1],
    (center[2] / length) * view.explosion + individual[2],
  ];
}
export function searchStructures(query: string, category = "all") {
  const normalized = (value: string) =>
    value
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase();
  return STRUCTURES.filter(
    (s) =>
      (category === "all" || s.category === category) &&
      normalized(s.name + " " + s.anatomy).includes(normalized(query.trim())),
  );
}
export function structureBounds(id: string, view: AtlasView) {
  const ids = structureIds(id),
    matches = geometry.filter(
      (g) =>
        ids.includes(g.id) &&
        (view.hemisphere === "both" ||
          g.hemisphere === "midline" ||
          g.hemisphere === view.hemisphere),
    );
  if (!matches.length) return null;
  const min = [Infinity, Infinity, Infinity],
    max = [-Infinity, -Infinity, -Infinity];
  for (const g of matches) {
    const offset = structureOffset(g.id, g.hemisphere, view);
    for (let axis = 0; axis < 3; axis++) {
      min[axis] = Math.min(
        min[axis],
        g.center[axis] + offset[axis] - g.size[axis] / 2,
      );
      max[axis] = Math.max(
        max[axis],
        g.center[axis] + offset[axis] + g.size[axis] / 2,
      );
    }
  }
  const center: [number, number, number] = [
    (min[0] + max[0]) / 2,
    (min[1] + max[1]) / 2,
    (min[2] + max[2]) / 2,
  ];
  return {
    center,
    radius: Math.max(
      0.12,
      Math.hypot(max[0] - min[0], max[1] - min[1], max[2] - min[2]) / 2,
    ),
  };
}
export function validateAtlasIntegrity() {
  const errors: string[] = [];
  for (const items of [STRUCTURES, SCENARIOS, TRANSMITTERS, CONDITIONS]) {
    const ids = new Set<string>();
    for (const item of items) {
      if (ids.has(item.id)) errors.push("duplicate:" + item.id);
      ids.add(item.id);
      for (const ref of item.references)
        if (!REFERENCE_BY_ID[ref]) errors.push("reference:" + ref);
    }
  }
  for (const s of STRUCTURES)
    for (const id of [...s.children, ...s.connections])
      if (!STRUCTURE_BY_ID[id]) errors.push("structure:" + id);
  for (const s of [...SCENARIOS, ...TRANSMITTERS, ...CONDITIONS])
    for (const id of s.network)
      if (!STRUCTURE_BY_ID[id]) errors.push("network:" + id);
  for (const s of SCENARIOS)
    for (const step of s.steps)
      for (const id of step.nodes)
        if (!s.network.includes(id)) errors.push("step:" + s.id + ":" + id);
  for (const t of TRANSMITTERS)
    for (const r of t.routes)
      for (const id of [r.from, r.to])
        if (!STRUCTURE_BY_ID[id]) errors.push("route:" + id);
  for (const g of geometry)
    if (!STRUCTURE_BY_ID[g.id]) errors.push("geometry:" + g.id);
  for (const s of STRUCTURES)
    if (
      s.geometry !== "schematic" &&
      !geometry.some((g) => structureIds(s.id).includes(g.id))
    )
      errors.push("missing-geometry:" + s.id);
  return errors;
}
