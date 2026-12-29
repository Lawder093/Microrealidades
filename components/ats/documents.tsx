"use client";
import { useCallback, useEffect, useState } from "react";
import { useEcosystem } from "@/components/ecosystem-provider";
import styles from "./ats.module.css";
export function CandidateDocuments({
  applicationId,
  clientId,
  vacancyId,
  readOnly = false,
}: {
  applicationId?: string;
  clientId?: string;
  vacancyId?: string;
  readOnly?: boolean;
}) {
  const { workspaceFetch } = useEcosystem();
  const [files, setFiles] = useState<
      Array<{
        id: string;
        name: string;
        size: number;
        shared_with_client: boolean;
      }>
    >([]),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    const r = await workspaceFetch(
      "/api/microtalento/documentos" +
        (applicationId ? "?application=" + applicationId : ""),
    );
    const d = await r.json();
    if (r.ok) setFiles(d);
    else setError(d.error);
  }, [applicationId, workspaceFetch]);
  useEffect(() => {
    const timer = setTimeout(() => {
      void load().catch((e) => setError((e as Error).message));
    }, 0);
    return () => clearTimeout(timer);
  }, [load]);
  return (
    <section>
      <h5>
        {readOnly ? "Documentos compartidos contigo" : "Documentos autorizados"}
      </h5>
      <p>
        {readOnly
          ? "Solo aparecen los archivos que el responsable autorizó para tu cuenta."
          : "Solicita únicamente los archivos pertinentes para esta etapa. PDF, PNG o JPEG, hasta 3 MB. Se guardan en almacenamiento privado."}
      </p>
      {error && <p role="alert">{error}</p>}
      {!readOnly && (
        <form
          className={styles.formGrid}
          onSubmit={async (e) => {
            e.preventDefault();
            if (!applicationId || !clientId || !vacancyId) return;
            const form = new FormData(e.currentTarget);
            form.set("applicationId", applicationId);
            form.set("clientId", clientId);
            form.set("vacancyId", vacancyId);
            setBusy(true);
            try {
              const r = await workspaceFetch("/api/microtalento/documentos", {
                method: "POST",
                body: form,
              });
              const d = await r.json();
              if (!r.ok) throw Error(d.error);
              setError("");
              await load();
            } catch (e) {
              setError((e as Error).message);
            } finally {
              setBusy(false);
            }
          }}
        >
          <label className={styles.field}>
            Archivo autorizado
            <input
              type="file"
              name="file"
              accept="application/pdf,image/png,image/jpeg"
              required
            />
          </label>
          <label className={styles.check}>
            <input type="checkbox" required />
            Confirmo la pertinencia y autorización para guardar este archivo.
          </label>
          <button disabled={busy}>
            {busy ? "Guardando archivo…" : "Guardar documento privado"}
          </button>
        </form>
      )}
      {!files.length && <p>No hay documentos disponibles en este ámbito.</p>}
      {files.map((f) => (
        <div key={f.id} className={styles.row}>
          <p>
            {f.name} · {Math.ceil(f.size / 1024)} KB
          </p>
          <div className={styles.actions}>
            <button
              onClick={async () => {
                try {
                  const r = await workspaceFetch(
                    "/api/microtalento/documentos?document=" + f.id,
                  );
                  const d = await r.json();
                  if (!r.ok) throw Error(d.error);
                  window.open(d.url, "_blank", "noopener,noreferrer");
                } catch (e) {
                  setError((e as Error).message);
                }
              }}
            >
              Abrir acceso de 60 segundos
            </button>
            {!readOnly && (
              <button
                onClick={async () => {
                  try {
                    const r = await workspaceFetch(
                      "/api/microtalento/documentos",
                      {
                        method: "POST",
                        headers: { "content-type": "application/json" },
                        body: JSON.stringify({
                          id: f.id,
                          shared: !f.shared_with_client,
                        }),
                      },
                    );
                    const d = await r.json();
                    if (!r.ok) throw Error(d.error);
                    await load();
                  } catch (e) {
                    setError((e as Error).message);
                  }
                }}
              >
                {f.shared_with_client
                  ? "Retirar acceso del cliente"
                  : "Autorizar archivo para el cliente asignado"}
              </button>
            )}
          </div>
        </div>
      ))}
    </section>
  );
}
