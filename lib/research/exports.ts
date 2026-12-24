import type { InstrumentDefinition } from "@/lib/research/schema";
import { scoreResearchItem } from "@/lib/research/scoring";
import type {
  ResearchObservation,
  ResearchAnalysis,
} from "@/lib/research/statistics";

/** CSV seguro para hojas de cálculo; JSON conserva exactamente las cadenas originales. */
export function scientificCsv(rows: unknown[][]) {
  return (
    "\uFEFF" +
    rows
      .map((row) =>
        row
          .map((value) => {
            let cell =
              value === null || value === undefined
                ? ""
                : typeof value === "object"
                  ? JSON.stringify(value)
                  : String(value);
            if (typeof value === "string" && /^[\s]*[=+@-]/.test(cell))
              cell = "'" + cell;
            return '"' + cell.replaceAll('"', '""') + '"';
          })
          .join(","),
      )
      .join("\r\n") +
    "\r\n"
  );
}
export function researchDictionary(definition: InstrumentDefinition) {
  return definition.items.map((item) => ({
    variable: item.id,
    enunciado: item.prompt,
    tipo: item.type,
    dimension: item.dimension,
    indicador: item.indicator,
    obligatorio: item.required,
    inverso: item.reverse,
    ponderacion: item.weight,
    opciones: item.options.map((o) => ({
      id: o.id,
      label: o.label,
      value: o.value,
    })),
    rango: item.range ?? null,
    missing: "null en JSON; celda vacía en CSV",
    banco_version: item.bankVersionId ?? null,
  }));
}
export function researchDataCsv(
  definition: InstrumentDefinition,
  rows: ResearchObservation[],
  recoded = false,
  qualitative = false,
  scope: { campaignId: string; versionId: string; definitionHash: string } = {
    campaignId: "",
    versionId: "",
    definitionHash: "",
  },
) {
  const items = definition.items.filter((i) =>
    qualitative ? i.type === "open" : i.type !== "open",
  );
  return scientificCsv([
    [
      "campaign_id",
      "instrument_version_id",
      "definition_sha256",
      "session_id",
      "participant_pseudonym",
      "completed_at",
      "excluded",
      "exclusion_reason",
      ...items.map((i) => i.id),
    ],
    ...rows.map((row) => [
      scope.campaignId,
      scope.versionId,
      scope.definitionHash,
      row.sessionId,
      row.participantId,
      row.completedAt,
      row.excluded,
      row.exclusionReason ?? "",
      ...items.map((item) =>
        recoded
          ? scoreResearchItem(item, row.answers[item.id] ?? null)
          : (row.answers[item.id] ?? null),
      ),
    ]),
  ]);
}
export function researchReport(
  definition: InstrumentDefinition,
  analysis: ResearchAnalysis,
  period: { from?: string; to?: string } = {},
) {
  return `# Informe técnico de pilotaje\n\n${definition.name}\n\nInstrumento experimental; no constituye validación psicométrica ni diagnóstico.\n\n- Algoritmo: ${analysis.algorithm}\n- Campaña: ${analysis.scope.campaignId}\n- Versión: ${analysis.scope.versionId}\n- Huella de definición: ${analysis.scope.definitionHash}\n- Periodo de cierre: ${period.from ?? "sin límite inferior"} — ${period.to ?? "sin límite superior"}\n- Protocolos recibidos: ${analysis.nReceived}\n- Incluidos: ${analysis.nIncluded}\n- Excluidos por decisión documentada: ${analysis.nExcluded}\n\n## Dimensiones\n\n${analysis.dimensions.map((d) => `### ${d.name}\n\nN completo: ${d.n}. Reactivos: ${d.items}. Media de puntuación configurada: ${d.summary.mean ?? "No estimable"}. DE muestral: ${d.summary.sd ?? "No estimable"}. Alfa: ${d.alpha ?? "No estimable"}. KR-20: ${d.kr20 ?? "No aplicable"}.\n\n${d.reliabilityNote}`).join("\n\n")}\n\n## Métodos y límites\n\n${analysis.warnings.map((w) => "- " + w).join("\n")}\n\n## Referencias del instrumento\n\n${definition.references.map((r) => "- " + r).join("\n")}\n`;
}
