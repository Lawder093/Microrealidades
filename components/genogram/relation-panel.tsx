"use client";
import { useState } from "react";
import { ResearchField as Field } from "@/components/research/field";
import {
  personName,
  partnerLabels,
  parentLabels,
  emotionalLabels,
  type Genogram,
  type Relation,
  type Partnership,
  type Parentage,
  type Emotional,
} from "@/lib/genogram/model";
import styles from "./genogram.module.css";
function initial(g: Genogram): Partnership {
  return {
    id: crypto.randomUUID(),
    kind: "partnership",
    members: [g.people[0].id, g.people[1].id],
    status: "union",
    since: "",
    until: "",
    label: "",
  };
}
export function RelationPanel({
  graph: g,
  relation,
  advanced,
  onSave,
  onDelete,
  onDirty,
}: {
  graph: Genogram;
  relation?: Relation;
  advanced: boolean;
  onSave: (r: Relation) => boolean;
  onDelete?: () => void;
  onDirty: (v: boolean) => void;
}) {
  const [draft, setDraft] = useState<Relation>(() => relation ?? initial(g));
  function update(next: Relation) {
    setDraft(next);
    onDirty(true);
  }
  const options = g.people.map((p) => (
    <option key={p.id} value={p.id}>
      {personName(p)} · {g.people.indexOf(p) + 1}
    </option>
  ));
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (onSave(draft)) onDirty(false);
      }}
    >
      <h3>{relation ? "Editar vínculo" : "Conectar personas"}</h3>
      <Field className={styles.field}>
        Tipo de vínculo
        <select
          value={draft.kind}
          onChange={(e) => {
            const kind = e.target.value;
            update(
              kind === "partnership"
                ? { ...initial(g), id: draft.id }
                : kind === "parentage"
                  ? {
                      id: draft.id,
                      kind: "parentage",
                      parents: [g.people[0].id],
                      child: g.people[1].id,
                      type: "unspecified",
                      unionId: null,
                      label: "",
                    }
                  : {
                      id: draft.id,
                      kind: "emotional",
                      from: g.people[0].id,
                      to: g.people[1].id,
                      style: "close",
                      label: "",
                    },
            );
          }}
        >
          <option value="partnership">Pareja / unión</option>
          <option value="parentage">Filiación / crianza</option>
          {advanced && <option value="emotional">Vínculo afectivo</option>}
        </select>
      </Field>
      {draft.kind === "partnership" && (
        <>
          <Field className={styles.field}>
            Primera persona
            <select
              value={draft.members[0]}
              onChange={(e) =>
                update({
                  ...draft,
                  members: [e.target.value, draft.members[1]],
                })
              }
            >
              {options}
            </select>
          </Field>
          <Field className={styles.field}>
            Segunda persona
            <select
              value={draft.members[1]}
              onChange={(e) =>
                update({
                  ...draft,
                  members: [draft.members[0], e.target.value],
                })
              }
            >
              {options}
            </select>
          </Field>
          <Field className={styles.field}>
            Estado de la unión
            <select
              value={draft.status}
              onChange={(e) =>
                update({
                  ...draft,
                  status: e.target.value as Partnership["status"],
                })
              }
            >
              {Object.entries(partnerLabels).map(([key, value]) => (
                <option key={key} value={key}>
                  {value}
                </option>
              ))}
            </select>
          </Field>
          <Field className={styles.field}>
            Fecha de inicio (opcional)
            <input
              type="date"
              value={draft.since}
              onChange={(e) => update({ ...draft, since: e.target.value })}
            />
          </Field>
          <Field className={styles.field}>
            Fecha de término (opcional)
            <input
              type="date"
              value={draft.until}
              onChange={(e) => update({ ...draft, until: e.target.value })}
            />
          </Field>
        </>
      )}
      {draft.kind === "parentage" && (
        <>
          <Field className={styles.field}>
            Descendiente
            <select
              value={draft.child}
              onChange={(e) =>
                update({
                  ...draft,
                  child: e.target.value,
                  parents: draft.parents.filter((p) => p !== e.target.value),
                  unionId: null,
                })
              }
            >
              {options}
            </select>
          </Field>
          <fieldset className={styles.parentList}>
            <legend>Progenitores o figuras de crianza (hasta cuatro)</legend>
            {g.people
              .filter((p) => p.id !== draft.child)
              .map((p) => (
                <label className={styles.check} key={p.id}>
                  <input
                    type="checkbox"
                    checked={draft.parents.includes(p.id)}
                    disabled={
                      !draft.parents.includes(p.id) && draft.parents.length >= 4
                    }
                    onChange={(e) =>
                      update({
                        ...draft,
                        parents: e.target.checked
                          ? [...draft.parents, p.id]
                          : draft.parents.filter((id) => id !== p.id),
                        unionId: null,
                      })
                    }
                  />
                  {personName(p)} · {g.people.indexOf(p) + 1}
                </label>
              ))}
          </fieldset>
          <Field className={styles.field}>
            Tipo de filiación o crianza
            <select
              value={draft.type}
              onChange={(e) =>
                update({ ...draft, type: e.target.value as Parentage["type"] })
              }
            >
              {Object.entries(parentLabels).map(([key, value]) => (
                <option key={key} value={key}>
                  {value}
                </option>
              ))}
            </select>
          </Field>
          <Field className={styles.field}>
            Unión registrada asociada (opcional)
            <select
              value={draft.unionId ?? ""}
              onChange={(e) =>
                update({ ...draft, unionId: e.target.value || null })
              }
            >
              <option value="">No implica una unión de pareja</option>
              {g.relations
                .filter(
                  (r) =>
                    r.kind === "partnership" &&
                    draft.parents.length === 2 &&
                    r.members.every((id) => draft.parents.includes(id)),
                )
                .map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.kind === "partnership" ? partnerLabels[r.status] : ""} ·{" "}
                    {r.kind === "partnership"
                      ? r.members
                          .map((id) =>
                            personName(g.people.find((p) => p.id === id)!),
                          )
                          .join(" y ")
                      : ""}
                  </option>
                ))}
            </select>
          </Field>
          <p className={styles.help}>
            Crianza/tutela representa una figura parental. Para cuidados
            actuales entre generaciones utiliza el vínculo afectivo de cuidado.
          </p>
        </>
      )}
      {draft.kind === "emotional" && (
        <>
          <Field className={styles.field}>
            Persona de origen
            <select
              value={draft.from}
              onChange={(e) => update({ ...draft, from: e.target.value })}
            >
              {options}
            </select>
          </Field>
          <Field className={styles.field}>
            Persona de destino
            <select
              value={draft.to}
              onChange={(e) => update({ ...draft, to: e.target.value })}
            >
              {options}
            </select>
          </Field>
          <Field className={styles.field}>
            Relación afectiva
            <select
              value={draft.style}
              onChange={(e) =>
                update({
                  ...draft,
                  style: e.target.value as Emotional["style"],
                })
              }
            >
              {Object.entries(emotionalLabels).map(([key, value]) => (
                <option key={key} value={key}>
                  {value}
                </option>
              ))}
            </select>
          </Field>
          <p className={styles.help}>
            Apoyo y cuidado indican dirección mediante una flecha. Ningún trazo
            sustituye lo que las personas expresan sobre su relación.
          </p>
        </>
      )}
      <Field className={styles.field}>
        Etiqueta del vínculo (opcional)
        <input
          value={draft.label}
          maxLength={100}
          onChange={(e) => update({ ...draft, label: e.target.value })}
        />
      </Field>
      <button className={styles.primary} type="submit">
        Aplicar vínculo
      </button>
      {onDelete && (
        <button
          className={styles.deleteButton}
          type="button"
          onClick={onDelete}
        >
          Eliminar vínculo
        </button>
      )}
    </form>
  );
}
