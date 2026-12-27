"use client";
import { useState } from "react";
import { exportSceneBlob, downloadBlob } from "@/lib/genogram/export";
import { cartographyJson, type Cartography } from "@/lib/cartography/model";
import { mapScene } from "@/lib/cartography/drawing";
import styles from "@/components/genogram/genogram.module.css";
export function CartographyExports({
  document: d,
  onSaved,
  onError,
}: {
  document: Cartography;
  onSaved: (d: Cartography) => void;
  onError: (message: string) => void;
}) {
  const [annotations, setAnnotations] = useState(true),
    [busy, setBusy] = useState(false),
    [status, setStatus] = useState("");
  async function visual(format: "pdf" | "png" | "svg") {
    setBusy(true);
    try {
      downloadBlob(
        await exportSceneBlob(mapScene(d.map, annotations), format),
        format,
        "Microrealidades-Cartografia",
      );
      setStatus("Descarga iniciada. Revisa el archivo antes de compartirlo.");
    } catch (e) {
      onError(e instanceof Error ? e.message : "No se pudo exportar.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className={styles.exportPanel} aria-label="Exportar cartografía">
      <h2>Conservar el mapa</h2>
      <p>
        La exportación incluye el mapa completo, aunque tengas un filtro activo.
        El JSON conserva también las versiones temporales y permite seguir
        editando.
      </p>
      <button
        className={styles.primary}
        disabled={busy}
        onClick={() => {
          try {
            downloadBlob(
              new Blob([cartographyJson(d)], {
                type: "application/json;charset=utf-8",
              }),
              "json",
              "Microrealidades-Cartografia",
            );
            onSaved(d);
            setStatus(
              "Descarga JSON iniciada. Conserva el archivo en un lugar privado.",
            );
          } catch (e) {
            onError(e instanceof Error ? e.message : "No se pudo guardar.");
          }
        }}
      >
        Guardar mapa JSON
      </button>
      <label className={styles.check}>
        <input
          type="checkbox"
          checked={annotations}
          disabled={busy}
          onChange={(e) => setAnnotations(e.target.checked)}
        />
        Incluir descripciones, preguntas y reflexiones en la imagen
      </label>
      <div className={styles.actions}>
        {(["pdf", "png", "svg"] as const).map((format) => (
          <button
            className={styles.secondary}
            key={format}
            disabled={busy}
            onClick={() => {
              void visual(format);
            }}
          >
            Descargar {format.toUpperCase()}
          </button>
        ))}
      </div>
      <p className={styles.help}>
        Los archivos pueden contener información sensible. PNG/PDF usan una
        imagen limitada a 4096 píxeles por lado y aproximadamente 8 MP; PDF
        incluye el conjunto en una página A3. Para mapas amplios utiliza también
        SVG vectorial. Guardar una imagen no reemplaza el JSON editable.
      </p>
      <p role="status">{status}</p>
    </section>
  );
}
