"use client";
import { roleLabels, atsRoles } from "@/lib/ats/schema";
import styles from "./ats.module.css";
import { str, value } from "./helpers";
import type { AgencyWorkspaceModel } from "./use-workspace";
export function AgencyTeamPanel({ model }: { model: AgencyWorkspaceModel }) {
  const { context, snapshot, clientId, busy, perform } = model;
  return (
    <>
      <h4>Colaboración por cliente</h4>
      <p>
        Los roles pertenecen a este cliente, no al nombre de una persona ni a
        una licencia. Primero asigna Micro ID y el espacio desde MicroAdmin.
      </p>
      {context?.permissions.superadmin && (
        <details>
          <summary>Roles acumulativos en este espacio</summary>
          <form
            className={styles.formGrid}
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              perform("workspace.role.set", {
                userId: value(f, "userId"),
                role: value(f, "role"),
                active: true,
              });
            }}
          >
            <label className={styles.field}>
              Micro ID existente
              <input name="userId" required />
            </label>
            <label className={styles.field}>
              Rol de agencia
              <select name="role">
                {atsRoles.map((r) => (
                  <option key={r} value={r}>
                    {roleLabels[r]}
                  </option>
                ))}
              </select>
            </label>
            <label className={styles.check}>
              <input required type="checkbox" />
              Autorizo el alcance del rol dentro de este espacio
            </label>
            <button>Asignar rol de agencia</button>
          </form>
          {snapshot?.workspaceRoles?.map((r) => (
            <p key={str(r.user_id) + str(r.role)}>
              {str(r.user_id)} ·{" "}
              {roleLabels[r.role as (typeof atsRoles)[number]]} ·{" "}
              {r.active ? "Activo" : "Retirado"}{" "}
              <button
                onClick={() =>
                  perform("workspace.role.set", {
                    userId: r.user_id,
                    role: r.role,
                    active: !r.active,
                  })
                }
              >
                {r.active ? "Revocar rol" : "Reactivar rol"}
              </button>
            </p>
          ))}
        </details>
      )}
      {clientId && (
        <form
          className={styles.formGrid}
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            perform("member.set", {
              clientId,
              userId: value(f, "userId"),
              role: value(f, "role"),
              active: true,
            });
          }}
        >
          <label className={styles.field}>
            UUID del Micro ID
            <input name="userId" required />
          </label>
          <label className={styles.field}>
            Rol
            <select name="role">
              {atsRoles.map((r) => (
                <option key={r} value={r}>
                  {roleLabels[r]}
                </option>
              ))}
            </select>
          </label>
          <label className={styles.check}>
            <input type="checkbox" required />
            Autorizo el alcance de acceso de este rol a los datos del cliente
          </label>
          <button disabled={busy}>Asignar colaboración</button>
        </form>
      )}
      {snapshot?.members.map((m) => (
        <div className={styles.row} key={str(m.client_id) + str(m.user_id)}>
          <p>
            {str(m.user_id)} · {roleLabels[m.role as (typeof atsRoles)[number]]}{" "}
            · {m.active ? "Activo" : "Retirado"}
          </p>
          <button
            onClick={() =>
              perform("member.set", {
                clientId: m.client_id,
                userId: m.user_id,
                role: m.role,
                active: !m.active,
              })
            }
          >
            {m.active ? "Revocar colaboración" : "Reactivar colaboración"}
          </button>
        </div>
      ))}
      {context?.permissions.superadmin && (
        <details>
          <summary>Activación y recepción de solicitudes empresariales</summary>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              perform("settings.save", {
                enabled: true,
                notice: value(f, "notice"),
                noticeVersion: value(f, "noticeVersion"),
              });
            }}
          >
            <p>
              Este espacio y tu Micro ID recibirán las solicitudes del
              formulario público. Configura únicamente un aviso revisado y
              autorizado.
            </p>
            <label className={styles.field}>
              Aviso de privacidad
              <textarea name="notice" required minLength={30} />
            </label>
            <label className={styles.field}>
              Versión del aviso
              <input name="noticeVersion" required />
            </label>
            <button disabled={busy}>Activar recepción en este espacio</button>
          </form>
        </details>
      )}
    </>
  );
}
