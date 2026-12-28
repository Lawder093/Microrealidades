"use client";
import { useState } from "react";
import { useEcosystem } from "./ecosystem-provider";
import { batteryTestCatalog } from "@/lib/psychometric-battery-public";
import type { candidateProgress } from "@/lib/candidate-progress";
import styles from "./talent-continuity.module.css";

type Progress = ReturnType<typeof candidateProgress> & {
  state: string;
  lastSavedAt: string | null;
  completedAt: string | null;
  reportStatus: string;
  timeLimitElapsed: boolean;
};
export function TalentApplicationProgress({
  sessionId,
  code,
}: {
  sessionId: string;
  code: string;
}) {
  const { workspaceFetch } = useEcosystem();
  const [progress, setProgress] = useState<Progress | null>(null),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  async function load() {
    setBusy(true);
    setError("");
    try {
      const response = await workspaceFetch(
        `/api/evaluaciones/avance?sessionId=${encodeURIComponent(sessionId)}`,
      );
      const data = await response.json();
      if (!response.ok)
        throw Error(data.error || "No se pudo consultar el avance.");
      setProgress(data);
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "No se pudo consultar el avance.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className={styles.recruiter}>
      <button
        className="super-battery-small-action"
        type="button"
        onClick={load}
        disabled={busy}
      >
        {busy
          ? "Consultando…"
          : progress
            ? "Actualizar avance guardado"
            : "Consultar avance guardado"}
      </button>
      {error && <p role="alert">{error}</p>}
      {progress && (
        <section aria-label={`Avance confirmado de ${code}`}>
          <p>
            <strong>
              {progress.answered}/{progress.total} respuestas guardadas
            </strong>{" "}
            · {progress.completedTests}/{progress.totalTests} pruebas
            respondidas.
          </p>
          <p>
            {progress.state === "completado"
              ? "Entrega confirmada por el servidor."
              : "La batería aún no tiene una entrega final confirmada. El avance no es un reporte psicométrico."}
          </p>
          {progress.lastSavedAt && (
            <small>
              Último avance:{" "}
              {new Date(progress.lastSavedAt).toLocaleString("es-MX")} · hora de
              este dispositivo.
            </small>
          )}
          {progress.timeLimitElapsed && progress.state === "en_progreso" && (
            <p>
              El plazo original transcurrió. Revisa la incidencia antes de
              acordar una continuación; esta consulta no reinicia el tiempo ni
              cambia la liga.
            </p>
          )}
          <ul>
            {progress.tests.map((test) => (
              <li key={test.testId}>
                <span>
                  {batteryTestCatalog.find((t) => t.id === test.testId)?.name ??
                    test.testId}
                </span>
                <strong>
                  {test.answered}/{test.total}
                </strong>
              </li>
            ))}
          </ul>
          <small>
            {progress.reportStatus === "not_submitted"
              ? "PDF pendiente de entrega final. No se recalifican borradores."
              : progress.reportStatus === "on_request"
                ? "El PDF puede generarse desde los resultados finales conservados."
                : "PDF registrado; se consulta desde Resultados y reportes."}
          </small>
        </section>
      )}
    </div>
  );
}
