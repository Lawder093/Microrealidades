"use client";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import type {
  PublicResearchInstrument,
  ResearchAnswers,
} from "@/lib/research/schema";
import { ResearchQuestion } from "./question";
import styles from "./research.module.css";
export function ResearchPreview({
  definition,
  onClose,
  opener,
  versionId,
}: {
  definition: PublicResearchInstrument;
  onClose: () => void;
  opener: HTMLElement | null;
  versionId?: string;
}) {
  const dialog = useRef<HTMLDialogElement>(null),
    [index, setIndex] = useState(0),
    [answers, setAnswers] = useState<ResearchAnswers>({});
  useEffect(() => {
    const ref = dialog.current;
    ref?.showModal();
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      ref?.close();
      document.body.style.overflow = previous;
      opener?.focus();
    };
  }, [opener]);
  function trap(event: KeyboardEvent<HTMLDialogElement>) {
    if (event.key !== "Tab") return;
    const nodes = Array.from(
      dialog.current?.querySelectorAll<HTMLElement>(
        "button:not(:disabled),input:not(:disabled),textarea,select",
      ) ?? [],
    ).filter((n) => n.getClientRects().length);
    const first = nodes[0],
      last = nodes.at(-1);
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last?.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first?.focus();
    }
  }
  const item = definition.items[index];
  return (
    <dialog
      ref={dialog}
      className={styles.dialog}
      aria-labelledby="research-preview-title"
      onKeyDown={trap}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className={styles.toolbar}>
        <span className={styles.tag}>Previsualización local</span>
        <button
          type="button"
          className={styles.secondary}
          autoFocus
          onClick={onClose}
        >
          Cerrar previsualización
        </button>
      </div>
      <h2 id="research-preview-title">{definition.name}</h2>
      <p className={styles.notice}>
        No inicia aplicaciones, guarda respuestas ni modifica estadísticas.
      </p>
      <p>{definition.instructions}</p>
      <p>
        Pregunta {index + 1} de {definition.items.length}
      </p>
      <ResearchQuestion
        key={item.id}
        item={item}
        value={answers[item.id]}
        onChange={(value) =>
          setAnswers((current) => ({ ...current, [item.id]: value }))
        }
        versionId={versionId}
      />
      <div className={styles.toolbar}>
        <button
          type="button"
          className={styles.secondary}
          disabled={index === 0}
          onClick={() => setIndex((i) => i - 1)}
        >
          Anterior
        </button>
        <button
          type="button"
          className={styles.button}
          disabled={index === definition.items.length - 1}
          onClick={() => setIndex((i) => i + 1)}
        >
          Siguiente
        </button>
      </div>
    </dialog>
  );
}
