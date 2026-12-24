"use client";
import { ResearchField } from "./field";
import { useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { saveResearchFile } from "./client-utils";
import styles from "./research.module.css";
export function ResearchPrivacy() {
  const query = useSearchParams(),
    [error, setError] = useState(""),
    [message, setMessage] = useState(""),
    [pending, setPending] = useState(false);
  return (
    <section className={styles.root}>
      <div className={styles.participant}>
        <h1>Tu participación y tus derechos</h1>
        <p>
          Utiliza el código privado entregado al consentir. No necesitas Micro
          ID ni proporcionar datos de contacto. Este procedimiento sigue
          disponible aunque se desactive el laboratorio para nuevas campañas.
        </p>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const form = e.currentTarget,
              data = new FormData(form),
              action = String(
                (e.nativeEvent as SubmitEvent).submitter?.getAttribute(
                  "value",
                ) ?? "export",
              );
            if (
              action === "withdraw" &&
              !window.confirm(
                "¿Retirar tu participación de los nuevos análisis de esta campaña?",
              )
            )
              return;
            setPending(true);
            setError("");
            setMessage("");
            void (async () => {
              try {
                const slug = String(data.get("slug")).trim(),
                  response = await fetch("/api/investigacion/participar", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                      action,
                      slug,
                      recoveryCode: String(data.get("code")).trim(),
                    }),
                  });
                if (!response.ok) throw Error((await response.json()).error);
                if (action === "export") {
                  saveResearchFile(
                    await response.blob(),
                    "mis-respuestas-investigacion.json",
                  );
                  setMessage(
                    "Se descargó una copia de tus respuestas confirmadas.",
                  );
                } else
                  setMessage(
                    "Tu participación fue retirada de nuevos análisis. Se registró una solicitud de revisión de conservación; esto no declara una eliminación física automática.",
                  );
              } catch (error) {
                setError(
                  error instanceof Error
                    ? error.message
                    : "No se pudo completar la solicitud.",
                );
              } finally {
                setPending(false);
              }
            })();
          }}
        >
          <ResearchField className={styles.field}>
            Identificador de campaña (último nombre del enlace, sin los tokens)
            <input
              name="slug"
              required
              pattern="[a-z0-9-]{6,160}"
              defaultValue={query.get("campana") ?? ""}
            />
          </ResearchField>
          <ResearchField className={styles.field}>
            Código privado de recuperación
            <input
              name="code"
              autoComplete="off"
              type="password"
              minLength={40}
              maxLength={90}
              required
            />
          </ResearchField>
          <div className={styles.toolbar}>
            <button
              className={styles.button}
              name="action"
              value="export"
              disabled={pending}
            >
              Descargar mis respuestas
            </button>
            <button
              className={styles.danger}
              name="action"
              value="withdraw"
              disabled={pending}
            >
              Retirar mi participación
            </button>
          </div>
        </form>
        {error && (
          <p role="alert" className={styles.notice}>
            {error}
          </p>
        )}
        <p role="status">{message}</p>
        <p>
          Para consultas sobre la investigación o solicitudes que requieran otro
          procedimiento, utiliza el contacto del responsable indicado en el
          consentimiento de tu campaña. La plataforma no sustituye al equipo
          investigador.
        </p>
        <Link href="/">Volver a Microrealidades</Link>
      </div>
    </section>
  );
}
