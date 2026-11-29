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
  title: "Microrealidades",
  text: "Una experiencia para observar el pensamiento en movimiento, entre anatomía, percepción y tecnología.",
  description: "Una experiencia visual para observar el pensamiento en movimiento desde una mirada humana, científica e introspectiva.",
  color: "blue",
  status: "Explorar",
  area: "Psicología · Experiencia",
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

export const projectsForIndex: Project[] = [...projects, microrealidadesProject, emotionBallsProject];

export function getProject(slug: string) {
  return projects.find((project) => project.slug === slug);
}
