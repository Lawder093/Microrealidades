"use client";

import Link from "next/link";
import { Fragment, useEffect, useState, type ReactNode } from "react";
import { useEcosystem } from "@/components/ecosystem-provider";
import { useMicrohubAuth } from "@/components/microhub-auth-provider";
import { canUseModule, visibleModules } from "@/lib/module-access";

export function WorkspaceSelector() {
  const { data, workspaceId, selectWorkspace } = useEcosystem();
  if (!data?.workspaces.length) return null;
  return (
    <label className="ecosystem-workspace">
      Institución y espacio de trabajo
      <select
        value={workspaceId}
        onChange={(event) => selectWorkspace(event.target.value)}
      >
        {data.workspaces.map((space) => (
          <option key={space.id} value={space.id}>
            {
              data.organizations.find((org) => org.id === space.organization_id)
                ?.name
            }{" "}
            · {space.name}
          </option>
        ))}
      </select>
    </label>
  );
}

export function EcosystemNavigation() {
  const { session } = useMicrohubAuth();
  const { data } = useEcosystem();
  if (!session) return null;
  return (
    <div className="microhub-account-actions">
      <Link className="section-link" href="/micro-id">
        Mi MicroID ↗
      </Link>
      {data?.permissions.author && (
        <Link className="section-link" href="/publicaciones/gestor">
          Gestor editorial ↗
        </Link>
      )}
      {(data?.permissions.superadmin ||
        data?.organizations.some(
          (org) => org.role === "institution_admin",
        )) && (
        <Link className="section-link" href="/microhub/admin">
          MicroAdmin ↗
        </Link>
      )}
    </div>
  );
}

export function ModuleCatalog() {
  const { data, loading, error, workspaceId, reload } = useEcosystem();
  const { session } = useMicrohubAuth();
  if (!session)
    return <p>Inicia sesión para consultar tus servicios y herramientas.</p>;
  if (loading && !data)
    return <p aria-busy="true">Consultando tus servicios…</p>;
  if (error)
    return (
      <div role="status">
        <p>{error}</p>
        <button className="section-link" onClick={() => void reload()}>
          Reintentar
        </button>
      </div>
    );
  const modules = visibleModules(data, workspaceId);
  return (
    <>
      <WorkspaceSelector />
      {!modules.length && (
        <p>
          Todavía no dispones de accesos habilitados en este espacio. Tu administrador puede asignarte las herramientas correspondientes.
        </p>
      )}
      <div className="hub-grid">
        {modules
          .map((module) => {
            const allowed = canUseModule(data, workspaceId, module.id);
            const content = (
              <>
                <h2>{module.name}</h2>
                <p>{module.description}</p>
                <small>
                  {module.status === "coming_soon"
                    ? "Próximamente"
                    : allowed
                      ? "Abrir módulo ↗"
                      : "Abrir Laboratorio ↗"}
                </small>
              </>
            );
            return (
              <Link
                prefetch={false}
                className="hub-card"
                key={module.id}
                href={module.id === "microtalento" ? (allowed ? "/microtalento" : "/microtalento?seccion=laboratorio") : module.route}
              >
                {content}
              </Link>
            );
          })}
      </div>
    </>
  );
}

export function ModuleAccess({
  moduleId,
  children,
}: {
  moduleId: string;
  children: ReactNode;
}) {
  const { data, loading, error, workspaceId, workspaceFetch } = useEcosystem();
  const [verification, setVerification] = useState<{userId: string; workspace: string; module: string; allowed: boolean} | null>(null);
  const userId = data?.profile.user_id ?? "";
  const allowed = canUseModule(data, workspaceId, moduleId);
  useEffect(() => {
    if (!allowed) return;
    let active = true;
    void workspaceFetch(`/api/ecosystem/access?module=${encodeURIComponent(moduleId)}`).then(r => {
      if (active) setVerification({userId,workspace:workspaceId,module:moduleId,allowed:r.ok});
    }).catch(() => { if (active) setVerification({userId,workspace:workspaceId,module:moduleId,allowed:false}); });
    return () => { active=false; };
  }, [data, userId, allowed, workspaceId, moduleId, workspaceFetch]);
  const verified = verification?.userId === userId && verification.workspace === workspaceId && verification.module === moduleId;
  if ((loading && !data) || (allowed && !verified))
    return (
      <section className="hub-section" aria-busy="true">
        Consultando acceso…
      </section>
    );
  if (
    !allowed || !verification?.allowed
  )
    return (
      <section className="hub-section">
        <h2>
          Revisa tus <em>servicios.</em>
        </h2>
        <p>
          {error ||
            "Este módulo no está habilitado para tu cuenta en el espacio seleccionado."}
        </p>
        <WorkspaceSelector />
        <Link className="section-link" href="/microhub">
          Volver a MicroHub ↗
        </Link>
      </section>
    );
  return (
    <Fragment key={workspaceId}>
      <div className="ecosystem-module-context">
        <WorkspaceSelector />
      </div>
      {children}
    </Fragment>
  );
}
