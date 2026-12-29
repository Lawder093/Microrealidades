"use client";
import type { ProfileField, ProfileValue } from "@/lib/ats/profile";
import styles from "./ats.module.css";
export function AgencyField({
  field,
  value,
  onChange,
}: {
  field: ProfileField;
  value: ProfileValue | undefined;
  onChange: (value: ProfileValue) => void;
}) {
  const id = "ats-field-" + field.key;
  if (field.type === "boolean")
    return (
      <label className={styles.check}>
        <input
          id={id}
          type="checkbox"
          checked={value === true}
          onChange={(e) => onChange(e.target.checked)}
        />
        {field.label}
      </label>
    );
  if (field.type === "list") {
    const items = Array.isArray(value) ? value : [];
    return (
      <fieldset className={styles.list}>
        <legend>{field.label}</legend>
        {items.map((item, i) => (
          <div className={styles.listRow} key={i}>
            <input
              aria-label={`${field.label} ${i + 1}`}
              value={item}
              onChange={(e) =>
                onChange(items.map((x, n) => (n === i ? e.target.value : x)))
              }
            />
            <button
              type="button"
              disabled={i === 0}
              aria-label={`Subir elemento ${i + 1} de ${field.label}`}
              onClick={() => {
                const copy = [...items];
                [copy[i - 1], copy[i]] = [copy[i], copy[i - 1]];
                onChange(copy);
              }}
            >
              ↑
            </button>
            <button
              type="button"
              disabled={i === items.length - 1}
              aria-label={`Bajar elemento ${i + 1} de ${field.label}`}
              onClick={() => {
                const copy = [...items];
                [copy[i + 1], copy[i]] = [copy[i], copy[i + 1]];
                onChange(copy);
              }}
            >
              ↓
            </button>
            <button
              type="button"
              aria-label={`Quitar elemento ${i + 1} de ${field.label}`}
              onClick={() => onChange(items.filter((_, n) => n !== i))}
            >
              ×
            </button>
          </div>
        ))}
        <button type="button" onClick={() => onChange([...items, ""])}>
          Añadir elemento
        </button>
      </fieldset>
    );
  }
  return (
    <label className={styles.field} htmlFor={id}>
      {field.label}
      {field.required ? " *" : ""}
      {field.type === "textarea" ? (
        <textarea
          id={id}
          rows={3}
          value={String(value ?? "")}
          onChange={(e) => onChange(e.target.value)}
        />
      ) : field.options ? (
        <select
          id={id}
          value={String(value ?? "")}
          onChange={(e) => onChange(e.target.value)}
        >
          <option value="">Seleccionar</option>
          {field.options.map((o) => (
            <option key={o}>{o}</option>
          ))}
        </select>
      ) : (
        <input
          id={id}
          type={field.type === "number" ? "number" : "text"}
          min={0}
          value={
            typeof value === "boolean" ? "" : ((value as string | number) ?? "")
          }
          onChange={(e) =>
            onChange(
              field.type === "number" && e.target.value !== ""
                ? Number(e.target.value)
                : e.target.value,
            )
          }
        />
      )}
    </label>
  );
}
