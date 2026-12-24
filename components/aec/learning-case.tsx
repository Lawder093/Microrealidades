"use client";
import { useEffect, useState, useRef } from "react";
import { ResearchField as Field } from "@/components/research/field";
import type { PublicAecCourse } from "@/lib/aec/schema";
import type { LearningCommand, LearningRecord } from "@/lib/aec/learning";
import styles from "./learning.module.css";
export function AecLearningCase({
  record,
  definition,
  disabled,
  onBack,
  onSubmit,
  onError,
}: {
  record: LearningRecord;
  definition: PublicAecCourse["cases"][number];
  disabled: boolean;
  onBack: () => void;
  onSubmit: (c: LearningCommand) => Promise<boolean>;
  onError: (s: string) => void;
}) {
  const key =
    "microrealidades:aec:case:" + record.id + ":" + definition.community;
  const [draft, setDraft] = useState<{
      reflection: string;
      finalReflection: string;
      criteria: Record<string, boolean>;
    }>(() => {
      try {
        const saved = localStorage.getItem(key);
        if (saved) return JSON.parse(saved);
      } catch {}
      return { reflection: "", finalReflection: "", criteria: {} };
    }),
    [dirty, setDirty] = useState(false),
    requestKey = useRef(crypto.randomUUID());
  function change(next: typeof draft) {
    setDraft(next);
    setDirty(true);
    requestKey.current = crypto.randomUUID();
    try {
      localStorage.setItem(key, JSON.stringify(next));
    } catch {
      onError(
        "No pudimos guardar el borrador en este navegador. Conserva una copia antes de salir.",
      );
    }
  }
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (dirty) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  return (
    <section className={styles.lesson}>
      <p className={styles.kicker}>Caso práctico integrador</p>
      <h2 data-aec-focus tabIndex={-1}>
        {definition.title}
      </h2>
      <p>{definition.prompt}</p>
      <p className={styles.pilot}>
        Reflexiona sobre el escenario. No incluyas nombres ni información
        identificable de niñas, niños o familias. El borrador se conserva en
        este navegador hasta que confirmes el envío.
      </p>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (
            await onSubmit({
              action: "case.submit",
              community: definition.community,
              ...draft,
              requestKey: requestKey.current,
            })
          ) {
            setDirty(false);
            localStorage.removeItem(key);
          }
        }}
      >
        <Field className={styles.field}>
          Tu propuesta de acompañamiento
          <textarea
            required
            minLength={40}
            maxLength={6000}
            rows={7}
            value={draft.reflection}
            onChange={(e) => change({ ...draft, reflection: e.target.value })}
          />
        </Field>
        <fieldset className={styles.selfCheck}>
          <legend>Revisa tu propuesta</legend>
          {definition.criteria.map((c) => (
            <label key={c.id}>
              <input
                type="checkbox"
                required
                checked={draft.criteria[c.id] ?? false}
                onChange={(e) =>
                  change({
                    ...draft,
                    criteria: { ...draft.criteria, [c.id]: e.target.checked },
                  })
                }
              />
              {c.label}
            </label>
          ))}
        </fieldset>
        <Field className={styles.field}>
          Reflexión final: ¿qué te llevas para acompañar en comunidad?
          (opcional)
          <textarea
            maxLength={3000}
            rows={3}
            value={draft.finalReflection}
            onChange={(e) =>
              change({ ...draft, finalReflection: e.target.value })
            }
          />
        </Field>
        <div className={styles.actions}>
          <button
            type="button"
            className={styles.secondary}
            disabled={disabled}
            onClick={onBack}
          >
            Anterior
          </button>
          <button className={styles.primary} disabled={disabled}>
            Finalizar recorrido
          </button>
        </div>
      </form>
    </section>
  );
}
