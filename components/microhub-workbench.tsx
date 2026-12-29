"use client";

import Link from "next/link";
import { ResearchEntry } from "@/components/research/entry";
import dynamic from "next/dynamic";
import { Suspense, useId, useEffect,useState, type KeyboardEvent } from "react";
import { useMicrohubAuth } from "@/components/microhub-auth-provider";
import { useEcosystem } from "@/components/ecosystem-provider";
import { MicrohubPreview } from "@/components/microhub-preview";
import { WorkspaceSelector, ModuleCatalog } from "@/components/module-catalog";
import { MicrohubAccess, MicrohubAccount } from "@/components/microhub-access";
import { useSearchParams } from "next/navigation";
import { microtalentoPath, microtalentoSection, microtalentoSections } from "@/lib/microtalento-navigation";
import { canUseModule, canUseTool } from "@/lib/module-access";
import type { RecruiterView } from "@/components/super-battery-01";
import styles from "./microhub-workbench.module.css";

// El visitante no descarga el banco completo de reactivos ni la administración.
const SuperBattery01 = dynamic(
  () =>
    import("@/components/super-battery-01").then(
      (module) => module.SuperBattery01,
    ),
  { loading: () => <p role="status">Preparando Microtalento…</p> },
);
const Admin = dynamic(
  () => import("@/components/micro-admin").then((module) => module.MicroAdmin),
  { loading: () => <p role="status">Preparando administración…</p> },
);
function moveTab(event: KeyboardEvent<HTMLButtonElement>) {
  const tabs = Array.from(
    event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>(
      'button[role="tab"]',
    ) ?? [],
  );
  const index = tabs.indexOf(event.currentTarget);
  let next = index;
  if (event.key === "ArrowRight") next = (index + 1) % tabs.length;
  else if (event.key === "ArrowLeft")
    next = (index + tabs.length - 1) % tabs.length;
  else if (event.key === "Home") next = 0;
  else if (event.key === "End") next = tabs.length - 1;
  else return;
  event.preventDefault();
  tabs[next]?.focus();
  tabs[next]?.click();
}
const tools: Array<{ id: RecruiterView; label: string }> = [
  { id: "configure", label: "Preparar batería" },
  { id: "batteries", label: "Ligas para candidatos" },
  { id: "sessions", label: "Seguimiento" },
  { id: "results", label: "Resultados y PDF" },
];
const Laboratory = dynamic(() => import("@/components/admin/laboratory-panel").then(module => module.LaboratoryPanel), {loading:()=> <p role="status">Abriendo laboratorio…</p>});

export function MicrohubWorkbench({researchEnabled=false}:{researchEnabled?:boolean}) {
  const { session, loading } = useMicrohubAuth();
  if (loading)
    return (
      <section className="microhub-preview-section" aria-busy="true">
        <p>Preparando tu mesa de trabajo…</p>
      </section>
    );
  if (!session) return <MicrohubPreview />;
  return <section className="hub-section" data-microhub-state="catalog"><div className="hub-section-heading"><p className="section-label">MicroHub · Catálogo de herramientas</p><h2>Elige tu <em>espacio.</em></h2><p>Consulta las herramientas habilitadas para tu cuenta y espacio de trabajo.</p></div><MicrohubAccount /><ModuleCatalog />{researchEnabled&&<ResearchEntry/>}</section>;
}

const Agency = dynamic(()=>import('@/components/ats/workspace').then(m=>m.AtsWorkspace),{loading:()=> <p role="status">Preparando la agencia…</p>});
export function MicrotalentoWorkbench({atsEnabled=false}:{atsEnabled?:boolean}) {
  const {session,loading}=useMicrohubAuth();
  if(loading)return <section className="hub-section" role="status">Preparando Microtalento…</section>;
  if(!session)return <MicrohubAccess product="Microtalento">{null}</MicrohubAccess>;
  return <ProfessionalWorkbench key={session.user.id} atsEnabled={atsEnabled}/>;
}

const Reliability = dynamic(() => import("@/components/admin/reliability-panel").then(module => module.ReliabilityPanel), {loading:()=> <p role="status">Abriendo archivo de fiabilidad…</p>});

