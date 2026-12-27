import { z } from "zod";
export const labParametersSchema = z
  .object({
    release: z.number().min(0).max(100),
    receptors: z.number().min(0).max(100),
    clearance: z.number().min(0).max(100),
    speed: z.number().min(0.25).max(2),
    kind: z.enum(["chemical", "electrical"]),
    receptor: z.string().max(60),
  })
  .strict();
export type LabParameters = z.infer<typeof labParametersSchema>;
export const DEFAULT_LAB: LabParameters = {
  release: 60,
  receptors: 70,
  clearance: 65,
  speed: 1,
  kind: "chemical",
  receptor: "default",
};
export const SYNAPSE_PHASES = [
  "Reposo y contexto",
  "Llega el potencial de acción",
  "Entrada presináptica de calcio",
  "Fusión de vesículas y liberación",
  "Señalización postsináptica",
  "Retirada de los mensajeros",
  "Reciclaje y recuperación",
  "Exploración completada",
] as const;
export function advanceLabClock(time: number, delta: number, speed: number) {
  if (![time, delta, speed].every(Number.isFinite))
    throw Error("Reloj educativo inválido");
  return Math.max(
    0,
    Math.min(
      7,
      time +
        Math.max(0, Math.min(0.25, delta)) * Math.max(0.25, Math.min(2, speed)),
    ),
  );
}
/** Modelo ORIGINAL e ilustrativo: marcadores discretos, sin unidades fisiológicas.
 * Conservación de marcadores, no ecuaciones de cinética, ocupación o potencial reales. */
export function labSnapshot(clock: number, parameters: LabParameters) {
  const p = labParametersSchema.parse(parameters);
  if (!Number.isFinite(clock)) throw Error("Reloj educativo inválido");
  const time = Math.max(0, Math.min(7, clock)),
    phase = Math.floor(time);
  if (p.kind === "electrical")
    return {
      time,
      phase,
      released: 0,
      removed: 0,
      bound: 0,
      free: 0,
      title:
        phase === 0
          ? "Uniones comunicantes en reposo"
          : phase < 4
            ? "Paso ilustrativo de corriente entre células"
            : "Comunicación eléctrica: no libera mensajeros en este esquema",
    };
  const released =
      phase < 3
        ? 0
        : Math.round(
            ((48 * p.release) / 100) * Math.min(1, (time - 3) * 3 + 0.15),
          ),
    removed =
      phase < 5
        ? 0
        : Math.min(
            released,
            Math.round(
              ((released * p.clearance) / 100) * Math.min(1, (time - 5) / 2),
            ),
          ),
    available = released - removed,
    bound =
      phase < 4 ? 0 : Math.min(available, Math.round((24 * p.receptors) / 100));
  return {
    time,
    phase,
    released,
    removed,
    bound,
    free: available - bound,
    title: SYNAPSE_PHASES[phase],
  };
}
export type LabSnapshot = ReturnType<typeof labSnapshot>;
export const transmitterTeaching: Record<
  string,
  {
    family: string;
    origin: string;
    withdrawal: string;
    receptors: { id: string; name: string; effect: string }[];
  }
> = {
  dopamine: {
    family: "Monoamina · neurotransmisor y neuromodulador",
    origin:
      "Sustancia negra, área tegmental ventral y poblaciones hipotalámicas. ATV y eminencia media no están segmentadas.",
    withdrawal: "Recaptación y metabolismo relativos",
    receptors: [
      {
        id: "default",
        name: "Familias D1-like / D2-like",
        effect:
          "Modulación mediante proteínas G; la consecuencia depende de célula y circuito. No equivale a placer.",
      },
    ],
  },
  serotonin: {
    family: "Monoamina · neuromodulación",
    origin: "Poblaciones del rafe y proyecciones amplias; rafe no segmentado.",
    withdrawal: "Recaptación y metabolismo relativos",
    receptors: [
      {
        id: "default",
        name: "5-HT metabotrópicos",
        effect: "Modulación dependiente del subtipo; no representa felicidad.",
      },
      {
        id: "5ht3",
        name: "5-HT3 ionotrópico",
        effect:
          "Canal catiónico; puede facilitar despolarización en el contexto apropiado.",
      },
    ],
  },
  norepinephrine: {
    family: "Monoamina · neuromodulación",
    origin:
      "Locus coeruleus y otras poblaciones del tronco; locus no segmentado.",
    withdrawal: "Recaptación y metabolismo relativos",
    receptors: [
      {
        id: "default",
        name: "Adrenérgicos α / β",
        effect:
          "Señalización metabotrópica; el efecto varía entre subtipos y circuitos.",
      },
    ],
  },
  acetylcholine: {
    family: "Neurotransmisor · señalización colinérgica",
    origin:
      "Prosencéfalo basal, poblaciones pontomesencefálicas e interneuronas locales. No confundir prosencéfalo basal con ganglios basales.",
    withdrawal: "Hidrólisis relativa por acetilcolinesterasa",
    receptors: [
      {
        id: "default",
        name: "Nicotínicos",
        effect: "Canales catiónicos; facilitación dependiente del contexto.",
      },
      {
        id: "muscarinic",
        name: "Muscarínicos",
        effect:
          "Modulación mediante proteínas G; distintos subtipos tienen efectos diferentes.",
      },
    ],
  },
  glutamate: {
    family: "Aminoácido · neurotransmisión",
    origin:
      "Neuronas distribuidas en circuitos corticales y subcorticales; no tiene un único origen global.",
    withdrawal: "Captación neuronal y glial relativa",
    receptors: [
      {
        id: "default",
        name: "AMPA / NMDA",
        effect:
          "Conductancias catiónicas generalmente excitatorias; NMDA depende también de voltaje y coagonistas, no modelados aquí.",
      },
      {
        id: "mglur",
        name: "Metabotrópicos mGluR",
        effect:
          "Modulación dependiente del subtipo, no una excitación universal.",
      },
    ],
  },
  gaba: {
    family: "Aminoácido · neurotransmisión",
    origin:
      "Interneuronas y neuronas de proyección distribuidas; no existe una sola vía GABAérgica global.",
    withdrawal: "Captación y metabolismo relativos",
    receptors: [
      {
        id: "default",
        name: "GABA-A",
        effect:
          "Conductancia habitualmente inhibidora en muchas condiciones adultas. El gradiente iónico, el desarrollo y la célula pueden modificar el efecto.",
      },
      {
        id: "gabab",
        name: "GABA-B",
        effect:
          "Modulación metabotrópica de canales y liberación; la inhibición depende del contexto celular.",
      },
    ],
  },
  oxytocin: {
    family: "Neuropéptido · neuromodulación y función hormonal",
    origin:
      "Poblaciones hipotalámicas, con liberación periférica y central; los núcleos y terminales precisos no están segmentados.",
    withdrawal: "Difusión y degradación extracelular relativas",
    receptors: [
      {
        id: "default",
        name: "OXTR metabotrópico",
        effect:
          "Efectos sociales dependientes de la persona, la situación y los circuitos. No representa amor, confianza ni apego en una cantidad.",
      },
    ],
  },
  endorphins: {
    family: "Neuropéptidos opioides endógenos",
    origin:
      "Sistemas peptidérgicos distribuidos, incluidas poblaciones hipotalámicas; no una única vía cerebral.",
    withdrawal: "Difusión y degradación por peptidasas relativas",
    receptors: [
      {
        id: "default",
        name: "Familias opioides μ / δ / κ",
        effect:
          "Modulación dependiente de receptor y circuito; una inhibición local puede producir desinhibición en otra parte de la red.",
      },
    ],
  },
};
