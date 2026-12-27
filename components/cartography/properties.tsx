"use client";
import { useState } from "react";
import { ResearchField as Field } from "@/components/research/field";
import {
  edgeLabels,
  type MapData,
  type CartographyNode,
  type CartographyEdge,
  type Category,
} from "@/lib/cartography/model";
import styles from "@/components/genogram/genogram.module.css";

export function NodeProperties({
  node,
  map,
  onChange,
  onDelete,
}: {
  node: CartographyNode;
  map: MapData;
  onChange: (patch: Partial<CartographyNode>) => void;
  onDelete: () => void;
}) {
  return (
    <div>
      <h3>Elemento del mapa</h3>
      <p className={styles.help}>
        Usa conceptos, iniciales o seudónimos. Evita datos identificables.
      </p>
      <Field className={styles.field}>
        Título del elemento
        <input
          maxLength={160}
          value={node.label}
          onChange={(e) => onChange({ label: e.target.value })}
        />
      </Field>
      <Field className={styles.field}>
        Dimensión del elemento
        <select
          value={node.categoryId}
          onChange={(e) => onChange({ categoryId: e.target.value })}
        >
          {map.categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name || "Categoría sin título"}
            </option>
          ))}
        </select>
      </Field>
      <Field className={styles.field}>
        Descripción
        <textarea
          rows={4}
          maxLength={2000}
          value={node.description}
          onChange={(e) => onChange({ description: e.target.value })}
        />
      </Field>
      <Field className={styles.field}>
        Pregunta para explorar
        <textarea
          rows={3}
          maxLength={600}
          value={node.question}
          onChange={(e) => onChange({ question: e.target.value })}
        />
      </Field>
      <Field className={styles.field}>
        Reflexión sobre este elemento
        <textarea
          rows={4}
          maxLength={2000}
          value={node.reflection}
          onChange={(e) => onChange({ reflection: e.target.value })}
        />
      </Field>
      <button className={styles.deleteButton} onClick={onDelete}>
        Eliminar elemento
      </button>
    </div>
  );
}
export function EdgeProperties({
  edge,
  map,
  onChange,
  onDelete,
}: {
  edge: CartographyEdge;
  map: MapData;
  onChange: (patch: Partial<CartographyEdge>) => void;
  onDelete: () => void;
}) {
  return (
    <div>
      <h3>Conexión expresada</h3>
      <Field className={styles.field}>
        Elemento de origen
        <select
          value={edge.from}
          onChange={(e) => onChange({ from: e.target.value })}
        >
          {map.nodes
            .filter((n) => n.id !== edge.to)
            .map((n) => (
              <option key={n.id} value={n.id}>
                {n.label || "Elemento sin título"}
              </option>
            ))}
        </select>
      </Field>
      <Field className={styles.field}>
        Elemento de destino
        <select
          value={edge.to}
          onChange={(e) => onChange({ to: e.target.value })}
        >
          {map.nodes
            .filter((n) => n.id !== edge.from)
            .map((n) => (
              <option key={n.id} value={n.id}>
                {n.label || "Elemento sin título"}
              </option>
            ))}
        </select>
      </Field>
      <Field className={styles.field}>
        Tipo de conexión
        <select
          value={edge.kind}
          onChange={(e) =>
            onChange({ kind: e.target.value as CartographyEdge["kind"] })
          }
        >
          {Object.entries(edgeLabels).map(([id, name]) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </select>
      </Field>
      <Field className={styles.field}>
        Etiqueta de la conexión
        <input
          maxLength={100}
          value={edge.label}
          onChange={(e) => onChange({ label: e.target.value })}
        />
      </Field>
      <Field className={styles.field}>
        Descripción de la conexión
        <textarea
          rows={4}
          maxLength={1600}
          value={edge.description}
          onChange={(e) => onChange({ description: e.target.value })}
        />
      </Field>
      <p className={styles.help}>
        La dirección de la flecha se elige desde el origen al destino.
        Reciprocidad muestra ambos sentidos. Dependencia describe un vínculo o
        recurso según tu relato; no etiqueta a una persona.
      </p>
      <button className={styles.deleteButton} onClick={onDelete}>
        Eliminar conexión
      </button>
    </div>
  );
}
export function ConnectionForm({
  map,
  onSave,
  onDirty,
}: {
  map: MapData;
  onSave: (edge: CartographyEdge) => boolean;
  onDirty: () => void;
}) {
  const [from, setFrom] = useState(""),
    [to, setTo] = useState(""),
    [kind, setKind] = useState(""),
    [label, setLabel] = useState("");
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (from && to && kind)
          onSave({
            id: crypto.randomUUID(),
            from,
            to,
            kind: kind as CartographyEdge["kind"],
            label,
            description: "",
          });
      }}
    >
      <h3>Crear conexión</h3>
      <Field className={styles.field}>
        Elemento de origen
        <select
          required
          value={from}
          onChange={(e) => {
            setFrom(e.target.value);
            if (e.target.value === to) setTo("");
            onDirty();
          }}
        >
          <option value="">Selecciona un elemento</option>
          {map.nodes.map((n) => (
            <option key={n.id} value={n.id}>
              {n.label || "Elemento sin título"}
            </option>
          ))}
        </select>
      </Field>
      <Field className={styles.field}>
        Elemento de destino
        <select
          required
          value={to}
          onChange={(e) => {
            setTo(e.target.value);
            onDirty();
          }}
        >
          <option value="">Selecciona otro elemento</option>
          {map.nodes
            .filter((n) => n.id !== from)
            .map((n) => (
              <option key={n.id} value={n.id}>
                {n.label || "Elemento sin título"}
              </option>
            ))}
        </select>
      </Field>
      <Field className={styles.field}>
        Tipo de conexión
        <select
          required
          value={kind}
          onChange={(e) => {
            setKind(e.target.value);
            onDirty();
          }}
        >
          <option value="">¿Cómo describes el vínculo?</option>
          {Object.entries(edgeLabels).map(([id, name]) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </select>
      </Field>
      <Field className={styles.field}>
        Etiqueta de la conexión
        <input
          maxLength={100}
          value={label}
          onChange={(e) => {
            setLabel(e.target.value);
            onDirty();
          }}
        />
      </Field>
      <button className={styles.primary} disabled={!from || !to || !kind}>
        Incorporar conexión
      </button>
    </form>
  );
}
export function CategoryProperties({
  category,
  onChange,
  onDelete,
}: {
  category: Category;
  onChange: (patch: Partial<Category>) => void;
  onDelete: () => void;
}) {
  return (
    <div>
      <h3>Editar dimensión</h3>
      <Field className={styles.field}>
        Nombre de la dimensión
        <input
          maxLength={120}
          value={category.name}
          onChange={(e) => onChange({ name: e.target.value })}
        />
      </Field>
      <Field className={styles.field}>
        Figura de la dimensión
        <select
          value={category.symbol}
          onChange={(e) =>
            onChange({ symbol: e.target.value as Category["symbol"] })
          }
        >
          <option value="circle">Círculo</option>
          <option value="square">Cuadrado</option>
          <option value="diamond">Rombo</option>
        </select>
      </Field>
      <Field className={styles.field}>
        Símbolo o texto personalizado
        <input
          maxLength={8}
          value={category.glyph}
          onChange={(e) => onChange({ glyph: e.target.value })}
        />
      </Field>
      <Field className={styles.field}>
        Color de la dimensión
        <select
          value={category.color}
          onChange={(e) =>
            onChange({ color: e.target.value as Category["color"] })
          }
        >
          <option value="blue">Azul</option>
          <option value="pink">Rosa</option>
          <option value="yellow">Amarillo</option>
          <option value="ink">Negro tinta</option>
          <option value="paper">Papel</option>
        </select>
      </Field>
      <p className={styles.help}>
        Los elementos muestran también el nombre de la dimensión. El color y la
        figura no tienen significado psicológico asignado.
      </p>
      <button className={styles.deleteButton} onClick={onDelete}>
        Eliminar dimensión vacía
      </button>
    </div>
  );
}
