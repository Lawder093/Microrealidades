import { createTsLoader } from "./load-typescript.mjs";
export function syntheticResearch() {
  const { emptyInstrument, newResearchItem, instrumentDefinition } =
    createTsLoader()("lib/research/schema.ts");
  const d = emptyInstrument("FICTICIO · Instrumento experimental de QA");
  d.authors = "Equipo ficticio de pruebas";
  d.area = "Metodología de la investigación";
  d.construct = "Funcionamiento técnico con respuestas artificiales";
  d.theory =
    "Este material ficticio verifica el software. No representa un constructo psicológico validado ni debe aplicarse como una evaluación profesional.";
  d.objective = "Comprobar el ciclo completo sin datos de personas reales.";
  d.population = "Participantes adultos ficticios";
  d.estimatedMinutes = 5;
  d.references = [
    "Material de verificación sintético del repositorio Microrealidades.",
  ];
  d.dimensions = [
    {
      id: "general",
      name: "Dimensión numérica ficticia",
      parent: null,
      description: "Solo datos sintéticos.",
    },
    {
      id: "knowledge",
      name: "Conocimiento ficticio",
      parent: null,
      description: "Pregunta de referencia para QA.",
    },
  ];
  d.items = [
    {
      ...newResearchItem("q1"),
      prompt: "En esta simulación, selecciono una respuesta de ejemplo.",
    },
    {
      ...newResearchItem("q2"),
      prompt: "En esta simulación, este reactivo tiene dirección inversa.",
      reverse: true,
    },
    {
      ...newResearchItem("q3"),
      prompt: "En esta simulación, valoro una tercera afirmación.",
    },
    {
      ...newResearchItem("q4", "knowledge"),
      prompt: "En el ejemplo ficticio, ¿cuál es el resultado de 2 + 2?",
      type: "single",
      options: [
        { id: "a", label: "Tres" },
        { id: "b", label: "Cuatro" },
        { id: "c", label: "Cinco" },
      ],
      scoring: "objective",
      correct: ["b"],
    },
    {
      ...newResearchItem("q5"),
      prompt: "Comentario opcional ficticio. No escribas datos personales.",
      type: "open",
      options: [],
      required: false,
      scoring: "none",
    },
  ];
  return {
    definition: instrumentDefinition.parse(d),
    consent: {
      title: "Consentimiento FICTICIO de QA",
      responsible: "Equipo FICTICIO de pruebas",
      contact: "qa@example.invalid",
      purpose: "Verificar el software únicamente con datos artificiales.",
      procedure: "Responder reactivos ficticios en una aplicación de prueba.",
      risks: "No se utilizan participantes ni datos reales.",
      voluntary:
        "Esta simulación no obliga a participar ni sustituye consentimientos reales.",
      dataUse:
        "Los datos son sintéticos y solo comprueban la integridad del software.",
      withdrawal:
        "El acceso privado permite solicitar retiro y conservar trazabilidad de la prueba.",
      retention:
        "Los datos sintéticos se conservan solo en la base temporal de QA.",
      ethicsReference:
        "Simulación técnica; no es un protocolo autorizado para personas reales.",
    },
    answers: {
      q1: 5,
      q2: 1,
      q3: 3,
      q4: "b",
      q5: "Comentario exclusivamente sintético.",
    },
  };
}
