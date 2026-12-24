// Programa solicitado por el responsable del AEC; no sustituye los textos ni reactivos del prototipo.
export const AEC_PATH = "/proyectos/acompanamiento-educativo-critico";
export const communities = [
  {
    id: "ronda",
    name: "Ronda de Haditas y Duendes",
    ages: "3 a 6 años",
    topics: [
      "Cuadrillas",
      "Marco simbólico, juego y exploración",
      "Autonomía acompañada y participación familiar",
      "Promesa, Alitas, Arcoíris y Mano Dorada",
    ],
  },
  {
    id: "manada",
    name: "Manada de Lobitas y Lobitos",
    ages: "7 a 11 años",
    topics: [
      "Seisenas y Consejo de Roca",
      "Marco simbólico de la selva",
      "Cooperación y aprendizaje entre pares",
      "Promesa, Primera Estrella, Segunda Estrella y Lobo Rampante",
    ],
  },
  {
    id: "tropa",
    name: "Tropa de Scouts",
    ages: "12 a 17 años",
    topics: [
      "Patrullas, Guías, Subguías y Corte de Honor",
      "Liderazgo horizontal y participación adolescente",
      "Promesa o Tercera Clase, Segunda Clase y Primera Clase",
      "Guerrero Águila e insignias de habilidades y destrezas",
    ],
  },
  {
    id: "clan",
    name: "Clan de Rovers",
    ages: "17 a 21 años",
    topics: [
      "Equipos, Pilotos y Consejo de Clan",
      "Aprendizaje mutuo, autonomía y servicio comunitario",
      "Rutas para ser Escudero y Rover",
      "Puente, Camino y Rosa, Investidura y especialidades",
    ],
  },
] as const;
export type CommunityId = (typeof communities)[number]["id"];
export const commonModules = [
  {
    id: "historia",
    title: "Historia e identidad",
    count: 3,
    topics: [
      "Origen del escultismo e historia del Grupo Primero de Puebla",
      "Transición al Escultismo Crítico Popular",
      "Identidad y finalidad educativa",
    ],
  },
  {
    id: "pedagogia",
    title: "Fundamentos pedagógicos",
    count: 3,
    topics: [
      "Educación popular, conscienciación y pedagogía crítica",
      "Diálogo, humanización y aprender haciendo",
      "Acompañar sin sustituir la autonomía",
    ],
  },
  {
    id: "comunalidad",
    title: "Comunalidad",
    count: 3,
    topics: [
      "Territorio, poder, trabajo y fiesta",
      "Participación y construcción colectiva",
      "Contextualización de las prácticas educativas",
    ],
  },
  {
    id: "organizacion",
    title: "Organización y progresión",
    count: 2,
    topics: [
      "CDE, comunidades y consejos",
      "Funciones pedagógicas, administrativas y de mentoría",
      "Progresión personal-comunal, áreas de desarrollo, emergencias globales y rutas críticas",
    ],
  },
  {
    id: "proteccion",
    title: "Protección de niñas, niños y adolescentes",
    count: 5,
    topics: [
      "Responsabilidades adultas y protección física y emocional",
      "Límites, privacidad, prevención de abusos y discriminación",
      "Comunicación y actuación institucional ante riesgos",
    ],
  },
  {
    id: "servicio",
    title: "Servicio social y Acompañamiento Educativo Crítico",
    count: 2,
    topics: [
      "Responsabilidades y trabajo interdisciplinario",
      "Observación situada y mediación educativa",
      "Límites frente a la intervención clínica y comunicación con Maestres Educadores",
    ],
  },
] as const;
export const modulePlan = [
  ...commonModules.map((m) => ({
    ...m,
    community: null as CommunityId | null,
  })),
  ...communities.flatMap((c) => [
    {
      id: c.id + "-identidad",
      title: c.name + ": organización y acompañamiento",
      count: 4,
      community: c.id,
      topics: [...c.topics.slice(0, 2)],
    },
    {
      id: c.id + "-progresion",
      title: c.name + ": progresión y práctica educativa",
      count: 4,
      community: c.id,
      topics: [...c.topics.slice(2)],
    },
  ]),
];
export const requestedSources = [
  [
    "operativa",
    "Martínez Hernández y Wild — Guía Operativa para Grupos Escultistas Comunales",
  ],
  [
    "progresion",
    "Martínez Hernández, Ramírez, Contreras, Aluci y Chantez — Guía de Progresión para Maestres Educadores",
  ],
  [
    "aprendiz",
    "Martínez Hernández — Guía para el Educador Aprendiz de la Comunidad de Tropa",
  ],
  ["tercera-clase", "Manual de Tercera Clase de Tropa"],
  ["reglamento", "Reglamento de la CCEP"],
  ["proteccion", "Políticas de Protección a Menores de la CCEP"],
  ["uniforme", "Uniforme de las Comunidades Educativas de la CCEP"],
] as const;
