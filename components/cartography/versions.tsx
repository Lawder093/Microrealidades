"use client";
import { useState } from "react";
import { ResearchField as Field } from "@/components/research/field";
import { ScenePreview } from "@/components/genogram/drawing";
import { mapScene } from "@/lib/cartography/drawing";
import type { Cartography } from "@/lib/cartography/model";
import styles from "@/components/genogram/genogram.module.css";
import own from "./cartography.module.css";
export function Versions({
  document: d,
  onCapture,
  onRestore,
  onDelete,
}: {
  document: Cartography;
  onCapture: (name: string) => void;
  onRestore: (id: string) => void;
  onDelete: (id: string) => void;
}) {
  const [label, setLabel] = useState(""),
    [a, setA] = useState("current"),
    [b, setB] = useState("current");
  const options = [{ id: "current", label: "Mapa actual" }, ...d.snapshots],
    lookup = (id: string) =>
      id === "current"
        ? d.map
        : (d.snapshots.find((s) => s.id === id)?.map ?? d.map);
  return (
    <section
      className={own.versions}
      aria-label="Versiones temporales del mapa"
    >
      <h2>Mirar cambios en el tiempo</h2>
      <p>
        Guarda momentos explícitos, con tu propia descripción del periodo. Se
        conservan en memoria y en el JSON. Comparar no produce interpretaciones
        psicológicas.
      </p>
      <div className={styles.actions}>
        <Field className={styles.field}>
          Nombre del momento
          <input
            maxLength={120}
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder="Por ejemplo: antes de un acuerdo comunitario"
          />
        </Field>
        <button
          className={styles.primary}
          disabled={d.snapshots.length >= 8}
          onClick={() => {
            onCapture(label);
            setLabel("");
          }}
        >
          Conservar versión temporal
        </button>
      </div>
      <p className={styles.help}>
        Hasta ocho momentos por archivo. Suprimir una versión no elimina el mapa
        actual.
      </p>
      {d.snapshots.length > 0 && (
        <>
          <ul className={own.versionList}>
            {d.snapshots.map((s) => (
              <li key={s.id}>
                <div>
                  <strong>{s.label}</strong>
                  <small>
                    Registro: {new Date(s.capturedAt).toLocaleString("es-MX")}
                  </small>
                </div>
                <button onClick={() => onRestore(s.id)}>
                  Restaurar {s.label}
                </button>
                <button onClick={() => onDelete(s.id)}>Quitar {s.label}</button>
              </li>
            ))}
          </ul>
          <div className={own.comparisonSelect}>
            <Field className={styles.field}>
              Momento A
              <select value={a} onChange={(e) => setA(e.target.value)}>
                {options.map((s) => (
                  <option value={s.id} key={s.id}>
                    {s.label}
                  </option>
                ))}
              </select>
            </Field>
            <Field className={styles.field}>
              Momento B
              <select value={b} onChange={(e) => setB(e.target.value)}>
                {options.map((s) => (
                  <option value={s.id} key={s.id}>
                    {s.label}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          <div className={own.comparison}>
            {[a, b].map((id, i) => (
              <figure key={i}>
                <figcaption>
                  Momento {i === 0 ? "A" : "B"} ·{" "}
                  {options.find((s) => s.id === id)?.label ?? "Mapa actual"}
                </figcaption>
                <ScenePreview
                  scene={mapScene(lookup(id), false)}
                  label={"Comparación del momento " + (i === 0 ? "A" : "B")}
                />
              </figure>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
