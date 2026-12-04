"use client";

import { EmotionArtwork } from "./emotion-artwork";
import Link from "next/link";
import {
  useEffect,
  useId,
  useReducer,
  useRef,
  type CSSProperties,
} from "react";
import {
  EMOTIONS,
  EMOTION_BY_ID,
  EMOTION_GAME_VERSION,
  FINAL_MESSAGE,
} from "@/lib/emotions/data";
import {
  createEmotionRounds,
  emotionGameReducer,
  type EmotionGameState,
} from "@/lib/emotions/game";
import { EmotionPictureOptions } from "./emotion-picture-options";
import { EducatorGuide } from "./educator-guide";
import styles from "./emotion-game.module.css";

const initialState: EmotionGameState = { screen: "welcome" };
const journey = ["Nombrar", "Reconocer", "Representar", "Contextualizar"];

export function EmotionGame() {
  const [state, dispatch] = useReducer(emotionGameReducer, initialState);
  const guide = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const gamePanel = useRef<HTMLDivElement>(null);
  const id = useId();
  const roundIndex = state.screen === "playing" ? state.roundIndex : -1;
  const phase = state.screen === "playing" ? state.phase : null;
  const round =
    state.screen === "playing" ? state.rounds[state.roundIndex] : null;
  const emotion = round ? EMOTION_BY_ID[round.emotionId] : null;
  useEffect(() => {
    if (state.screen === "welcome") return;
    heading.current?.focus({ preventScroll: true });
    // Al cambiar de fase en teléfono, conservar el personaje a la vista junto a la pregunta.
    if (
      state.screen === "playing" &&
      window.matchMedia("(max-width: 640px)").matches
    ) {
      gamePanel.current?.scrollIntoView({
        block: "start",
        behavior: "instant",
      });
    } else {
      heading.current?.scrollIntoView({
        block: "nearest",
        behavior: "instant",
      });
    }
  }, [state.screen, roundIndex, phase]);
  function start() {
    dispatch({ type: "start", rounds: createEmotionRounds() });
  }
  function openGuide() {
    if (guide.current && !guide.current.open) guide.current.showModal();
  }

  return (
    <section className={styles.world} aria-label="Bolitas de emoción">
      {state.screen !== "welcome" && (
        <h1 className={styles.srOnly}>Bolitas de emoción</h1>
      )}
      <div className={styles.topbar}>
        <Link href="/proyectos" className={styles.back}>
          ↖ Proyectos
        </Link>
        <span className={styles.version}>
          Juego gratuito · v{EMOTION_GAME_VERSION}
        </span>
        {state.screen !== "welcome" && (
          <button
            type="button"
            className={styles.guideLink}
            onClick={openGuide}
          >
            Guía para educadores
          </button>
        )}
      </div>
      <div ref={gamePanel} className={styles.game}>
        {state.screen === "welcome" && (
          <div className={styles.welcome}>
            <div className={styles.welcomeCopy}>
              <p className={styles.eyebrow}>
                Psicología y educación · Para compartir
              </p>
              <h1>
                Bolitas de
                <br />
                <em>emoción.</em>
              </h1>
              <p className={styles.subtitle}>
                Descubre, reconoce y expresa tus emociones.
              </p>
              <p className={styles.intro}>
                Ocho personajes, muchas maneras de sentir. Un juego para
                explorar con una persona educadora, a tu propio ritmo.
              </p>
              <div className={styles.actions}>
                <button
                  type="button"
                  className={styles.primary}
                  onClick={start}
                >
                  Comenzar
                </button>
                <button
                  type="button"
                  className={styles.secondary}
                  onClick={openGuide}
                >
                  Guía para educadores
                </button>
              </div>
              <p className={styles.privacy}>
                Sin registro. El juego no pide datos ni guarda respuestas.
              </p>
            </div>
            <div className={styles.friends} aria-hidden="true">
              {EMOTIONS.map((entry, index) => (
                <div
                  key={entry.id}
                  className={styles.friend}
                  style={
                    {
                      "--tilt": `${index % 2 === 0 ? -2 : 2}deg`,
                    } as CSSProperties
                  }
                >
                  <EmotionArtwork emotion={entry} decorative />
                </div>
              ))}
              <span className={styles.paperNote}>Aquí caben todas.</span>
            </div>
            <div className={styles.journey} aria-label="Recorrido del juego">
              {journey.map((step) => (
                <span key={step}>
                  {step}
                </span>
              ))}
            </div>
          </div>
        )}
        {state.screen === "playing" && emotion && round && (
          <>
            <div className={styles.roundTop}>
              <span className={styles.playNote}>Un ratito para sentir</span>
              <div className={styles.progress}>
                <span>
                  Bolita {state.roundIndex + 1} de {state.rounds.length}
                </span>
                <div className={styles.pebbleTrail} aria-hidden="true">
                  {state.rounds.map((entry, index) => (
                    <span
                      key={entry.emotionId}
                      className={index <= state.roundIndex ? styles.pebbleVisited : undefined}
                      data-current={index === state.roundIndex || undefined}
                    />
                  ))}
                </div>
                <progress
                  className={styles.srOnly}
                  value={state.roundIndex + 1}
                  max={state.rounds.length}
                  aria-label={`Avance: bolita ${state.roundIndex + 1} de ${state.rounds.length}`}
                />
              </div>
            </div>
            <div
              className={`${styles.round} ${state.phase === "recognize" ? styles.choiceRound : ""}`}
              key={`${state.roundIndex}-${state.phase}`}
              style={{ "--emotion-color": emotion.color } as CSSProperties}
            >
              {state.phase !== "recognize" && (
                <figure className={styles.character}>
                  <EmotionArtwork emotion={emotion} />
                  <figcaption>
                    Una ilustración, muchas formas de expresarse.
                  </figcaption>
                </figure>
              )}
              <div className={styles.activity}>
                {state.phase === "recognize" && (
                  <>
                    <h2
                      ref={heading}
                      tabIndex={-1}
                      className={styles.emotionWord}
                    >
                      {emotion.name}
                    </h2>
                    <p className={styles.hint}>
                      Hay tres bolitas esperando. ¿Cuál crees que se siente así?
                    </p>
                    <EmotionPictureOptions
                      options={round.options}
                      onChoose={(option) =>
                        dispatch({
                          type: "answer",
                          roundIndex: state.roundIndex,
                          emotionId: option,
                        })
                      }
                    />
                    <p
                      className={styles.feedback}
                      role="status"
                      aria-live="polite"
                      aria-atomic="true"
                    >
                      {state.tryAgain
                        ? "Esa también tiene su propia historia. Miremos otra vez: ¿cuál se parece a la emoción que buscamos? Tómate tu tiempo."
                        : ""}
                    </p>
                  </>
                )}
                {state.phase === "represent" && (
                  <>
                    <p className={styles.playNote}>¡La encontramos!</p>
                    <h2 ref={heading} tabIndex={-1}>
                      Esta bolita representa{" "}
                      <em>{emotion.name.toLocaleLowerCase("es")}.</em>
                    </h2>
                    <p className={styles.explanation}>{emotion.explanation}</p>
                    <div className={styles.prompt}>
                      <h3>¡Ahora, a tu manera!</h3>
                      <p>{emotion.invitation}</p>
                      <ul aria-label="Formas de representar">
                        <li>Rostro</li>
                        <li>Cuerpo</li>
                        <li>Palabras</li>
                        <li>Dibujo</li>
                      </ul>
                    </div>
                    <div className={styles.actions}>
                      <button
                        type="button"
                        className={styles.primary}
                        onClick={() =>
                          dispatch({
                            type: "discuss",
                            roundIndex: state.roundIndex,
                          })
                        }
                      >
                        Vamos a conversar
                      </button>
                      <button
                        type="button"
                        className={styles.textButton}
                        onClick={() =>
                          dispatch({
                            type: "discuss",
                            roundIndex: state.roundIndex,
                          })
                        }
                      >
                        Continuar sin representarla
                      </button>
                    </div>
                  </>
                )}
                {state.phase === "context" && (
                  <>
                    <p className={styles.playNote}>Imaginemos juntos</p>
                    <h2 ref={heading} tabIndex={-1}>
                      Una emoción,
                      <br />
                      <em>una historia.</em>
                    </h2>
                    <p className={styles.emotionTag}>{emotion.name}</p>
                    <p className={styles.question}>{emotion.question}</p>
                    <p className={styles.hint}>
                      Conversemos. Podemos inventar una historia o pensar en
                      algo que nos haya pasado. Si prefieres escuchar, también está bien.
                    </p>
                    <button
                      type="button"
                      className={styles.primary}
                      onClick={() =>
                        dispatch({ type: "next", roundIndex: state.roundIndex })
                      }
                    >
                      {state.roundIndex === state.rounds.length - 1
                        ? "Terminar el recorrido"
                        : "Continuar"}
                    </button>
                  </>
                )}
              </div>
            </div>
          </>
        )}
        {state.screen === "complete" && (
          <div className={styles.complete}>
            <div className={styles.finalFriends} aria-hidden="true">
              {EMOTIONS.map((entry) => (
                <EmotionArtwork
                  key={entry.id}
                  emotion={entry}
                  decorative
                  size={100}
                />
              ))}
            </div>
            <p className={styles.playNote}>Gracias por jugar y compartir</p>
            <h2 ref={heading} tabIndex={-1}>
              Cada emoción
              <br />
              <em>tiene un lugar.</em>
            </h2>
            <p className={styles.finalMessage}>{FINAL_MESSAGE}</p>
            <div className={styles.actions}>
              <button type="button" className={styles.primary} onClick={start}>
                Volver a jugar
              </button>
              <Link href="/proyectos" className={styles.secondary}>
                Regresar a Proyectos
              </Link>
            </div>
          </div>
        )}
      </div>
      <p className={styles.scope}>
        Una experiencia psicoeducativa de Microrealidades. Las expresiones de
        los personajes son ilustrativas; cada persona puede sentir y expresarse
        de distintas maneras.
      </p>
      <EducatorGuide dialogRef={guide} titleId={`${id}-guide`} />
    </section>
  );
}
