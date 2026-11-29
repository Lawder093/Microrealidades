import type { RefObject } from "react";
import { EDUCATOR_REFERENCE } from "@/lib/emotions/data";
import styles from "./emotion-game.module.css";

export function EducatorGuide({
  dialogRef,
  titleId,
}: {
  dialogRef: RefObject<HTMLDialogElement | null>;
  titleId: string;
}) {
  return (
    <dialog ref={dialogRef} className={styles.guide} aria-labelledby={titleId}>
      <div className={styles.guideTop}>
        <span className={styles.eyebrow}>Para acompañar el juego</span>
        <form method="dialog">
          <button className={styles.secondary} type="submit">
            Cerrar guía
          </button>
        </form>
      </div>
      <h2 id={titleId}>
        Una conversación,
        <br />
        <em>muchas maneras de sentir.</em>
      </h2>
      <p>
        Bolitas de emoción es una herramienta psicoeducativa para explorar
        palabras y experiencias con una persona educadora. Su finalidad es
        acompañar el reconocimiento y la expresión; no es una prueba ni una
        herramienta diagnóstica.
      </p>
      <ol className={styles.guideSteps}>
        <li>
          <strong>Nombrar.</strong> Lean juntos la emoción escrita en grande. La
          persona educadora puede decir la palabra en voz alta.
        </li>
        <li>
          <strong>Reconocer.</strong> Exploren las tres bolitas y las pistas de
          sus dibujos: ojos, boca y postura. La coincidencia se refiere al
          personaje dibujado, no a lo que siente quien juega.
        </li>
        <li>
          <strong>Representar.</strong> Inviten a usar rostro, cuerpo, palabras
          o dibujo. También pueden observar o continuar sin representar.
        </li>
        <li>
          <strong>Contextualizar.</strong> Imaginen situaciones cotidianas y
          conversen sobre lo que podría necesitar el personaje. No hace falta
          contar experiencias personales.
        </li>
      </ol>
      <h3>Las expresiones no son un diccionario universal</h3>
      <p>
        Una emoción puede expresarse de muchas maneras según la persona, su
        cultura y el contexto. Los gestos de estas ilustraciones son una
        elección artística: no permiten saber con certeza qué siente otra
        persona. Escuchen su propia explicación y respeten si prefiere no
        participar o no compartir.
      </p>
      <h3>Un marco para explorar</h3>
      <p>
        La selección de ocho emociones toma como referencia el modelo de Robert
        Plutchik. Es una propuesta conceptual, no una lista exhaustiva de todo
        lo que podemos sentir. Los colores son decisiones de identidad gráfica
        del juego, no asociaciones psicológicas universales.
      </p>
      <p className={styles.reference}>
        {EDUCATOR_REFERENCE.text}{" "}
        <a
          href={EDUCATOR_REFERENCE.url}
          target="_blank"
          rel="noreferrer noopener"
        >
          Consultar referencia ↗
        </a>
      </p>
      <h3>Privacidad y autonomía</h3>
      <p>
        El juego es público y gratuito. No pide datos personales, no utiliza
        cámara ni micrófono y no guarda respuestas ni realiza seguimiento
        individual. El recorrido permanece solo en memoria mientras esta página
        está abierta. Pueden hacer pausas, cerrar el juego o volver a empezar
        cuando quieran.
      </p>
    </dialog>
  );
}
