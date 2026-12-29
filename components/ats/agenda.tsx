"use client";
import { useState } from "react";
import type { AtsRow } from "@/lib/ats/schema";
import { object, str } from "./helpers";
import styles from "./ats.module.css";
export function AgencyAgenda({
  records,
  currentUser,
}: {
  records: AtsRow[];
  currentUser: string;
}) {
  const [month, setMonth] = useState(() =>
      new Date().toISOString().slice(0, 7),
    ),
    [own, setOwn] = useState(false),
    [view, setView] = useState("list");
  const dates = records
    .flatMap((r) => {
      const d = object(r.data),
        date = str(d.scheduledAt ?? d.dueAt ?? d.plannedAt);
      return date && (!own || d.assignee === currentUser)
        ? [{ record: r, data: d, date }]
        : [];
    })
    .sort((a, b) => a.date.localeCompare(b.date));
  const selected = dates.filter((x) => x.date.startsWith(month)),
    base = new Date(month + "-01T12:00:00"),
    last = new Date(base.getFullYear(), base.getMonth() + 1, 0).getDate(),
    offset = (base.getDay() + 6) % 7;
  const today = new Date().toLocaleDateString("sv-SE");
  return (
    <details>
      <summary>Agenda de entrevistas, actividades y difusión</summary>
      <div className={styles.actions}>
        <label>
          Mes de consulta
          <input
            type="month"
            value={month}
            onChange={(e) => {
              if (e.target.value) setMonth(e.target.value);
            }}
          />
        </label>
        <label className={styles.check}>
          <input
            type="checkbox"
            checked={own}
            onChange={(e) => setOwn(e.target.checked)}
          />
          Solo mis actividades asignadas
        </label>
        <button
          type="button"
          aria-pressed={view === "calendar"}
          onClick={() => setView((v) => (v === "list" ? "calendar" : "list"))}
        >
          {view === "list" ? "Ver calendario" : "Ver lista"}
        </button>
      </div>
      {view === "calendar" ? (
        <div
          className={styles.calendar}
          role="region"
          aria-label={"Calendario " + month}
        >
          {["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"].map((d) => (
            <strong key={d}>{d}</strong>
          ))}
          {Array.from({ length: offset }, (_, i) => (
            <div key={"empty" + i} />
          ))}
          {Array.from({ length: last }, (_, i) => {
            const key = month + "-" + String(i + 1).padStart(2, "0");
            return (
              <div key={key} aria-label={key}>
                <b>{i + 1}</b>
                {selected
                  .filter((x) => x.date.startsWith(key))
                  .map((x) => (
                    <p key={x.record.id}>
                      {str(x.data.title)}
                      <br />
                      <small>{str(x.data.status)}</small>
                    </p>
                  ))}
              </div>
            );
          })}
        </div>
      ) : (
        <ol className={styles.timeline}>
          {selected.map((x) => (
            <li key={x.record.id}>
              <strong>{str(x.data.title)}</strong>
              <time dateTime={x.date}>
                {new Date(x.date).toLocaleString("es-MX")}
              </time>
              <span>
                {str(x.data.status)}
                {x.date.slice(0, 10) < today &&
                ![
                  "Completada",
                  "Finalizada",
                  "Publicado",
                  "Cancelada",
                  "Concluida",
                ].includes(str(x.data.status))
                  ? " · Fecha vencida, revisar seguimiento"
                  : ""}
              </span>
            </li>
          ))}
        </ol>
      )}
      {!selected.length && <p>No hay actividades con fecha en este periodo.</p>}
      <p>
        Agenda interna. No se envían invitaciones ni recordatorios a terceros.
      </p>
    </details>
  );
}
