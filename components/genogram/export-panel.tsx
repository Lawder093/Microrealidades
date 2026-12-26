"use client";
import { useState } from "react";
import {
  exportGenogram,
  genogramJson,
  downloadBlob,
} from "@/lib/genogram/export";
import type { Genogram } from "@/lib/genogram/model";
import styles from "./genogram.module.css";
export function ExportPanel({
  graph,
  onSaved,
  onError,
}: {
  graph: Genogram;
  onSaved: (g: Genogram) => void;
  onError: (s: string) => void;
}) {
  const [advanced, setAdvanced] = useState(true),
    [notes, setNotes] = useState(false),
    [busy, setBusy] = useState(false),
    [status, setStatus] = useState("");
  async function save(format: "svg" | "png" | "pdf") {
    setBusy(true);
    setStatus("Preparando el archivo en este navegador…");
    try {
      downloadBlob(
        await exportGenogram(graph, format, { advanced, notes }),
        format,
      );
      setStatus("Descarga iniciada. Revisa el archivo antes de compartirlo.");
    } catch (e) {
      setStatus("");
      onError(e instanceof Error ? e.message : "No se pudo exportar.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <section
      className={styles.exportPanel}
      aria-label="Guardar y exportar genograma"
    >
      <h3>Guardar y exportar</h3>
      <p>
        No se envían datos a un servidor. El JSON conserva todos los datos y
        permite continuar editando.
      </p>
      <button
        className={styles.primary}
        disabled={busy}
        onClick={() => {
          try {
            downloadBlob(
              new Blob([genogramJson(graph)], {
                type: "application/json;charset=utf-8",
              }),
              "json",
            );
            onSaved(graph);
            setStatus(
              "Descarga JSON iniciada. Conserva el archivo editable en un lugar privado.",
            );
          } catch (e) {
            onError(e instanceof Error ? e.message : "No se pudo guardar.");
          }
        }}
      >
        Guardar JSON editable
      </button>
      <fieldset disabled={busy}>
        <legend>Contenido de las exportaciones visuales</legend>
        <label className={styles.check}>
          <input
            type="checkbox"
            checked={advanced}
            onChange={(e) => setAdvanced(e.target.checked)}
          />
          Incluir los vínculos afectivos guardados
        </label>
        <label className={styles.check}>
          <input
            type="checkbox"
            checked={notes}
            onChange={(e) => setNotes(e.target.checked)}
          />
          Incluir observaciones, acontecimientos y contexto
        </label>
        <div className={styles.actions}>
          <button
            className={styles.secondary}
            onClick={() => {
              void save("svg");
            }}
          >
            Descargar SVG
          </button>
          <button
            className={styles.secondary}
            onClick={() => {
              void save("png");
            }}
          >
            Descargar PNG
          </button>
          <button
            className={styles.secondary}
            onClick={() => {
              void save("pdf");
            }}
          >
            Descargar PDF
          </button>
        </div>
      </fieldset>
      <p className={styles.help}>
        SVG conserva vectores. PNG y PDF utilizan una imagen de resolución
        limitada para proteger la memoria de móviles. El PDF incluye el conjunto
        completo en una página A3. Para diagramas muy grandes, conserva SVG y
        JSON. Exportar una imagen no reemplaza el guardado editable JSON.
      </p>
      <p role="status">{status}</p>
    </section>
  );
}
