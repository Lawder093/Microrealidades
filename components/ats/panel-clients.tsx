"use client";
import { useState } from "react";
import { AgencyClientEditor } from "./client-editor";
import { clientStates } from "@/lib/ats/schema";
import styles from "./ats.module.css";
import { str, object, value } from "./helpers";
import type { AgencyWorkspaceModel } from "./use-workspace";
export function AgencyClientsPanel({ model }: { model: AgencyWorkspaceModel }) {
  const {
    setView,
    clientId,
    setClient,
    busy,
    perform,
    clients,
    createClient,
    mutate,
    capabilities,
  } = model;
  const [search, setSearch] = useState("");
  return (
    <>
      <h4>Clientes y prospectos</h4>
      {capabilities.create_client && (
        <form
          aria-label="Alta de cliente"
          onSubmit={(e) => void createClient(e)}
          className={styles.formGrid}
        >
          <label className={styles.field}>
            Nombre comercial
            <input name="name" required minLength={2} />
          </label>
          <label className={styles.field}>
            Giro o sector
            <input name="sector" />
          </label>
          <label className={styles.field}>
            Ubicación
            <input name="location" />
          </label>
          <label className={styles.field}>
            Estado comercial
            <select name="status">
              {clientStates.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
          <label className={styles.field}>
            Contacto empresarial
            <input name="contact" />
          </label>
          <label className={styles.field}>
            Puesto del contacto
            <input name="role" />
          </label>
          <label className={styles.field}>
            Correo del contacto
            <input name="email" type="email" />
          </label>
          <label className={styles.field}>
            Teléfono del contacto
            <input name="phone" type="tel" />
          </label>
          <button disabled={busy}>Crear cliente o prospecto</button>
        </form>
      )}
      <label>
        Buscar cliente o prospecto
        <input value={search} onChange={(e) => setSearch(e.target.value)} />
      </label>
      {clients
        .filter((c) => str(c.name).toLowerCase().includes(search.toLowerCase()))
        .map((c) => (
          <details key={c.id} open={c.id === clientId}>
            <summary>
              {str(c.name)} · {str(object(c.data).status)}
            </summary>
            <p>
              {str(object(c.data).sector)} · {str(object(c.data).location)}
            </p>
            <p>ID: {c.id}</p>
            <details>
              <summary>Editar expediente empresarial</summary>
              <AgencyClientEditor
                key={c.id + str(c.revision)}
                client={c}
                mutate={mutate}
              />
            </details>
            <div className={styles.actions}>
              <button
                onClick={() => {
                  setClient(c.id);
                  setView("vacancies");
                }}
              >
                Ver sus vacantes
              </button>
              <label>
                Estado
                <select
                  value={str(object(c.data).status)}
                  onChange={(e) =>
                    perform("client.save", {
                      clientId: c.id,
                      expected: c.revision,
                      data: {
                        ...object(c.data),
                        name: c.name,
                        status: e.target.value,
                      },
                    })
                  }
                >
                  {clientStates.map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </label>
            </div>
            {(
              (object(c.data).contacts as Array<Record<string, string>>) ?? []
            ).map((contact, i) => (
              <p key={i}>
                {contact.name} · {contact.role} · {contact.email} ·{" "}
                {contact.phone}
              </p>
            ))}
            <form
              className={styles.formGrid}
              onSubmit={(e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget);
                perform("client.save", {
                  clientId: c.id,
                  expected: c.revision,
                  data: {
                    ...object(c.data),
                    name: c.name,
                    contacts: [
                      ...((object(c.data).contacts as unknown[]) ?? []),
                      {
                        name: value(f, "name"),
                        role: value(f, "role"),
                        email: value(f, "email"),
                        phone: value(f, "phone"),
                      },
                    ],
                  },
                });
              }}
            >
              <label className={styles.field}>
                Nuevo contacto
                <input name="name" required />
              </label>
              <label className={styles.field}>
                Cargo
                <input name="role" />
              </label>
              <label className={styles.field}>
                Correo
                <input name="email" type="email" />
              </label>
              <label className={styles.field}>
                Teléfono
                <input name="phone" />
              </label>
              <button>Añadir contacto</button>
            </form>
          </details>
        ))}
    </>
  );
}
