import { EMOTIONS, type EmotionId } from "@/lib/emotions/data";
export type EmotionRound = {
  emotionId: EmotionId;
  options: readonly EmotionId[];
};
export type GamePhase = "recognize" | "represent" | "context";
export type EmotionGameState =
  | { screen: "welcome" }
  | {
      screen: "playing";
      rounds: readonly EmotionRound[];
      roundIndex: number;
      phase: GamePhase;
      tryAgain: boolean;
    }
  | { screen: "complete" };
export type EmotionGameAction =
  | { type: "start"; rounds: readonly EmotionRound[] }
  | { type: "answer"; roundIndex: number; emotionId: EmotionId }
  | { type: "discuss"; roundIndex: number }
  | { type: "next"; roundIndex: number };

function shuffle<T>(values: readonly T[], random: () => number): T[] {
  const result = [...values];
  for (let index = result.length - 1; index > 0; index--) {
    const swap = Math.floor(random() * (index + 1));
    [result[index], result[swap]] = [result[swap], result[index]];
  }
  return result;
}
/** Se ejecuta únicamente al comenzar/reiniciar, nunca durante el renderizado del servidor. */
export function createEmotionRounds(
  random: () => number = Math.random,
): EmotionRound[] {
  const ids = EMOTIONS.map((emotion) => emotion.id);
  return shuffle(ids, random).map((emotionId) => ({
    emotionId,
    options: shuffle(
      [
        emotionId,
        ...shuffle(
          ids.filter((id) => id !== emotionId),
          random,
        ).slice(0, 2),
      ],
      random,
    ),
  }));
}
/** Solo guarda la ronda y su fase. No conserva selecciones, intentos ni historial de respuestas. */
export function emotionGameReducer(
  state: EmotionGameState,
  action: EmotionGameAction,
): EmotionGameState {
  if (action.type === "start")
    return {
      screen: "playing",
      rounds: action.rounds,
      roundIndex: 0,
      phase: "recognize",
      tryAgain: false,
    };
  if (state.screen !== "playing" || action.roundIndex !== state.roundIndex)
    return state;
  if (action.type === "answer" && state.phase === "recognize") {
    const round = state.rounds[state.roundIndex];
    if (!round.options.includes(action.emotionId)) return state;
    return action.emotionId === round.emotionId
      ? { ...state, phase: "represent", tryAgain: false }
      : { ...state, tryAgain: true };
  }
  if (action.type === "discuss" && state.phase === "represent")
    return { ...state, phase: "context", tryAgain: false };
  if (action.type === "next" && state.phase === "context")
    return state.roundIndex === state.rounds.length - 1
      ? { screen: "complete" }
      : {
          ...state,
          roundIndex: state.roundIndex + 1,
          phase: "recognize",
          tryAgain: false,
        };
  return state;
}
