"use client";
import { ResearchField as Field } from "@/components/research/field";
import { symbolLabels, type Person } from "@/lib/genogram/model";
import styles from "./genogram.module.css";
export function PersonPanel({
  person: p,
  advanced,
  onEdit,
  onRelative,
  onDelete,
}: {
  person: Person;
  advanced: boolean;
  onEdit: (patch: Partial<Person>) => void;
  onRelative: (type: "partner" | "child" | "parent" | "sibling") => void;
  onDelete: () => void;
}) {
  return (
    <div>
      <h3>Datos de la persona</h3>
      <p className={styles.help}>
        Todos los datos son opcionales. Puedes usar iniciales o un seudónimo.
      </p>
      <Field className={styles.field}>
        Nombre, iniciales o seudónimo
        <input
          id="genogram-person-label"
          maxLength={120}
          autoComplete="off"
          value={p.label}
          onChange={(e) => onEdit({ label: e.target.value })}
        />
      </Field>
      <Field className={styles.field}>
        Figura
        <select
          value={p.symbol}
          onChange={(e) =>
            onEdit({ symbol: e.target.value as Person["symbol"] })
          }
        >
          {Object.entries(symbolLabels).map(([id, label]) => (
            <option key={id} value={id}>
              {label}
            </option>
          ))}
        </select>
      </Field>
      <Field className={styles.field}>
        Identidad de género (opcional)
        <input
          maxLength={120}
          autoComplete="off"
          value={p.gender}
          onChange={(e) => onEdit({ gender: e.target.value })}
        />
      </Field>
      <p className={styles.help}>
        La figura no cambia esta información ni permite deducirla.
      </p>
      <Field className={styles.field}>
        Edad referida (opcional)
        <input
          type="number"
          min={0}
          max={150}
          inputMode="numeric"
          value={p.age ?? ""}
          onChange={(e) =>
            onEdit({
              age: e.target.value === "" ? null : Number(e.target.value),
            })
          }
        />
      </Field>
      <Field className={styles.field}>
        Fecha de nacimiento (opcional)
        <input
          type="date"
          value={p.birthDate}
          onChange={(e) => onEdit({ birthDate: e.target.value })}
        />
      </Field>
      <label className={styles.check}>
        <input
          type="checkbox"
          checked={p.deceased}
          onChange={(e) => onEdit({ deceased: e.target.checked })}
        />
        Persona fallecida
      </label>
      {p.deceased && (
        <Field className={styles.field}>
          Fecha de fallecimiento (opcional)
          <input
            type="date"
            value={p.deathDate}
            onChange={(e) => onEdit({ deathDate: e.target.value })}
          />
        </Field>
      )}
      <label className={styles.check}>
        <input
          type="checkbox"
          checked={p.reference}
          onChange={(e) => onEdit({ reference: e.target.checked })}
        />
        Persona de referencia
      </label>
      <Field className={styles.field}>
        Nivel generacional para organizar
        <input
          type="number"
          min={-20}
          max={20}
          value={p.generation}
          onChange={(e) => onEdit({ generation: Number(e.target.value) })}
        />
      </Field>
      <p className={styles.help}>
        Este nivel se organiza por filiación, no se calcula a partir de la edad.
      </p>
      <div className={styles.relativeButtons}>
        <button onClick={() => onRelative("partner")}>Añadir pareja</button>
        <button onClick={() => onRelative("child")}>Añadir descendiente</button>
        <button onClick={() => onRelative("parent")}>
          Añadir progenitor o figura de crianza
        </button>
        <button onClick={() => onRelative("sibling")}>Añadir hermano/a</button>
      </div>
      {advanced && (
        <>
          <Field className={styles.field}>
            Observaciones (opcionales)
            <textarea
              rows={4}
              maxLength={2000}
              value={p.notes}
              onChange={(e) => onEdit({ notes: e.target.value })}
            />
          </Field>
          <h4>Acontecimientos significativos</h4>
          {p.events.map((event, i) => (
            <fieldset className={styles.event} key={event.id}>
              <legend>Acontecimiento {i + 1}</legend>
              <Field className={styles.field}>
                Fecha del acontecimiento
                <input
                  type="date"
                  value={event.date}
                  onChange={(e) =>
                    onEdit({
                      events: p.events.map((v, j) =>
                        j === i ? { ...v, date: e.target.value } : v,
                      ),
                    })
                  }
                />
              </Field>
              <Field className={styles.field}>
                Descripción del acontecimiento
                <textarea
                  maxLength={600}
                  rows={3}
                  value={event.text}
                  onChange={(e) =>
                    onEdit({
                      events: p.events.map((v, j) =>
                        j === i ? { ...v, text: e.target.value } : v,
                      ),
                    })
                  }
                />
              </Field>
              <button
                className={styles.textButton}
                onClick={() =>
                  onEdit({ events: p.events.filter((_, j) => j !== i) })
                }
              >
                Quitar acontecimiento {i + 1}
              </button>
            </fieldset>
          ))}
          <button
            className={styles.secondary}
            disabled={p.events.length >= 20}
            onClick={() =>
              onEdit({
                events: [
                  ...p.events,
                  { id: crypto.randomUUID(), date: "", text: "" },
                ],
              })
            }
          >
            Añadir acontecimiento
          </button>
        </>
      )}
      <button className={styles.deleteButton} onClick={onDelete}>
        Eliminar persona
      </button>
      <p className={styles.help}>
        Deshacer permite recuperar los elementos eliminados durante esta sesión.
      </p>
    </div>
  );
}
