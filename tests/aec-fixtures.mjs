// Únicamente QA. No es el contenido del prototipo ni una fuente institucional.
import { createTsLoader } from "./load-typescript.mjs";
export function syntheticAec() {
  const load = createTsLoader(),
    { modulePlan, communities, requestedSources } = load("lib/aec/program.ts");
  return {
    schemaVersion: 1,
    version: "0.0.1",
    sourceFile: "AEC_Induccion_Escultismo_Critico_Prototipo.html",
    sourceSha256: "a".repeat(64),
    reviewStatus: "reviewed",
    reviewNote:
      "FICTICIO: aprobación simulada exclusivamente para probar software con datos sintéticos.",
    title: "FICTICIO · Inducción de QA, no material educativo",
    sources: requestedSources.map(([id]) => ({
      id,
      title: "FICTICIO · Fuente de prueba " + id,
      authors: "Autoría ficticia de QA",
      locator: "Localizador sintético; no referencia real",
      distribution: "own_material",
    })),
    communityAges: {
      ronda: "Referencia ficticia",
      manada: "Referencia ficticia",
      tropa: "Referencia ficticia",
      clan: "Referencia ficticia",
    },
    modules: modulePlan.map((m, i) => ({
      id: m.id,
      community: m.community,
      title: "FICTICIO · " + m.title,
      objective:
        "Comprobar exclusivamente el motor formativo sin atribuir conocimiento a una organización.",
      content: [
        {
          kind: "own_example",
          text: "Escenario artificial para comprobar los controles de una aplicación; no representa normativa ni enseñanza real.",
          references: [{ sourceId: "operativa", locator: "FICTICIO · QA" }],
        },
      ],
      questions: Array.from({ length: m.count }, (_, j) => {
        const n = i * 5 + j,
          type = ["single", "multiple", "order", "matching"][n % 4];
        return {
          id: m.id + "-" + j,
          type,
          prompt: "FICTICIO · Actividad " + m.id + " " + j,
          options: [
            { id: "a", label: "Alternativa A ficticia" },
            { id: "b", label: "Alternativa B ficticia" },
            { id: "c", label: "Alternativa C ficticia" },
          ],
          stems:
            type === "matching"
              ? [
                  { id: "x", label: "Concepto X ficticio" },
                  { id: "y", label: "Concepto Y ficticio" },
                ]
              : [],
          correct:
            type === "single"
              ? "b"
              : type === "multiple"
                ? ["a", "c"]
                : type === "order"
                  ? ["c", "b", "a"]
                  : { x: "a", y: "c" },
          feedback: {
            correct:
              "La coincidencia sintética permite probar el guardado; no acredita competencia.",
            revise:
              "Revisa las alternativas de este ejemplo artificial y vuelve a intentarlo.",
          },
          references: [{ sourceId: "operativa", locator: "FICTICIO · QA" }],
        };
      }),
    })),
    cases: communities.map((c) => ({
      community: c.id,
      title: "FICTICIO · Caso de " + c.id,
      prompt:
        "Describe exclusivamente una propuesta artificial de prueba; no uses datos personales ni experiencias de menores.",
      criteria: [
        {
          id: "contexto",
          label: "Consideré el contexto de este escenario ficticio.",
        },
        {
          id: "limites",
          label:
            "Reconocí los límites de la actuación educativa en el ejemplo.",
        },
      ],
      references: [{ sourceId: "operativa", locator: "FICTICIO · QA" }],
    })),
  };
}
