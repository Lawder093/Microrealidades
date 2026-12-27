export const DEVELOPMENT_PHASES = [
  {
    id: "early",
    name: "Primera infancia",
    topic: "Formar conexiones y explorar",
    text: "El aprendizaje, la experiencia sensorial y los cuidados acompañan la organización de circuitos. Sinaptogénesis, reorganización y mielinización tienen trayectorias diferentes entre sistemas; no se deduce el desarrollo individual de una edad aislada.",
    question:
      "¿Qué oportunidades de juego, cuidado y exploración ofrece un entorno?",
    structures: ["white-matter", "somatosensory", "hippocampus"],
  },
  {
    id: "childhood",
    name: "Niñez",
    topic: "Aprender con otras personas",
    text: "Aprendizaje y reorganización continúan. La experiencia educativa y las condiciones materiales amplían o restringen oportunidades, sin determinar por sí solas un destino cerebral.",
    question:
      "¿Cómo cambian las posibilidades de aprender con apoyos y recursos accesibles?",
    structures: ["hippocampus", "prefrontal", "white-matter"],
  },
  {
    id: "adolescence",
    name: "Adolescencia",
    topic: "Reorganización y participación",
    text: "Distintos sistemas cambian a ritmos diferentes y con amplia variabilidad. La regulación se construye también mediante vínculos, participación y contexto; no existe un cumpleaños universal que complete la maduración.",
    question: "¿Cómo apoyar la autonomía sin reducir a una persona a su edad?",
    structures: ["prefrontal", "accumbens", "white-matter"],
  },
  {
    id: "adult",
    name: "Adultez",
    topic: "Plasticidad durante la vida",
    text: "La plasticidad y el aprendizaje continúan, junto con variaciones entre personas y condiciones de vida. Las curvas poblacionales de imágenes estructurales no predicen una capacidad, conducta o diagnóstico individual.",
    question:
      "¿Qué experiencias y condiciones hacen posibles nuevos aprendizajes?",
    structures: ["hippocampus", "motor", "prefrontal"],
  },
  {
    id: "ageing",
    name: "Envejecimiento",
    topic: "Variabilidad, aprendizajes y apoyos",
    text: "Los promedios de cambio estructural no describen por completo a cada persona. Envejecer no equivale automáticamente a una enfermedad; la participación, los cuidados y la accesibilidad también importan.",
    question:
      "¿Qué barreras y apoyos pueden transformarse para favorecer la participación?",
    structures: ["hippocampus", "white-matter", "prefrontal"],
  },
] as const;
export const DEVELOPMENT_REFERENCES = ["lifespan", "poverty", "surface"];
export const DEVELOPMENT_LIMIT =
  "Las regiones resaltadas son puntos de entrada al tema, no un mapa medido de maduración o activación. Se mantiene una malla adulta: no reconstruye anatomía infantil ni cambios de volumen. Las etapas son categorías educativas sin límites de edad universales.";
export const SCENARIO_CONTEXTS: Record<string, string> = {
  fear: "Caso ficticio: una persona escucha un ruido al regresar de noche. La historia del lugar, la compañía y las posibilidades de pedir ayuda modifican el significado de la situación.",
  anger:
    "Caso ficticio: un equipo enfrenta una distribución desigual de tareas. Sentir enojo no determina una conducta; importan los acuerdos, recursos y relaciones de poder.",
  sadness:
    "Caso ficticio: una persona vive lejos de sus vínculos después de migrar. Recuerdos, pérdidas, proyectos y condiciones de comunicación forman parte del contexto.",
  joy: "Caso ficticio: una comunidad concluye un proyecto compartido. La alegría puede relacionarse con significados y vínculos diversos, no con una cantidad de dopamina.",
  anxiety:
    "Caso ficticio: alguien espera una respuesta laboral mientras organiza cuidados. La incertidumbre y las condiciones materiales participan en la experiencia.",
  stress:
    "Caso ficticio: un traslado largo, trabajo informal y responsabilidades de cuidado se acumulan. No todo depende de regularse individualmente: también importan recursos y decisiones colectivas.",
  motivation:
    "Caso ficticio: una persona estudia después de su jornada de trabajo. La motivación interactúa con metas, cansancio, apoyos y acceso a tiempo y materiales.",
  attachment:
    "Caso ficticio: una red de cuidado acompaña a una persona en un cambio de vivienda. Los vínculos no se explican por una sola molécula.",
  reward:
    "Caso ficticio: un resultado distinto del esperado modifica lo que alguien aprende de una actividad. Este ejemplo no mide el error de predicción de una persona.",
  learning:
    "Caso ficticio: un taller comunitario permite practicar una habilidad y recibir apoyos. No existe una sola red exclusiva de todo aprendizaje.",
  memory:
    "Caso ficticio: un olor recuerda una celebración familiar. Contexto, significado y formas de recordar pueden variar entre personas.",
  regulation:
    "Caso ficticio: ante un conflicto, alguien busca conversación y un espacio seguro. La regulación involucra procesos corporales, cognitivos y sociales.",
  decisions:
    "Caso ficticio: elegir entre dos empleos implica ingresos, cuidados, transporte y proyectos. Ningún resaltado cerebral decide por la persona.",
};
