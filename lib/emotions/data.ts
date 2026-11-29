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
    image: "/images/bolitas-de-emocion/alegria.svg",
    imageDescription:
      "Bolita con ojos curvados, una sonrisa amplia y los brazos abiertos hacia arriba.",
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
    image: "/images/bolitas-de-emocion/tristeza.svg",
    imageDescription:
      "Bolita con los extremos de la boca hacia abajo, una pequeña lágrima y los brazos caídos.",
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
    image: "/images/bolitas-de-emocion/miedo.svg",
    imageDescription:
      "Bolita con ojos muy abiertos, cejas levantadas, boca pequeña y las manos juntas cerca del cuerpo.",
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
    image: "/images/bolitas-de-emocion/enojo.svg",
    imageDescription:
      "Bolita con cejas inclinadas hacia el centro, una boca apretada y los brazos doblados a los lados.",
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
    image: "/images/bolitas-de-emocion/sorpresa.svg",
    imageDescription:
      "Bolita con cejas altas, ojos redondos, boca abierta en forma de círculo y los brazos levantados.",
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
    image: "/images/bolitas-de-emocion/asco.svg",
    imageDescription:
      "Bolita con ojos entrecerrados, nariz arrugada, boca torcida y una mano extendida hacia un lado.",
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
    image: "/images/bolitas-de-emocion/confianza.svg",
    imageDescription:
      "Bolita con ojos relajados, sonrisa pequeña, una mano cerca del pecho y otra abierta hacia delante.",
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
    image: "/images/bolitas-de-emocion/anticipacion.svg",
    imageDescription:
      "Bolita inclinada hacia delante, con una ceja levantada, la mirada hacia un lado y una mano señalando lo que viene.",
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
