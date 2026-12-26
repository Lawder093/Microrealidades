import { LIMITS, type Genogram } from "./model";
export type History = {
  past: Genogram[];
  present: Genogram;
  future: Genogram[];
};
function trim(items: Genogram[], front = false) {
  const out = front
    ? items.slice(0, LIMITS.historySteps)
    : items.slice(-LIMITS.historySteps);
  let bytes = out.reduce((n, g) => n + JSON.stringify(g).length * 2, 0);
  while (bytes > LIMITS.historyBytes && out.length > 1) {
    bytes -= JSON.stringify(front ? out.pop()! : out.shift()!).length * 2;
  }
  return out;
}
export function commitHistory(h: History, next: Genogram): History {
  if (JSON.stringify(h.present) === JSON.stringify(next)) return h;
  return { past: trim([...h.past, h.present]), present: next, future: [] };
}
export const undoHistory = (h: History): History =>
  h.past.length
    ? {
        past: h.past.slice(0, -1),
        present: h.past.at(-1)!,
        future: trim([h.present, ...h.future], true),
      }
    : h;
export const redoHistory = (h: History): History =>
  h.future.length
    ? {
        past: trim([...h.past, h.present]),
        present: h.future[0],
        future: h.future.slice(1),
      }
    : h;
