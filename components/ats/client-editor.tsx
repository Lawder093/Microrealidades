"use client";
import { useState } from "react";
import { clientStates, type AtsRow } from "@/lib/ats/schema";
import type { AgencyMutation } from "./profile-editor";
import { object, str } from "./helpers";
import styles from "./ats.module.css";
export function AgencyClientEditor({
  client,
  mutate,
}: {
  client: AtsRow;
  mutate: AgencyMutation;
}) {
  const [draft, setDraft] = useState<Record<string, unknown>>({
    ...object(client.data),
    name: client.name,
  });
  const [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false);
  const contacts = (draft.contacts ?? []) as Array<Record<string, string>>;
  const update = (k: string, v: unknown) => setDraft((d) => ({ ...d, [k]: v }));
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        try {
          await mutate("client.save", {
            clientId: client.id,
            expected: client.revision,
            data: draft,
          });
          setMessage("Expediente actualizado.");
        } catch (e) {
          setMessage((e as Error).message);
        } finally {
          setBusy(false);
        }
      }}
    >
      <div className={styles.formGrid}>
        {[
          ["name", "Nombre comercial"],
          ["legalName", "Razón social"],
          ["sector", "Giro o sector"],
          ["location", "Ubicación"],
          ["website", "Sitio web"],
        ].map(([key, label]) => (
          <label className={styles.field} key={key}>
            {label}
            <input
              value={str(draft[key])}
              type={key === "website" ? "url" : "text"}
              required={key === "name"}
              onChange={(e) => update(key, e.target.value)}
            />
          </label>
        ))}
        <label className={styles.field}>
          Estado comercial
          <select
            aria-label="Estado comercial del expediente"
            value={str(draft.status)}
            onChange={(e) => update("status", e.target.value)}
          >
            {clientStates.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
        <label className={styles.field}>
          Observaciones pertinentes
          <textarea
            value={str(draft.notes)}
            onChange={(e) => update("notes", e.target.value)}
            rows={3}
          />
        </label>
      </div>
      <fieldset>
        <legend>Contactos autorizados de la empresa</legend>
        {contacts.map((contact, i) => (
          <div key={i} className={styles.formGrid}>
            {[
              ["name", "Nombre"],
              ["role", "Cargo"],
              ["email", "Correo"],
              ["phone", "Teléfono"],
            ].map(([k, label]) => (
              <label key={k}>
                {label} del contacto {i + 1}
                <input
                  type={k === "email" ? "email" : "text"}
                  value={contact[k] ?? ""}
                  required={k === "name"}
                  onChange={(e) =>
                    update(
                      "contacts",
                      contacts.map((c, n) =>
                        n === i ? { ...c, [k]: e.target.value } : c,
                      ),
                    )
                  }
                />
              </label>
            ))}
            <button
              type="button"
              onClick={() =>
                update(
                  "contacts",
                  contacts.filter((_, n) => n !== i),
                )
              }
            >
              Quitar contacto {i + 1} del expediente actual
            </button>
          </div>
        ))}
        <button
          type="button"
          disabled={contacts.length >= 30}
          onClick={() =>
            update("contacts", [
              ...contacts,
              { name: "", role: "", email: "", phone: "" },
            ])
          }
        >
          Agregar otro contacto
        </button>
      </fieldset>
      {message && <p role="status">{message}</p>}
      <button disabled={busy}>
        {busy ? "Guardando…" : "Guardar expediente empresarial"}
      </button>
    </form>
  );
}
