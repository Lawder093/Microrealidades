"use client";
import { ResearchField } from "./field";
import { useState } from "react";
import {
  newResearchItem,
  researchItem,
  type ResearchItem,
} from "@/lib/research/schema";
import type {
  ResearchSnapshot,
  ResearchCommand,
  ResearchRequest,
} from "@/lib/research/client-types";
import { ResearchItemEditor } from "./item-editor";
import styles from "./research.module.css";
type History = {
  history: Array<{
    id: string;
    version: number;
    definition: ResearchItem;
    reason: string;
    created_at: string;
  }>;
  usage: Array<{
    bank_version: number;
    version_id: string;
    campaign_id: string;
    completed: number;
    started: number;
  }>;
};
export function ResearchBank({
  snapshot,
  command,
  request,
  onDirty,
}: {
  snapshot: ResearchSnapshot;
  command: ResearchCommand;
  request: ResearchRequest;
  onDirty: (value: boolean) => void;
}) {
  const [selected, setSelected] = useState(""),
    [item, setItem] = useState(() => newResearchItem("bank_item")),
    [expected, setExpected] = useState(0),
    [shared, setShared] = useState(false),
    [reason, setReason] = useState(""),
    [history, setHistory] = useState<History | null>(null),
    [error, setError] = useState(""),
    [pending, setPending] = useState(false),
    [dirty, setDirty] = useState(false);
  function select(id: string) {
    if (
      dirty &&
      !window.confirm(
        "¿Descartar los cambios del reactivo que todavía no guardaste?",
      )
    )
      return;
    setSelected(id);
    const bank = snapshot.bank.find((b) => b.id === id);
    setItem(
      bank
        ? structuredClone(bank.definition)
        : newResearchItem("bank_" + crypto.randomUUID().slice(0, 8)),
    );
    setExpected(bank?.version ?? 0);
    setShared(bank?.shared ?? false);
    setHistory(null);
    setDirty(false);
    onDirty(false);
  }
  return (
    <section className={styles.panel}>
      <h2>Banco institucional de reactivos</h2>
      <p>
        Las revisiones son independientes. Incorporar un reactivo a un
        instrumento crea una copia vinculada a su versión de origen.
      </p>
      <ResearchField className={styles.field}>
        Reactivo del banco
        <select value={selected} onChange={(e) => select(e.target.value)}>
          <option value="">Crear un reactivo nuevo</option>
          {snapshot.bank.map((b) => (
            <option key={b.id} value={b.id}>
              {b.title} · revisión {b.version} · {b.state}
            </option>
          ))}
        </select>
      </ResearchField>
      <ResearchItemEditor
        item={item}
        dimensions={[{ id: item.dimension, name: item.dimension }]}
        blocks={[{ id: item.block, name: item.block }]}
        onChange={(value) => {
          setItem(value);
          setDirty(true);
          onDirty(true);
        }}
      />
      <label className={styles.check}>
        <input
          type="checkbox"
          checked={shared}
          onChange={(e) => {
            setShared(e.target.checked);
            setDirty(true);
            onDirty(true);
          }}
        />
        Compartir con investigadores autorizados cuando esté aprobado para
        pilotaje
      </label>
      <ResearchField className={styles.field}>
        Motivo de esta revisión del reactivo
        <textarea
          value={reason}
          minLength={10}
          maxLength={3000}
          onChange={(e) => setReason(e.target.value)}
        />
      </ResearchField>
      <div className={styles.toolbar}>
        <button
          className={styles.button}
          type="button"
          disabled={pending || reason.trim().length < 10}
          onClick={async () => {
            setError("");
            setPending(true);
            try {
              const parsed = researchItem.parse(item),
                saved = await command({
                  action: "bank.save",
                  id: selected || null,
                  expected,
                  definition: parsed,
                  reason,
                  shared,
                });
              setSelected(String(saved.id));
              setExpected(Number(saved.version));
              setDirty(false);
              onDirty(false);
              setReason("");
              setHistory(null);
            } catch (error) {
              setError(
                error instanceof Error ? error.message : "No se pudo guardar.",
              );
            } finally {
              setPending(false);
            }
          }}
        >
          Guardar nueva revisión del reactivo
        </button>
        <button
          type="button"
          className={styles.secondary}
          disabled={!selected || pending}
          onClick={async () => {
            setError("");
            try {
              setHistory(
                await request<History>("?view=bankHistory&itemId=" + selected),
              );
            } catch (error) {
              setError(
                error instanceof Error
                  ? error.message
                  : "No se pudo consultar el historial.",
              );
            }
          }}
        >
          Consultar historial y aplicaciones
        </button>
      </div>
      {error && (
        <p role="alert" className={`${styles.notice} ${styles.error}`}>
          {error}
        </p>
      )}
      {history && (
        <>
          <h3>Versiones del reactivo</h3>
          <div className={styles.list}>
            {history.history.map((v) => (
              <article key={v.id} className={styles.listItem}>
                <strong>Revisión {v.version}</strong>
                <p>{v.reason}</p>
                <p>{v.definition.prompt}</p>
                <button
                  type="button"
                  className={styles.secondary}
                  onClick={() => {
                    setItem(structuredClone(v.definition));
                    setDirty(true);
                    onDirty(true);
                  }}
                >
                  Recuperar como borrador de una nueva revisión
                </button>
              </article>
            ))}
          </div>
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <caption>
                Aplicaciones visibles por campaña y versión de instrumento; no
                se combinan resultados
              </caption>
              <thead>
                <tr>
                  <th>Revisión de banco</th>
                  <th>Versión de instrumento</th>
                  <th>Campaña</th>
                  <th>Iniciadas</th>
                  <th>Completadas</th>
                </tr>
              </thead>
              <tbody>
                {history.usage.map((row, j) => (
                  <tr key={j}>
                    <td>{row.bank_version}</td>
                    <td>{row.version_id}</td>
                    <td>{row.campaign_id}</td>
                    <td>{row.started}</td>
                    <td>{row.completed}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
}
