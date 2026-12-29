"use client";
import { type AtsRow } from "@/lib/ats/schema";
import { talentCatalogPresentation } from "@/lib/talent-catalog";
import { downloadAgencyFile } from "@/lib/ats/pdf";
import styles from "./ats.module.css";
import { str, object } from "./helpers";
import type { AgencyWorkspaceModel } from "./use-workspace";
export function AgencyTemplatesPanel({
  model,
}: {
  model: AgencyWorkspaceModel;
}) {
  const {
    snapshot,
    templateEditing,
    setTemplateEditing,
    templateBase,
    setTemplateBase,
    busy,
    templateTests,
    setTemplateTests,
    optionalTests,
    setOptionalTests,
    perform,
    clients,
    vacancy,
    createTemplate,
  } = model;
  return (
    <>
      <h4>Plantillas reutilizables de baterías</h4>
      <p>
        Una plantilla compartida contiene configuración, nunca expedientes de un
        cliente. Cambiarla no modifica las aplicaciones anteriores.
      </p>
      <form
        key={str(templateEditing?.id ?? "new") + str(templateBase.id ?? "")}
        onSubmit={(e) => void createTemplate(e)}
      >
        <div className={styles.formGrid}>
          <label className={styles.field}>
            Nombre de la plantilla
            <input
              name="name"
              required
              minLength={3}
              defaultValue={str(templateEditing?.name ?? "")}
            />
          </label>
          <label className={styles.field}>
            Tiempo de aplicación configurado, en minutos
            <input
              name="minutes"
              type="number"
              defaultValue={Number(templateBase.minutes ?? 90)}
              min={1}
              max={240}
            />
          </label>
          <label className={styles.field}>
            Instrucciones
            <textarea
              name="instructions"
              defaultValue={str(templateBase.instructions)}
            />
          </label>
          <label className={styles.field}>
            Motivo de esta revisión
            <input name="reason" required minLength={3} />
          </label>
        </div>
        <ol className={styles.list} aria-label="Orden de aplicación">
          {templateTests.map((id, i) => (
            <li key={id} className={styles.listRow}>
              <span>
                {i + 1}.{" "}
                {talentCatalogPresentation.find((t) => t.id === id)?.name}
              </span>
              <button
                type="button"
                disabled={i === 0}
                onClick={() => {
                  const copy = [...templateTests];
                  [copy[i], copy[i - 1]] = [copy[i - 1], copy[i]];
                  setTemplateTests(copy);
                }}
              >
                Subir
              </button>
              <button
                type="button"
                disabled={i === templateTests.length - 1}
                onClick={() => {
                  const copy = [...templateTests];
                  [copy[i], copy[i + 1]] = [copy[i + 1], copy[i]];
                  setTemplateTests(copy);
                }}
              >
                Bajar
              </button>
            </li>
          ))}
        </ol>
        <ol className={styles.testList}>
          {talentCatalogPresentation.map((test) => (
            <li key={test.id}>
              <label>
                <input
                  type="checkbox"
                  checked={templateTests.includes(test.id)}
                  onChange={(e) =>
                    setTemplateTests((ids) =>
                      e.target.checked
                        ? [...ids, test.id]
                        : ids.filter((id) => id !== test.id),
                    )
                  }
                />
                {test.name}
              </label>
              <label>
                <input
                  type="checkbox"
                  disabled={!templateTests.includes(test.id)}
                  checked={optionalTests.includes(test.id)}
                  onChange={(e) =>
                    setOptionalTests((ids) =>
                      e.target.checked
                        ? [...ids, test.id]
                        : ids.filter((id) => id !== test.id),
                    )
                  }
                />
                Opcional para el participante
              </label>
            </li>
          ))}
        </ol>
        <label className={styles.check}>
          <input
            type="checkbox"
            name="shared"
            defaultChecked={templateEditing?.shared === true}
          />
          Compartir la configuración en este espacio
        </label>
        <button disabled={!templateTests.length || busy}>
          Guardar plantilla
        </button>
      </form>
      {snapshot?.templates.map((t) => (
        <details key={t.id}>
          <summary>
            {str(t.name)} · {str(t.kind)} · revisión {str(t.current_revision)}
            {t.archived ? " · Archivada" : ""}
          </summary>
          {((t.versions as AtsRow[]) ?? []).map((v) => (
            <div className={styles.row} key={v.id}>
              <p>
                Versión {str(v.revision)} · {str(v.reason)}
              </p>
              <button
                onClick={() =>
                  downloadAgencyFile(
                    `plantilla-${v.revision}.json`,
                    JSON.stringify(v.definition, null, 2),
                    "application/json",
                  )
                }
              >
                Exportar definición
              </button>
              {t.kind === "battery" && (
                <>
                  <button
                    onClick={() => {
                      setTemplateEditing(t);
                      setTemplateBase({ ...object(v.definition), id: v.id });
                      setTemplateTests(
                        (
                          object(v.definition).tests as Array<{
                            testId: string;
                          }>
                        ).map((x) => x.testId),
                      );
                      setOptionalTests(
                        (
                          object(v.definition).tests as Array<{
                            testId: string;
                            required: boolean;
                          }>
                        )
                          .filter((x) => !x.required)
                          .map((x) => x.testId),
                      );
                    }}
                  >
                    Editar en nueva revisión
                  </button>
                  <button
                    onClick={() => {
                      setTemplateEditing(null);
                      setTemplateBase({ ...object(v.definition), id: v.id });
                      setTemplateTests(
                        (
                          object(v.definition).tests as Array<{
                            testId: string;
                          }>
                        ).map((x) => x.testId),
                      );
                      setOptionalTests(
                        (
                          object(v.definition).tests as Array<{
                            testId: string;
                            required: boolean;
                          }>
                        )
                          .filter((x) => !x.required)
                          .map((x) => x.testId),
                      );
                    }}
                  >
                    Duplicar configuración como nueva plantilla
                  </button>
                </>
              )}
              <button
                onClick={() =>
                  perform("template.save", {
                    id: t.id,
                    kind: t.kind,
                    name: str(t.name) + " · Nueva revisión",
                    expected: t.current_revision,
                    shared: t.shared,
                    reason:
                      "Nueva revisión a partir de una definición conservada",
                    definition: v.definition,
                  })
                }
              >
                Crear revisión conservando esta configuración
              </button>
              {t.kind === "profile" && vacancy && (
                <button
                  onClick={() =>
                    perform("profile.save", {
                      clientId: vacancy.client_id,
                      id: vacancy.id,
                      expected: vacancy.revision,
                      requestKey: crypto.randomUUID(),
                      definition: {
                        ...object(object(v.definition).profile),
                        company: clients.find((c) => c.id === vacancy.client_id)
                          ?.name,
                        title: vacancy.title,
                        positions: vacancy.positions,
                      },
                    })
                  }
                >
                  Aplicar a la vacante seleccionada
                </button>
              )}
            </div>
          ))}
          <button
            onClick={() =>
              perform("template.archive", {
                id: t.id,
                archived: !t.archived,
              })
            }
          >
            {t.archived ? "Reactivar" : "Archivar plantilla"}
          </button>
        </details>
      ))}
    </>
  );
}
