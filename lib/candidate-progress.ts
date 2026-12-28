import type { EvaluationItem } from "./evaluation-items";
import type { Respuesta } from "./evaluacion/motor";

export function validCandidateResponse(
  item: EvaluationItem,
  value: unknown,
): value is Respuesta {
  return item.type === "likert"
    ? typeof value === "number" &&
        Number.isInteger(value) &&
        value >= 1 &&
        value <= 5
    : (item.options ?? []).some((option) => option.value === value);
}

/** Solo describe recepción. No califica, interpreta ni declara abandono. */
export function candidateProgress(
  items: EvaluationItem[],
  responses: Record<string, unknown>,
) {
  const tests = new Map<
    string,
    { testId: string; answered: number; total: number }
  >();
  for (const item of items) {
    const testId = `clinical-${item.sourceTestId}`;
    const test = tests.get(testId) ?? { testId, answered: 0, total: 0 };
    test.total++;
    if (validCandidateResponse(item, responses[item.id])) test.answered++;
    tests.set(testId, test);
  }
  const byTest = [...tests.values()];
  return {
    answered: byTest.reduce((sum, test) => sum + test.answered, 0),
    total: items.length,
    completedTests: byTest.filter(
      (test) => test.total > 0 && test.answered === test.total,
    ).length,
    totalTests: byTest.length,
    tests: byTest,
  };
}

/** Un borrador del navegador nunca reemplaza una respuesta confirmada más reciente. */
export function restoreCandidateDraft(
  items: EvaluationItem[],
  local: Record<string, unknown>,
  server: Record<string, unknown>,
) {
  const restored: Record<string, Respuesta> = {};
  for (const item of items) {
    const value = server[item.id] ?? local[item.id];
    if (validCandidateResponse(item, value)) restored[item.id] = value;
  }
  return restored;
}

export type CandidateReceipt = { code: string; completedAt: string };

export function isCandidateReceipt(value: unknown): value is CandidateReceipt {
  if (!value || typeof value !== "object") return false;
  const receipt = value as Partial<CandidateReceipt>;
  return (
    typeof receipt.code === "string" &&
    /^[A-Z0-9][A-Z0-9_-]{0,31}$/.test(receipt.code) &&
    typeof receipt.completedAt === "string" &&
    Number.isFinite(Date.parse(receipt.completedAt))
  );
}
