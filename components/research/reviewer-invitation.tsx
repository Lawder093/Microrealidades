"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { useMicrohubAuth } from "@/components/microhub-auth-provider";
import styles from "./research.module.css";
export function ResearchReviewerInvitation() {
  const { session, loading, authFetch } = useMicrohubAuth(),
    token = useSearchParams().get("token") ?? "",
    [error, setError] = useState(""),
    [done, setDone] = useState(false),
    [pending, setPending] = useState(false);
  return (
    <section className={styles.root}>
      <h1>Revisión especializada</h1>
      <p>
        La invitación autoriza una versión concreta. No concede acceso a
        respuestas de participantes ni a la administración general.
      </p>
      {loading ? (
        <p role="status">Comprobando Micro ID…</p>
      ) : !session ? (
        <Link
          className={styles.button}
          href={
            "/ingresar?next=" +
            encodeURIComponent(
              "/microhub/laboratorio/invitacion?token=" + token,
            )
          }
        >
          Ingresar con el Micro ID invitado
        </Link>
      ) : done ? (
        <>
          <p role="status">Invitación aceptada.</p>
          <Link className={styles.button} href="/microhub/laboratorio">
            Abrir el laboratorio
          </Link>
        </>
      ) : (
        <button
          className={styles.button}
          disabled={pending || !token}
          onClick={async () => {
            setPending(true);
            try {
              const response = await authFetch("/api/investigacion/admin", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ action: "review.accept", token }),
              });
              if (!response.ok) throw Error((await response.json()).error);
              setDone(true);
              history.replaceState(
                null,
                "",
                "/microhub/laboratorio/invitacion",
              );
            } catch (error) {
              setError(
                error instanceof Error ? error.message : "No se pudo aceptar.",
              );
            } finally {
              setPending(false);
            }
          }}
        >
          Aceptar invitación con este Micro ID
        </button>
      )}
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