function ProfessionalWorkbench({atsEnabled=false}:{atsEnabled?:boolean}) {
  const id = useId();
  const { session, signOut } = useMicrohubAuth();
  const { data, loading, error, workspaceId, reload,workspaceFetch } = useEcosystem();
  const query=useSearchParams();
  const allowed = canUseModule(data, workspaceId, "microtalento");
  const[agencyAccess,setAgencyAccess]=useState({workspace:'',allowed:false,legacyAllowed:false});
  useEffect(()=>{
    if(!atsEnabled||!allowed||!workspaceId)return;
    let active=true;
    void workspaceFetch('/api/microtalento/ats?access=1').then(async r=>{const d=await r.json();if(active)setAgencyAccess({workspace:workspaceId,allowed:r.ok&&d.allowed===true,legacyAllowed:r.ok&&d.legacyAllowed===true});}).catch(()=>{if(active)setAgencyAccess({workspace:workspaceId,allowed:false,legacyAllowed:false});});
    return()=>{active=false;};
  },[atsEnabled,allowed,workspaceId,workspaceFetch]);
  const agencyAllowed=atsEnabled&&allowed&&Boolean(data?.permissions.superadmin||(agencyAccess.workspace===workspaceId&&agencyAccess.allowed));
  const legacyAllowed=allowed&&(!atsEnabled||Boolean(data?.permissions.superadmin)||(agencyAccess.workspace===workspaceId&&agencyAccess.legacyAllowed));
  const agencyReady=!atsEnabled||!allowed||Boolean(data?.permissions.superadmin)||agencyAccess.workspace===workspaceId;
  const laboratory = canUseTool(data, workspaceId, "microtalento", "laboratory");
  const reliability = canUseTool(data, workspaceId, "microtalento", "reliability");
  const administrator = Boolean(data?.permissions.superadmin || data?.organizations.some(org => org.role === "institution_admin"));
  const sections = microtalentoSections.filter(section => section.id === "agency" ? agencyAllowed : section.id === "laboratory" ? laboratory : section.id === "reliability" ? reliability : section.id === "team" ? administrator : legacyAllowed);
  const selected = query.get("seccion");
  const active={workspace:workspaceId,module:"microtalento",tool:selected ? microtalentoSection(selected) : sections[0]?.id ?? "configure"};
  const sectionAllowed=sections.some(section=>section.id===active.tool);
  const modules=data?.modules.filter(module=>module.id==="microtalento" && allowed)??[];
  const activeModule=modules[0];
  const workspace = data?.workspaces.find((space) => space.id === workspaceId);
  const navigationReady=Boolean(data&&!loading&&(!data.workspaces.length||workspaceId)&&agencyReady);
  const organization = data?.organizations.find(
    (org) => org.id === workspace?.organization_id,
  );
  const name =
    data?.profile.display_name ||
    session?.user.user_metadata?.display_name ||
    "tu equipo";
  // Son secciones de una misma vista: Next sincroniza useSearchParams con
  // History sin solicitar otra página ni repetir una redirección de entrada.
  const selectTool = (tool: string) => window.history.replaceState(null,"",microtalentoPath(tool));
  const moduleLabel =
    activeModule?.id === "microtalento"
      ? "Talento"
      : (activeModule?.name ?? "Tus herramientas");
  const toolLabel = sectionAllowed ? microtalentoSections.find(section=>section.id===active.tool)!.label : "Acceso restringido";
  return (
    <section
      className={`microhub-preview-section ${styles.root}`}
      aria-labelledby={`${id}-title`}
      data-microhub-state="professional" data-product="microtalento"
    >
      <div className="preview-heading">
        <div>
          <p className="section-label">Microtalento · Espacio profesional</p>
          <h2 id={`${id}-title`}>
            Tu trabajo,
            <br />
            <em>en un solo lugar.</em>
          </h2>
        </div>
        <div className={styles.account}>
          <p>Hola, {name}.</p>
          <Link href="/micro-id">Mi Micro ID</Link>
          {administrator && <button type="button" onClick={()=>selectTool("team")}>Administración</button>}
          <button type="button" onClick={() => void signOut()}>
            Cerrar sesión
          </button>
        </div>
      </div>
      <div className="preview-shell">
        <div className={`preview-window-heading ${styles.windowHeading}`}>
          <span>Tu mesa de trabajo</span>
          <span>
            {organization?.name ?? "Cuenta Micro ID"} ·{" "}
            {workspace?.name ?? "Sin espacio asignado"}
          </span>
        </div>
        {sections.length>0&&<div
          className={`preview-tabs ${styles.tabs}`}
          role="tablist"
          aria-label="Áreas de Microtalento"
        >
          {modules.map((module) => {
            const enabled =
              module.status === "active" &&
              data?.access.some(
                (entry) =>
                  entry.workspace_id === workspaceId &&
                  entry.module_id === module.id &&
                  entry.allowed,
              );
            return (
              <button
                type="button"
                role="tab"
                onKeyDown={moveTab}
                tabIndex={
                  active.tool !== "team" && active.tool !== "laboratory" && active.tool !== "reliability" && activeModule?.id === module.id
                    ? 0
                    : -1
                }
                key={module.id}
                id={`${id}-${module.id}`}
                aria-selected={
                  active.tool !== "team" && active.tool !== "laboratory" && active.tool !== "reliability" && activeModule?.id === module.id
                }
                aria-controls={`${id}-content`}
                onClick={() =>
                  selectTool("configure")
                }
              >
                {module.id === "microtalento" ? "Talento" : module.name}
                <small>
                  {module.status === "coming_soon"
                    ? "Próximamente"
                    : enabled
                      ? "Activo"
                      : "Sin asignar"}
                </small>
              </button>
            );
          })}
          {administrator && (
            <button
              type="button"
              role="tab"
              onKeyDown={moveTab}
              tabIndex={active.tool === "team" ? 0 : -1}
              id={`${id}-team`}
              aria-controls={`${id}-content`}
              aria-selected={active.tool === "team"}
              onClick={() => selectTool("team")}
            >
              Administración<small>Usuarios y servicios</small>
            </button>
          )}
          {laboratory && <button type="button" role="tab" onKeyDown={moveTab} tabIndex={active.tool==="laboratory"?0:-1} id={`${id}-laboratory`} aria-controls={`${id}-content`} aria-selected={active.tool==="laboratory"} onClick={()=>selectTool("laboratory")}>Laboratorio<small>Reactivos y evidencia</small></button>}
          {data?.permissions.superadmin && <button type="button" role="tab" onKeyDown={moveTab} tabIndex={active.tool==="reliability"?0:-1} id={`${id}-reliability`} aria-controls={`${id}-content`} aria-selected={active.tool==="reliability"} onClick={()=>selectTool("reliability")}>Fiabilidad · Interno<small>Informes y documentación</small></button>}
        </div>}
        {data?.permissions.superadmin && <div className={styles.internalEntry}><span>Fiabilidad y documentación interna reservadas a superadministración.</span></div>}
        <div className={`preview-workspace ${styles.workspace}`}>
          <aside className="preview-tools">
            {sections.length>0&&<label className={styles.mobileTools}>Ir a una herramienta<select disabled={!navigationReady} value={sectionAllowed?active.tool:""} onChange={event=>selectTool(event.target.value)}>{!sectionAllowed&&<option value="" disabled>Selecciona una herramienta</option>}{sections.map(section=><option key={section.id} value={section.id}>{section.label}</option>)}</select></label>}
            <div className="preview-tools-heading">
              <p className="preview-eyebrow">Herramientas</p>
              <h3>{!sectionAllowed?"Tus herramientas":active.tool === "laboratory" ? "Laboratorio" : active.tool === "reliability" ? "Fiabilidad" : active.tool === "team" ? "Administración" : moduleLabel}</h3>
              <p>
                {allowed
                  ? "Baterías, candidatos y resultados de tu espacio."
                  : "Acceso según tus servicios y permisos."}
              </p>
            </div>
            <nav aria-label="Herramientas de tu espacio">
              {agencyAllowed&&<button type="button" aria-pressed={active.tool==='agency'} onClick={()=>selectTool('agency')}>Agencia y reclutamiento</button>}
              {legacyAllowed &&
                tools.map((tool) => (
                  <button
                    type="button"
                    key={tool.id}
                    aria-pressed={active.tool === tool.id}
                    onClick={() => selectTool(tool.id)}
                  >
                    {tool.label}
                  </button>
                ))}
              {administrator && (
                <button
                  type="button"
                  aria-pressed={active.tool === "team"}
                  onClick={() => selectTool("team")}
                >
                  Usuarios y permisos
                </button>
              )}
            {laboratory&&<button type="button" aria-pressed={active.tool==="laboratory"} onClick={()=>selectTool("laboratory")}>Laboratorio</button>}
            {data?.permissions.superadmin&&<button type="button" aria-pressed={active.tool==="reliability"} onClick={()=>selectTool("reliability")}>Fiabilidad · Interno</button>}
            </nav>
            <div className={styles.workspacePicker}>
              <WorkspaceSelector />
            </div>
          </aside>
          <div
            className={`preview-panel ${styles.panel}`}
            id={`${id}-content`}
            role={sections.length ? "tabpanel" : undefined}
            aria-labelledby={!sectionAllowed ? undefined :
              active.tool === "laboratory" ? `${id}-laboratory` : active.tool === "reliability" ? `${id}-reliability` : active.tool === "team"
                ? `${id}-team`
                : activeModule
                  ? `${id}-${activeModule.id}`
                  : undefined
            }
            aria-label={
              !sectionAllowed || (!activeModule && active.tool !== "team")
                ? "Tu espacio de trabajo"
                : undefined
            }
          >
            <div className="preview-panel-path">
              <span>
                {!sectionAllowed?"Tu espacio":active.tool === "laboratory" || active.tool === "reliability" ? "Interno" : active.tool === "team" ? "Administración" : moduleLabel} /{" "}
                {toolLabel}
              </span>
              <span>Espacio de trabajo</span>
            </div>
            {error ? (
              <div role="alert">
                <p>{error}</p>
                <button
                  className="preview-secondary"
                  type="button"
                  onClick={() => void reload()}
                >
                  Reintentar
                </button>
              </div>
            ) : loading && !data ? (
              <p role="status">Consultando tus servicios…</p>
            ) : sections.length===0 ? (
              <div className={styles.empty}><h3>Tu cuenta ya está lista.</h3><p>Todavía no dispones de accesos habilitados en este espacio. Tu administrador puede asignarte las herramientas correspondientes.</p><button className="preview-secondary" onClick={()=>void reload()}>Actualizar mis accesos</button><Link href="/micro-id">Revisar mi cuenta</Link></div>
            ) : !sectionAllowed ? (
              <div className={styles.empty}><h3>Acceso restringido.</h3><p>Tu cuenta no tiene permisos para esta sección.</p><button className="preview-secondary" onClick={()=>selectTool(sections[0].id)}>Volver a mis herramientas</button></div>
            ) : active.tool === 'agency'&&agencyAllowed ? <Agency key={workspaceId}/> : active.tool === "laboratory" && laboratory ? <Laboratory key={data?.permissions.superadmin?"root":workspaceId}/> : active.tool === "reliability" && reliability ? <Reliability /> : active.tool === "team" && administrator ? (
              <Admin embedded initialTab="users" returnHref="/microtalento" />
            ) : !allowed ? (
              <div className={styles.empty}>
                <h3>
                  {activeModule?.status === "coming_soon"
                    ? "En desarrollo."
                    : "Tu cuenta ya está lista."}
                </h3>
                <p>
                  {activeModule?.status === "coming_soon"
                    ? "Esta herramienta todavía no está disponible para su uso profesional."
                    : workspace
                      ? "Esta herramienta no está incluida en los servicios activos del espacio seleccionado. Tu administrador puede revisar el paquete y su vigencia."
                      : "Falta asignarte una institución, un espacio y las herramientas de tu paquete. Cuando estén habilitados, aparecerán aquí tus baterías y resultados."}
                </p>
                <button
                  type="button"
                  className="preview-secondary"
                  onClick={() => void reload()}
                >
                  Actualizar mis accesos
                </button>
                <Link href="/micro-id">Revisar mi cuenta</Link>
              </div>
            ) : activeModule?.id === "microtalento" ? (
              <Suspense fallback={<p>Preparando Microtalento…</p>}>
                <SuperBattery01
                  key={workspaceId}
                  initialMode="recruiter"
                  embedded
                  recruiterView={active.tool as RecruiterView}
                  onRecruiterViewChange={selectTool}
                />
              </Suspense>
            ) : (
              <div className={styles.empty}>
                <h3>{activeModule?.name}</h3>
                <p>{activeModule?.description}</p>
                <Link
                  className="preview-primary"
                  href={activeModule?.route ?? "/microhub"}
                >
                  Abrir herramienta
                </Link>
              </div>
            )}
          </div>
        </div>
        <div className="preview-footer">
          <span>
            Herramientas disponibles según tu paquete, institución y permisos.
          </span>
          <button
            className={styles.refresh}
            type="button"
            onClick={() => void reload()}
          >
            Actualizar accesos
          </button>
        </div>
      </div>
    </section>
  );
}
