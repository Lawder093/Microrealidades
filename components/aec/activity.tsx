"use client";
import { ResearchField as AecField } from "@/components/research/field";
import { useState } from "react";
import type { AecAnswer, PublicAecCourse } from "@/lib/aec/schema";
import styles from "./aec.module.css";
type Question = PublicAecCourse["modules"][number]["questions"][number];
export function AecActivity({
  question,
  onSubmit,
  pending,
  initialValue,
}: {
  question: Question;
  onSubmit: (value: AecAnswer) => void;
  pending: boolean;
  initialValue?: AecAnswer;
}) {
  const [value, setValue] = useState<AecAnswer | null>(initialValue ?? null);
  const order = Array.isArray(value)
    ? value
    : question.options.map((o) => o.id);
  return (
    <div>
      <p className={styles.questionTitle} id={"question-" + question.id}>
        {question.prompt}
      </p>
      <fieldset
        className={styles.options}
        aria-labelledby={"question-" + question.id}
        disabled={pending}
      >
        {question.type === "matching" ? (
          question.stems.map((s) => (
            <AecField className={styles.field} key={s.id}>
              {s.label}
              <select
                value={
                  value && typeof value === "object" && !Array.isArray(value)
                    ? (value[s.id] ?? "")
                    : ""
                }
                onChange={(e) =>
                  setValue({
                    ...(value &&
                    typeof value === "object" &&
                    !Array.isArray(value)
                      ? value
                      : {}),
                    [s.id]: e.target.value,
                  })
                }
              >
                <option value="" disabled>
                  Selecciona una asociación
                </option>
                {question.options.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.label}
                  </option>
                ))}
              </select>
            </AecField>
          ))
        ) : question.type === "order" ? (
          <>
            <p>
              Ordena las etapas con los controles y confirma la respuesta. El
              orden no se registra hasta que lo envías.
            </p>
            <ol>
              {order.map((id, i) => (
                <li key={id}>
                  {question.options.find((o) => o.id === id)?.label}
                  <div className={styles.actions}>
                    <button
                      type="button"
                      className={styles.secondary}
                      disabled={i === 0}
                      aria-label={
                        "Subir " +
                        question.options.find((o) => o.id === id)?.label
                      }
                      onClick={() => {
                        const a = [...order];
                        [a[i - 1], a[i]] = [a[i], a[i - 1]];
                        setValue(a);
                      }}
                    >
                      Subir
                    </button>
                    <button
                      type="button"
                      className={styles.secondary}
                      disabled={i === order.length - 1}
                      aria-label={
                        "Bajar " +
                        question.options.find((o) => o.id === id)?.label
                      }
                      onClick={() => {
                        const a = [...order];
                        [a[i + 1], a[i]] = [a[i], a[i + 1]];
                        setValue(a);
                      }}
                    >
                      Bajar
                    </button>
                  </div>
                </li>
              ))}
            </ol>
          </>
        ) : (
          question.options.map((o) => (
            <label className={styles.option} key={o.id}>
              <input
                type={question.type === "multiple" ? "checkbox" : "radio"}
                name={question.id}
                value={o.id}
                checked={
                  question.type === "multiple"
                    ? Array.isArray(value) && value.includes(o.id)
                    : value === o.id
                }
                onChange={(e) =>
                  setValue(
                    question.type === "multiple"
                      ? e.target.checked
                        ? [...(Array.isArray(value) ? value : []), o.id]
                        : Array.isArray(value)
                          ? value.filter((id) => id !== o.id)
                          : []
                      : o.id,
                  )
                }
              />
              <span>{o.label}</span>
            </label>
          ))
        )}
      </fieldset>
      <button
        type="button"
        className={styles.button}
        disabled={
          pending ||
          (question.type === "matching"
            ? !(
                value &&
                typeof value === "object" &&
                !Array.isArray(value) &&
                question.stems.every((s) => value[s.id])
              )
            : question.type === "order"
              ? false
              : value === null || (Array.isArray(value) && !value.length))
        }
        onClick={() => onSubmit(question.type === "order" ? order : value!)}
      >
        Comprobar y aprender
      </button>
    </div>
  );
}
