export type Project = {
  number: string;
  slug: string;
  href?: string;
  title: string;
  text: string;
  description: string;
  color: "pink" | "blue" | "yellow";
  status: string;
  area: string;
  visual?: "brain" | "emotions";
  actionLabel?: string;
};

export const projects: Project[] = [
  {
    number: "01",
    slug: "acompanamiento-educativo-critico",
    title: "Acompañamiento Educativo Crítico",
    text: "Una propuesta para formar acompañantes y fortalecer comunidades educativas desde una mirada situada y no patologizante.",
    description: "Un espacio para pensar cómo acompañamos los procesos educativos, cuidando el contexto, los vínculos y las múltiples formas de aprender.",
    color: "pink",
    status: "En desarrollo",
    area: "Educación · Comunidad",
  },
  {
    number: "02",
    slug: "vidovic-01",
    title: "Vidovic 01",
    text: "Herramientas digitales para observar procesos psicológicos sin reducir a las personas a una puntuación.",
    description: "Un laboratorio de herramientas digitales para mirar procesos psicológicos con más matices, tiempo y conversación.",
    color: "blue",
    status: "En desarrollo",
    area: "Psicología · Tecnología",
  },
  {
    number: "03",
    slug: "escultismo-critico-popular",
    title: "Escultismo Crítico Popular",
    text: "Experiencias educativas comunitarias construidas desde los territorios y las realidades de América Latina.",
    description: "Experiencias para recuperar el juego, la organización y la vida al aire libre como prácticas de transformación colectiva.",
    color: "yellow",
    status: "En desarrollo",
    area: "Territorio · Organización",
  },
];

export const microrealidadesProject: Project = {
  number: "04",
  slug: "cerebro",
  href: "/proyectos/cerebro",
  title: "Cerebro",
  text: "Atlas neurocientífico 3D para explorar anatomía, conexiones y procesos psicológicos.",
  description: "Atlas educativo de neuroanatomía, neurotransmisión y organismo, con superficies 3D y esquemas explicativos. No diagnóstico.",
  color: "blue",
  status: "Explorar",
  area: "Neurociencia · Educación",
  visual: "brain",
};

export const emotionBallsProject: Project = {
  number: "05",
  slug: "bolitas-de-emocion",
  href: "/proyectos/bolitas-de-emocion",
  title: "Bolitas de emoción",
  text: "Minijuego interactivo para reconocer, comprender y expresar emociones durante la infancia.",
  description: "Una experiencia psicoeducativa para explorar ocho emociones con educadores, mediante ilustraciones, representación y conversación.",
  color: "yellow",
  status: "Gratuito",
  area: "Psicología y educación",
  visual: "emotions",
  actionLabel: "Explorar proyecto",
};

export const genogramProject: Project = {
  number: "06",
  slug: "genograma",
  href: "/proyectos/genograma",
  title: "Genograma",
  text: "Comprender nuestra historia, reconocer nuestros vínculos.",
  description: "Herramienta abierta y gratuita para representar estructuras familiares y vínculos. Tus datos permanecen en tu navegador.",
  color: "blue",
  status: "Gratuito · Experimental",
  area: "Psicología · Comunidad",
  actionLabel: "Explorar proyecto",
};

export const cartographyProject: Project = {
  number: "07",
  slug: "cartografia-de-microrealidades",
  href: "/proyectos/cartografia-de-microrealidades",
  title: "Cartografía de Microrealidades",
  text: "Explora relaciones, recursos y condiciones de la vida cotidiana desde una perspectiva situada.",
  description: "Herramienta gratuita de exploración psicosocial, con mapas y versiones locales. No es una evaluación psicológica.",
  color: "blue",
  status: "Prototipo experimental v0.1",
  area: "Psicología · Territorio · Comunidad",
  actionLabel: "Explorar proyecto",
};

export const projectsForIndex: Project[] = [
  ...projects,
  microrealidadesProject,
  emotionBallsProject,
  genogramProject,
  cartographyProject,
];

export function getProject(slug: string) {
  return projects.find((project) => project.slug === slug);
}
