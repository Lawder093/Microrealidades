"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useMicrohubAuth } from "@/components/microhub-auth-provider";
export function ResearchEntry() {
  const { session, authFetch } = useMicrohubAuth(),
    [owner, setOwner] = useState("");
  useEffect(() => {
    let active = true;
    if (session)
      void authFetch("/api/investigacion/acceso")
        .then((r) => r.json())
        .then((data) => {
          if (active) setOwner(data.allowed ? session.user.id : "");
        })
        .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [session, authFetch]);
  if (!session || owner !== session.user.id) return null;
  return (
    <div className="hub-section-heading">
      <p className="section-label">Investigación · Acceso autorizado</p>
      <h2>
        Laboratorio <em>Psicométrico.</em>
      </h2>
      <p>Construcción, pilotaje y estudio de instrumentos experimentales.</p>
      <Link className="section-link" href="/microhub/laboratorio">
        Abrir laboratorio de investigación ↗
      </Link>
    </div>
  );
}
