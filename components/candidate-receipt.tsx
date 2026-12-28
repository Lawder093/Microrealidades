"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  isCandidateReceipt,
  type CandidateReceipt,
} from "@/lib/candidate-progress";
import styles from "./talent-continuity.module.css";

export function CandidateReceiptView({ code }: { code: string }) {
  const [receipt, setReceipt] = useState<CandidateReceipt | null>(null),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(true);
  const check = useCallback(async () => {
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/evaluaciones/sesion", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "receipt", code }),
        cache: "no-store",
      });
      const data = await response.json();
      if (
        !response.ok ||
        !data.received ||
        !isCandidateReceipt(data.receipt) ||
        data.receipt.code !== code
      )
        throw Error(
          data.error ||
            "No se pudo confirmar la entrega. Conserva tu liga privada y consulta al responsable.",
        );
      setReceipt(data.receipt);
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "No se pudo verificar la entrega.",
      );
    } finally {
      setBusy(false);
    }
  }, [code]);
  useEffect(() => {
    const timer = setTimeout(() => {
      void check();
    }, 0);
    return () => clearTimeout(timer);
  }, [check]);
  function download() {
    if (!receipt) return;
    const text = `Microrealidades · Acuse de recepción\nFolio: ${receipt.code}\nRecibida por el servidor: ${receipt.completedAt}\nEste acuse confirma una entrega; no contiene puntuaciones ni sustituye el reporte profesional.\n`;
    const url = URL.createObjectURL(
      new Blob([text], { type: "text/plain;charset=utf-8" }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = `acuse-${receipt.code}.txt`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return (
    <section
      className="page-intro psychometric-page-intro"
      aria-labelledby="thanks-title"
    >
      <p className="section-label">
        {receipt
          ? "Entrega confirmada por el servidor"
          : "Verificación de entrega"}
      </p>
      <h1 id="thanks-title">
        {receipt ? (
          <>
            Gracias por
            <br />
            <em>participar.</em>
          </>
        ) : (
          <>
            Comprueba tu
            <br />
            <em>entrega.</em>
          </>
        )}
      </h1>
      <div className={styles.receipt}>
        {busy && <p role="status">Verificando la recepción de {code}…</p>}
        {error && (
          <>
            <p role="alert">{error}</p>
            <p>Abrir esta dirección no registra ni finaliza una evaluación.</p>
            <div className={styles.actions}>
              <button
                className="super-battery-action"
                onClick={() => void check()}
                disabled={busy}
              >
                Reintentar verificación
              </button>
              <Link href={`/evaluacion/${encodeURIComponent(code)}`}>
                Volver al acceso de la aplicación
              </Link>
            </div>
          </>
        )}
        {receipt && (
          <>
            <p>
              <strong>Folio {receipt.code} · Recibido</strong>
            </p>
            <p>
              Fecha registrada:{" "}
              <time dateTime={receipt.completedAt}>
                {new Date(receipt.completedAt).toLocaleString("es-MX")}
              </time>{" "}
              · hora de este dispositivo.
            </p>
            <p>
              Tu entrega quedó registrada. El equipo responsable revisará el
              reporte junto con el resto del proceso. Esta herramienta no toma
              decisiones automáticas.
            </p>
            <button className="super-battery-action" onClick={download}>
              Descargar acuse de recepción
            </button>
          </>
        )}
      </div>
    </section>
  );
}
