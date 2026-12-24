import { labSource, labCatalog } from "@/lib/laboratory-server";
import {
  emptyInstrument,
  instrumentDefinition,
  newResearchItem,
  type InstrumentDefinition,
} from "@/lib/research/schema";
/** Copia solo la definición autorizada. Nunca consulta candidatos, resultados ni PDF de Talento. */
export async function importTalentInstrument(
  sourceId: string,
): Promise<InstrumentDefinition> {
  const source = await labSource(sourceId),
    definition = emptyInstrument(source.title),
    dimensions = [...new Set(source.items.map((i) => i.dimension))];
  definition.instructions = source.instructions;
  definition.description = source.notes;
  definition.area = "Psicología organizacional";
  definition.construct = "Constructo por delimitar mediante revisión teórica";
  definition.origin = {
    system: "microtalento",
    testId: sourceId,
    copiedAt: new Date().toISOString(),
  };
  definition.dimensions = dimensions.map((name, j) => ({
    id: "dim_" + (j + 1),
    name,
    parent: null,
    description: "",
  }));
  definition.items = source.items.map((item) => ({
    ...newResearchItem(item.id),
    prompt: item.prompt,
    dimension: "dim_" + (dimensions.indexOf(item.dimension) + 1),
    type: item.type === "likert" ? "likert" : "single",
    reverse: item.reverse,
    options:
      item.type === "likert"
        ? newResearchItem("scale").options
        : item.options.map((o) => ({ id: o.value, label: o.label })),
    scoring:
      item.type === "likert"
        ? "scale"
        : item.type === "choice"
          ? "objective"
          : "rubric",
    ...(item.key ? { correct: [item.key] } : {}),
    ...(item.type === "scored_choice"
      ? {
          scores: Object.fromEntries(
            item.options.map((o) => [o.value, o.score!]),
          ),
        }
      : {}),
    notes:
      "Copia independiente de investigación. La fuente operativa permanece intacta.",
  }));
  return instrumentDefinition.parse(definition);
}
export const talentResearchSources = labCatalog;
