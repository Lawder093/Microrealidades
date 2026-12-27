"use client";
import { useState } from "react";
import { ResearchField as Field } from "@/components/research/field";
import { dimensions } from "@/lib/cartography/content";
import styles from "@/components/genogram/genogram.module.css";
import own from "./cartography.module.css";
export function GuidedJourney({
  index,
  onIndex,
  onAdd,
  onDirty,
}: {
  index: number;
  onIndex: (n: number) => void;
  onAdd: (
    label: string,
    description: string,
    question: string,
    dimension: number,
  ) => boolean;
  onDirty: () => void;
}) {
  const [label, setLabel] = useState(""),
    [description, setDescription] = useState("");
  const [next, question] = dimensions[index];
  function go(n: number) {
    if (
      (label || description) &&
      !confirm(
        "Hay texto sin incorporar al mapa. ¿Descartarlo para cambiar de pregunta?",
      )
    )
      return;
    setLabel("");
    setDescription("");
    onIndex(n);
  }
  return (
    <section className={own.guided} aria-label="Exploración guiada">
      <div>
        <p className={styles.panelLabel}>
          Exploración {index + 1} de 8 · puedes omitir cualquiera
        </p>
        <progress
          max={8}
          value={index + 1}
          aria-label="Recorrido por dimensiones"
        />
        <h2>{next}</h2>
        <p>{question}</p>
        <p className={styles.help}>
          Estas preguntas son una propuesta abierta de Microrealidades. No hay
          respuestas correctas ni se calculan puntuaciones.
        </p>
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (onAdd(label, description, question, index)) {
            setLabel("");
            setDescription("");
          }
        }}
      >
        <Field className={styles.field}>
          Concepto o título breve
          <input
            maxLength={160}
            value={label}
            onChange={(e) => {
              setLabel(e.target.value);
              onDirty();
            }}
          />
        </Field>
        <Field className={styles.field}>
          Lo que quieres explorar
          <textarea
            maxLength={2000}
            rows={3}
            value={description}
            onChange={(e) => {
              setDescription(e.target.value);
              onDirty();
            }}
          />
        </Field>
        <div className={styles.actions}>
          <button
            className={styles.primary}
            disabled={!label.trim() && !description.trim()}
          >
            Incorporar al mapa
          </button>
          <button
            type="button"
            disabled={index === 0}
            onClick={() => go(index - 1)}
          >
            Anterior
          </button>
          <button
            type="button"
            disabled={index === 7}
            onClick={() => go(index + 1)}
          >
            Siguiente / omitir
          </button>
        </div>
      </form>
    </section>
  );
}
