"use client";
import {
  vacancyTypes,
  vacancyStates,
  vacancyStateLabels,
  profileStateLabels,
  defaultStages,
  type AtsRow,
} from "@/lib/ats/schema";
import { ProfileEditor } from "./profile-editor";
import styles from "./ats.module.css";
import { str, value, object } from "./helpers";
import type { AgencyWorkspaceModel } from "./use-workspace";
export function AgencyVacanciesPanel({
  model,
}: {
  model: AgencyWorkspaceModel;
}) {
  const {
    snapshot,
    capabilities,
    setView,
    clientId,
    setVacancy,
    busy,
    profileEditorId,
    setProfileEditor,
    mutate,
    perform,
    allVacancies,
    vacancies,
    client,
    createVacancy,
  } = model;
  return (
    <>
      {clientId && capabilities.profiles ? (
        <form
          onSubmit={(e) => void createVacancy(e)}
          className={styles.formGrid}
        >
          <h4>Nueva vacante de {str(client?.name)}</h4>
          <label className={styles.field}>
            Nombre de la posición
            <input name="title" required minLength={3} />
          </label>
          <label className={styles.field}>
            Posiciones solicitadas
            <input
              name="positions"
              type="number"
              min={1}
              max={10000}
              defaultValue={1}
              required
            />
          </label>
          <label className={styles.field}>
            Tipo de reclutamiento
            <select name="type">
              {vacancyTypes.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
          <label className={styles.field}>
            Prioridad
            <select name="priority">
              <option>Media</option>
              <option>Alta</option>
              <option>Baja</option>
            </select>
          </label>
          <label className={styles.field}>
            Ubicación
            <input name="location" />
          </label>
          <label className={styles.field}>
            Modalidad
            <select name="modality">
              <option>Presencial</option>
              <option>Híbrida</option>
              <option>Remota</option>
            </select>
          </label>
          <label className={styles.field}>
            Fecha objetivo
            <input name="targetDate" type="date" />
          </label>
          <details>
            <summary>Configurar etapas del proceso</summary>
            <label>
              Una etapa por línea
              <textarea
                name="stages"
                rows={8}
                defaultValue={defaultStages.join("\n")}
              />
            </label>
            <p>
              Las evaluaciones y referencias son opcionales. Configura un
              proceso pertinente para esta vacante.
            </p>
          </details>
          <button disabled={busy}>Crear vacante</button>
        </form>
      ) : (
        <p>
          Selecciona un cliente con permiso de edición para crear una vacante.
        </p>
      )}
      {vacancies.map((v) => (
        <div key={v.id} className={styles.row}>
          <h4>
            {str(v.code)} · {str(v.title)}
          </h4>
          <p>
            {str(v.positions)} posiciones · Perfil:{" "}
            {profileStateLabels[str(v.profile_state)] ?? str(v.profile_state)}
          </p>
          <div className={styles.actions}>
            {capabilities.profiles ? (
              <label>
                Estado de vacante
                <select
                  aria-label="Estado de vacante"
                  value={str(v.status)}
                  onChange={(e) =>
                    perform("vacancy.status", {
                      clientId: v.client_id,
                      id: v.id,
                      status: e.target.value,
                    })
                  }
                >
                  {vacancyStates.map((s) => (
                    <option key={s} value={s}>
                      {vacancyStateLabels[s]}
                    </option>
                  ))}
                </select>
              </label>
            ) : (
              <p>
                Estado:{" "}
                {
                  vacancyStateLabels[
                    v.status as keyof typeof vacancyStateLabels
                  ]
                }
              </p>
            )}
            {capabilities.profiles && (
              <button
                onClick={() => {
                  setProfileEditor(v.id);
                  setVacancy(v.id);
                }}
              >
                Abrir levantamiento
              </button>
            )}
            {capabilities.people && (
              <button
                onClick={() => {
                  setVacancy(v.id);
                  setView("applications");
                }}
              >
                Ver candidaturas
              </button>
            )}
          </div>
          {capabilities.profiles && (
            <form
              className={styles.actions}
              onSubmit={(e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget);
                perform("vacancy.battery", {
                  clientId: v.client_id,
                  id: v.id,
                  versionId: value(f, "versionId"),
                });
              }}
            >
              <label>
                Batería opcional
                <select name="versionId" required>
                  <option value="">Seleccionar una versión</option>
                  {snapshot?.templates
                    .filter((t) => t.kind === "battery" && !t.archived)
                    .flatMap((t) =>
                      ((t.versions as AtsRow[]) ?? []).map((tv) => (
                        <option key={tv.id} value={tv.id}>
                          {str(t.name)} · revisión {str(tv.revision)}
                        </option>
                      )),
                    )}
                </select>
              </label>
              <button disabled={busy}>Asignar esta versión</button>
            </form>
          )}
          {capabilities.profiles && (
            <details>
              <summary>Revisar etapas configuradas</summary>
              <form
                key={str(v.revision)}
                onSubmit={(e) => {
                  e.preventDefault();
                  const f = new FormData(e.currentTarget);
                  perform("vacancy.stages", {
                    clientId: v.client_id,
                    id: v.id,
                    expected: v.revision,
                    stages: value(f, "stages")
                      .split("\n")
                      .map((s) => s.trim())
                      .filter(Boolean),
                  });
                }}
              >
                <label>
                  Etapas de esta vacante
                  <textarea
                    name="stages"
                    rows={8}
                    defaultValue={(
                      (object(v.data).stages as string[]) ?? defaultStages
                    ).join("\n")}
                  />
                </label>
                <p>
                  Se conservan las etapas que ya contienen postulaciones y toda
                  su bitácora.
                </p>
                <button disabled={busy}>Guardar etapas</button>
              </form>
            </details>
          )}
          {v.public_enabled === true && (
            <a href={"/microtalento/vacantes/" + v.slug}>
              Ver publicación pública
            </a>
          )}
        </div>
      ))}
      {capabilities.profiles &&
        profileEditorId &&
        allVacancies.find((v) => v.id === profileEditorId) && (
          <ProfileEditor
            key={profileEditorId}
            vacancy={allVacancies.find((v) => v.id === profileEditorId)!}
            versions={snapshot?.profiles ?? []}
            mutate={mutate}
          />
        )}
    </>
  );
}
