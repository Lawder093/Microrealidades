import type { Cartography, Category, MapData } from "./model";
const id = (n: number) =>
  "10000000-0000-4000-8000-" + String(n).padStart(12, "0");
export const dimensions = [
  [
    "Experiencia personal y subjetividad",
    "¿Qué experiencias, deseos o preocupaciones quieres situar en este momento?",
  ],
  [
    "Relaciones familiares y afectivas",
    "¿Qué vínculos y configuraciones familiares son relevantes para ti, sin necesitar nombres reales?",
  ],
  [
    "Educación y desarrollo",
    "¿Qué espacios de aprendizaje existen y qué condiciones facilitan o dificultan tu participación?",
  ],
  [
    "Trabajo, economía y condiciones materiales",
    "¿Cómo se relacionan el trabajo remunerado o no remunerado, los ingresos, los tiempos y las condiciones materiales?",
  ],
  [
    "Salud, cuidados y acceso a servicios",
    "¿Qué redes sostienen los cuidados y qué barreras de acceso identificas? No necesitas registrar diagnósticos.",
  ],
  [
    "Comunidad, territorio y cultura",
    "¿Qué lugares, prácticas culturales o redes comunitarias tienen sentido en tu vida cotidiana? Evita domicilios concretos.",
  ],
  [
    "Instituciones, poder y desigualdades",
    "¿Qué decisiones institucionales, derechos o desigualdades influyen en tus posibilidades de actuar?",
  ],
  [
    "Recursos, capacidades y proyectos colectivos",
    "¿Qué recursos compartidos y proyectos podrían contribuir a transformar una situación?",
  ],
] as const;
export const criticalQuestions = [
  "¿Qué condiciones facilitan o limitan tu participación?",
  "¿Qué relaciones contribuyen a tu autonomía?",
  "¿Qué recursos existen en tu comunidad?",
  "¿Qué situaciones podrían transformarse colectivamente?",
  "¿Qué factores dependen de decisiones personales y cuáles requieren cambios institucionales o comunitarios?",
];
export function initialCategories(): Category[] {
  return dimensions.map(([name], i) => ({
    id: id(i + 1),
    name,
    color: (
      [
        "blue",
        "pink",
        "yellow",
        "blue",
        "pink",
        "yellow",
        "ink",
        "blue",
      ] as const
    )[i],
    symbol: (["circle", "diamond", "square"] as const)[i % 3],
    glyph: String(i + 1),
  }));
}
export function newCartography(
  mode: Cartography["mode"] = "free",
): Cartography {
  return {
    format: "microrealidades-cartography",
    schemaVersion: 1,
    id: crypto.randomUUID(),
    mode,
    map: {
      title: "Mi cartografía",
      reflection: "",
      categories: initialCategories(),
      nodes: [],
      edges: [],
    },
    snapshots: [],
  };
}
export const learningCases = [
  {
    title: "Cuidados y participación en una comunidad rural",
    text: "Situación completamente ficticia. Una persona adulta combina el cultivo familiar, cuidados compartidos y una asamblea comunitaria. El transporte y los horarios del centro de salud condicionan su participación. La comunidad propone dialogar sobre una ruta colectiva de traslado. No representa a una población real ni permite generalizaciones.",
    nodes: [
      ["Experiencias y proyectos", 0],
      ["Red de cuidados", 4],
      ["Cultivo familiar", 3],
      ["Asamblea comunitaria", 5],
      ["Transporte disponible", 3],
      ["Centro de salud", 6],
      ["Traslado colectivo propuesto", 7],
    ],
    links: [
      [0, 1, "reciprocity"],
      [0, 2, "dependency"],
      [1, 3, "support"],
      [4, 5, "tension"],
      [3, 6, "support"],
      [6, 4, "support"],
    ],
  },
  {
    title: "Migración, trabajo informal y redes de apoyo",
    text: "Situación completamente ficticia. Una persona adulta que cambió de ciudad vende alimentos, mantiene vínculos a distancia y participa en una red vecinal. Los tiempos de trabajo, las reglas municipales y el acceso a espacios educativos generan acuerdos y tensiones. Nadie necesita introducir nombres, nacionalidades o documentos reales.",
    nodes: [
      ["Proyecto de vida", 0],
      ["Vínculos a distancia", 1],
      ["Venta de alimentos", 3],
      ["Red vecinal", 5],
      ["Reglas municipales", 6],
      ["Espacio de aprendizaje", 2],
      ["Organización de comerciantes", 7],
    ],
    links: [
      [0, 1, "ambivalence"],
      [0, 2, "dependency"],
      [3, 0, "support"],
      [4, 2, "tension"],
      [3, 5, "reciprocity"],
      [6, 4, "tension"],
    ],
  },
  {
    title: "Aprendizaje y proyecto colectivo urbano",
    text: "Situación completamente ficticia. Un grupo de personas adultas estudiantes organiza una biblioteca comunitaria. Concilian estudio, empleo y cuidados en familias diversas; negocian acceso a un local y horarios. El mapa permite preguntar qué depende del grupo y qué requiere acuerdos institucionales, sin medir capacidades psicológicas.",
    nodes: [
      ["Aprender y participar", 0],
      ["Estudio compartido", 2],
      ["Empleo y horarios", 3],
      ["Acuerdos de cuidados", 4],
      ["Biblioteca comunitaria", 7],
      ["Acceso al local", 6],
    ],
    links: [
      [1, 0, "support"],
      [2, 1, "tension"],
      [3, 1, "support"],
      [0, 4, "reciprocity"],
      [4, 5, "dependency"],
    ],
  },
] as const;
export function learningMap(index: number): Cartography {
  const source = learningCases[index];
  if (!source) throw Error("Caso inexistente.");
  const categories = initialCategories(),
    nodes = source.nodes.map(([label, dimension], i) => ({
      id: id(100 + i),
      label,
      categoryId: categories[dimension].id,
      x: (i % 3) * 310,
      y: Math.floor(i / 3) * 260,
      description:
        "Elemento del caso ficticio; su significado se conversa y puede modificarse.",
      question: dimensions[dimension][1],
      reflection: "",
    }));
  const map: MapData = {
    title: source.title,
    reflection: source.text,
    categories,
    nodes,
    edges: source.links.map(([from, to, kind], i) => ({
      id: id(200 + i),
      from: nodes[from].id,
      to: nodes[to].id,
      kind,
      label: "",
      description:
        "Conexión propuesta para discutir en este caso ficticio, no resultado de una investigación.",
    })),
  };
  return {
    format: "microrealidades-cartography",
    schemaVersion: 1,
    id: id(500 + index),
    mode: "learning",
    map,
    snapshots: [],
  };
}
