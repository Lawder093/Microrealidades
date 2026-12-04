export const EMOTION_GAME_VERSION = "1.0";
export const EMOTION_GAME_PATH = "/proyectos/bolitas-de-emocion";
export type EmotionId =
  | "alegria"
  | "tristeza"
  | "miedo"
  | "enojo"
  | "sorpresa"
  | "asco"
  | "confianza"
  | "anticipacion";
export type Emotion = {
  id: EmotionId;
  name: string;
  color: string;
  image: string;
  imageDescription: string;
  explanation: string;
  invitation: string;
  question: string;
};

/** Colores de identidad gráfica; no son asociaciones psicológicas universales. */
export const EMOTIONS: readonly Emotion[] = [
  {
    id: "alegria",
    name: "Alegría",
    color: "#EBC34F",
    image: "/images/bolitas-de-emocion/dot.alegria.jpg",
    imageDescription:
      "Bolita amarilla con textura de tejido, ojos azules mirando hacia arriba y una sonrisa abierta con dos dientes, sobre fondo negro.",
    explanation:
      "La alegría puede aparecer cuando algo nos gusta, disfrutamos un momento o compartimos con alguien.",
    invitation:
      "¿Cómo mostrarías la alegría? Puedes abrir los brazos, inventar un gesto, decir una palabra o dibujarla.",
    question:
      "¿Qué podría pasar en un día de juego para que un personaje sienta alegría?",
  },
  {
    id: "tristeza",
    name: "Tristeza",
    color: "#7399C4",
    image: "/images/bolitas-de-emocion/dot.tristeza.jpg",
    imageDescription:
      "Bolita azul de textura tejida, con contorno redondeado, cejas levantadas hacia el centro, ojos caídos y lágrimas, sobre fondo negro.",
    explanation:
      "La tristeza puede aparecer cuando extrañamos a alguien, perdemos algo o vivimos un momento difícil. Podemos buscar compañía.",
    invitation:
      "¿Cómo podría expresarse la tristeza? Puedes usar una postura, palabras, un dibujo o simplemente observar.",
    question:
      "Si a un personaje se le pierde algo importante, ¿qué podría ayudarle a sentirse acompañado?",
  },
  {
    id: "miedo",
    name: "Miedo",
    color: "#A18BC4",
    image: "/images/bolitas-de-emocion/dot.miedo.jpg",
    imageDescription:
      "Bolita morada de textura tejida y forma alargada, con ojos blancos grandes, pupilas ovaladas y una boca roja ondulada, sobre fondo negro.",
    explanation:
      "El miedo puede aparecer cuando algo nos parece peligroso o desconocido. Podemos pedir ayuda y buscar seguridad.",
    invitation:
      "Si te apetece, inventa una forma suave de mostrar el miedo con el cuerpo, el rostro, palabras o un dibujo.",
    question:
      "Si un lugar es nuevo para un personaje, ¿qué podría ayudarle a sentirse más seguro?",
  },
  {
    id: "enojo",
    name: "Enojo",
    color: "#D66B70",
    image: "/images/bolitas-de-emocion/dot.enojo.jpg",
    imageDescription:
      "Bolita roja de textura tejida y contorno con puntas, cejas inclinadas hacia el centro, ojos blancos grandes y boca abierta con dientes, sobre fondo negro.",
    explanation:
      "El enojo puede aparecer cuando algo nos molesta o nos parece injusto. Podemos expresarlo cuidándonos y cuidando a las demás personas.",
    invitation:
      "¿Cómo representarías el enojo sin lastimar? Puedes inventar una postura, decir lo que necesitas o dibujar sus formas.",
    question:
      "Si algo no sale como un personaje esperaba, ¿cómo podría decir lo que necesita sin lastimar?",
  },
  {
    id: "sorpresa",
    name: "Sorpresa",
    color: "#E8A35C",
    image: "/images/bolitas-de-emocion/dot.sorpresa.jpg",
    imageDescription:
      "Bolita naranja de textura tejida, con cejas altas, ojos blancos redondos y una boca muy abierta que muestra un diente, sobre fondo negro.",
    explanation:
      "La sorpresa puede aparecer cuando ocurre algo que no esperábamos. Puede sentirse agradable, incómoda o de otras maneras.",
    invitation:
      "¿Cómo sería tu sorpresa inventada? Puedes probar un gesto, mover las manos, contarla o dibujarla.",
    question:
      "¿Qué sorpresa podría encontrar un personaje al abrir una caja? ¿Cómo cambiaría según lo que hay dentro?",
  },
  {
    id: "asco",
    name: "Asco",
    color: "#9BA65B",
    image: "/images/bolitas-de-emocion/dot.asco.jpg",
    imageDescription:
      "Bolita verde con textura de tejido, ojos de pupilas dibujadas con garabatos, cejas inclinadas y boca fruncida, sobre fondo negro.",
    explanation:
      "El asco puede aparecer ante algo que nos resulta desagradable, como un olor. No todas las personas sienten lo mismo ante las mismas cosas.",
    invitation:
      "Si quieres, inventa una expresión de asco, una palabra o un dibujo. Podemos hacerlo respetando los gustos de otras personas.",
    question:
      "Si un olor le desagrada a un personaje, ¿cómo podría expresarlo con respeto?",
  },
  {
    id: "confianza",
    name: "Confianza",
    color: "#65B4A4",
    image: "/images/bolitas-de-emocion/dot.confianza.jpg",
    imageDescription:
      "Bolita turquesa de textura tejida, con ojos cerrados, una sonrisa pequeña y una mariposa morada en la parte superior, sobre fondo negro.",
    explanation:
      "La confianza puede crecer cuando sentimos que alguien nos escucha, nos cuida y respeta lo que necesitamos y nuestros límites.",
    invitation:
      "¿Cómo mostrarías que te sientes acompañado? Puedes elegir un gesto, una postura, palabras o un dibujo.",
    question:
      "¿Qué puede hacer una persona para que un personaje se sienta escuchado y acompañado?",
  },
  {
    id: "anticipacion",
    name: "Anticipación",
    color: "#D68BB5",
    image: "/images/bolitas-de-emocion/dot.anticipacion.jpg",
    imageDescription:
      "Bolita rosada de textura tejida, con un sombrero pequeño, ojos grandes mirando hacia un lado y las manos juntas, sobre fondo negro.",
    explanation:
      "La anticipación puede aparecer cuando imaginamos o esperamos algo que va a suceder. Podemos sentir curiosidad, ganas o muchas cosas a la vez.",
    invitation:
      "¿Cómo mostrarías que esperas algo? Puedes mirar hacia delante, inventar un movimiento, decirlo o dibujarlo.",
    question:
      "Si mañana hay una actividad nueva, ¿qué imagina un personaje y qué le gustaría preguntar?",
  },
];
export const EMOTION_BY_ID = Object.fromEntries(
  EMOTIONS.map((emotion) => [emotion.id, emotion]),
) as Record<EmotionId, Emotion>;
export const FINAL_MESSAGE =
  "Todas las emociones tienen un lugar. Podemos sentirlas y expresarlas de diferentes maneras";
export const EDUCATOR_REFERENCE = {
  text: "Plutchik, R. (1980). Emotion: A Psychoevolutionary Synthesis. Harper & Row.",
  url: "https://catalog.library.tamu.edu/Record/in00000120708/Details",
};
