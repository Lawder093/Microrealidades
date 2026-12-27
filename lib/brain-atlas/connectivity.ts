import { z } from "zod";
import { STRUCTURE_BY_ID } from "./structures";
import { REFERENCE_BY_ID } from "./references";
export const connectionKinds = {
  structural: "Conectividad estructural",
  functional: "Conectividad funcional",
  neurochemical: "Proyecciones neuroquímicas",
  schematic: "Circuitos explicativos esquemáticos",
} as const;
export type ConnectionKind = keyof typeof connectionKinds;
const schema = z.object({
  id: z.string(),
  from: z.string(),
  to: z.string(),
  kind: z.enum(["structural", "functional", "neurochemical", "schematic"]),
  rationale: z.string(),
  references: z.array(z.string()).min(1),
  transmitter: z.string().optional(),
  route: z.string().optional(),
});
export type AtlasConnection = z.infer<typeof schema>;
export const CONNECTIONS: AtlasConnection[] = [
  {
    id: "thalamocortical-frontal",
    from: "thalamus",
    to: "frontal",
    kind: "structural",
    rationale:
      "Relaciones talamocorticales: esta línea resume proyecciones entre territorios amplios, no un haz reconstruido.",
    references: ["thalamus", "surface"],
  },
  {
    id: "thalamocortical-sensory",
    from: "thalamus",
    to: "somatosensory",
    kind: "structural",
    rationale:
      "Relevo talámico hacia corteza somatosensorial; no distingue núcleos ni somatotopía.",
    references: ["thalamus", "cortex"],
  },
  {
    id: "thalamocortical-motor",
    from: "thalamus",
    to: "motor",
    kind: "structural",
    rationale:
      "Proyecciones talámicas hacia áreas motoras. Curva ilustrativa sin geometría de tracto.",
    references: ["thalamus"],
  },
  {
    id: "hippocampal-fornix",
    from: "hippocampus",
    to: "fornix",
    kind: "structural",
    rationale:
      "El fórnix participa en conexiones hipocampales; no representa todas sus aferencias o eferencias.",
    references: ["hippocampus"],
  },
  {
    id: "amygdala-pfc-model",
    from: "amygdala",
    to: "pfc-medial",
    kind: "schematic",
    rationale:
      "Interacción cortical-subcortical en el modelo de redes emocionales de Pessoa. No es una secuencia obligatoria ni una medición funcional.",
    references: ["emotion"],
  },
  {
    id: "amygdala-striatum-model",
    from: "amygdala",
    to: "accumbens",
    kind: "schematic",
    rationale:
      "Intersección de sistemas amigdalares y del estriado ventral en un modelo explicativo distribuido.",
    references: ["emotion"],
  },
  {
    id: "pfc-striatum-model",
    from: "pfc-orbitofrontal",
    to: "accumbens",
    kind: "schematic",
    rationale:
      "Relación conceptual de valoración y circuitos cortical-subcorticales; no codifica placer ni una emoción única.",
    references: ["emotion", "pleasure"],
  },
  {
    id: "context-hippocampus-model",
    from: "hippocampus",
    to: "amygdala",
    kind: "schematic",
    rationale:
      "Interacción contextual incluida en modelos de defensa y experiencia; no equivale a un circuito exclusivo del miedo.",
    references: ["fear", "emotion"],
  },
  {
    id: "mesolimbic",
    from: "brainstem",
    to: "accumbens",
    kind: "neurochemical",
    transmitter: "dopamine",
    route: "mesolimbic",
    rationale:
      "ATV hacia estriado ventral. El tronco es un localizador aproximado: ATV no segmentada. No representa un axón concreto.",
    references: ["amines", "reward"],
  },
  {
    id: "mesocortical",
    from: "brainstem",
    to: "pfc-dorsolateral",
    kind: "neurochemical",
    transmitter: "dopamine",
    route: "mesocortical",
    rationale:
      "ATV hacia territorios corticales; origen y destino resumidos, sin tractografía.",
    references: ["amines", "reward"],
  },
  {
    id: "nigrostriatal",
    from: "substantia-nigra",
    to: "caudate",
    kind: "neurochemical",
    transmitter: "dopamine",
    route: "nigrostriatal",
    rationale:
      "Sustancia negra pars compacta hacia estriado dorsal, incluido caudado y putamen. La curva no reproduce el haz.",
    references: ["amines", "basal"],
  },
  {
    id: "tuberoinfundibular",
    from: "hypothalamus",
    to: "pituitary",
    kind: "neurochemical",
    transmitter: "dopamine",
    route: "tuberoinfundibular",
    rationale:
      "Liberación en eminencia media y circulación portal hacia adenohipófisis: la relación incluye transporte vascular, no un axón hasta toda la hipófisis.",
    references: ["amines", "hypothalamus"],
  },
  {
    id: "raphe-cortex",
    from: "brainstem",
    to: "prefrontal",
    kind: "neurochemical",
    transmitter: "serotonin",
    rationale:
      "Proyección serotoninérgica ascendente resumida. Rafe no segmentado; no se localizan terminales individuales.",
    references: ["amines"],
  },
  {
    id: "coeruleus-cortex",
    from: "brainstem",
    to: "prefrontal",
    kind: "neurochemical",
    transmitter: "norepinephrine",
    rationale:
      "Sistemas noradrenérgicos ascendentes, incluido locus coeruleus no segmentado; origen señalado solo en el tronco.",
    references: ["amines"],
  },
].map((v) => schema.parse(v));
export function selectConnections({
  kind,
  selected,
  nodes,
  transmitter,
  route,
}: {
  kind: ConnectionKind;
  selected?: string;
  nodes?: readonly string[];
  transmitter?: string;
  route?: string;
}): AtlasConnection[] {
  const active = new Set(nodes ?? []);
  return CONNECTIONS.filter(
    (e) =>
      e.kind === kind &&
      (!selected || e.from === selected || e.to === selected) &&
      (!nodes || (active.has(e.from) && active.has(e.to))) &&
      (!transmitter || e.transmitter === transmitter) &&
      (!route || !e.route || e.route === route),
  );
}
export function validateConnections() {
  const ids = new Set<string>(),
    errors: string[] = [];
  for (const e of CONNECTIONS) {
    if (ids.has(e.id)) errors.push("duplicate:" + e.id);
    ids.add(e.id);
    if (!STRUCTURE_BY_ID[e.from] || !STRUCTURE_BY_ID[e.to])
      errors.push("structure:" + e.id);
    if (e.references.some((r) => !REFERENCE_BY_ID[r]))
      errors.push("reference:" + e.id);
  }
  return errors;
}
