"use client";
import styles from "./ats.module.css";
import { str } from "./helpers";
import { useAtsWorkspace } from "./use-workspace";
import { AgencyTeamPanel } from "./panel-team";
import { AgencyRecordsPanel } from "./panel-records";
import { AgencyApplicationsPanel } from "./panel-applications";
import { AgencyTemplatesPanel } from "./panel-templates";
import { AgencyVacanciesPanel } from "./panel-vacancies";
import { AgencyClientsPanel } from "./panel-clients";
import { AgencyOverviewPanel } from "./panel-overview";
const views = [
  ["overview", "Resumen"],
  ["clients", "Clientes"],
  ["vacancies", "Vacantes y perfiles"],
  ["templates", "Plantillas"],
  ["applications", "Candidaturas"],
  ["records", "Operación"],
  ["team", "Equipo"],
] as const;
export function AtsWorkspace() {
  const model = useAtsWorkspace();
  const {
    workspaceId,
    allowedViews,
    session,
    snapshot,
    view,
    setView,
    clientId,
    setClient,
    vacancyId,
    setVacancy,
    setApplication,
    error,
    notice,
    loading,
    setSelected,
    setProfileEditor,
    load,
    clients,
    vacancies,
  } = model;
  if (loading && !snapshot) return <p role="status">Consultando tu agencia…</p>;
  return (
    <section className={styles.root} aria-label="Agencia MicroTalento">
      <header>
        <p className={styles.kicker}>Agencia · Operación profesional</p>
        <h3>
          Procesos claros.
          <br />
          <em>Decisiones humanas.</em>
        </h3>
        <p>
          Clientes, perfiles y candidaturas de tu espacio. Las evaluaciones son
          opcionales.
        </p>
      </header>
      <nav className={styles.tabs} aria-label="Áreas de la agencia">
        {views
          .filter(([id]) => allowedViews.includes(id))
          .map(([id, label]) => (
            <button
              key={id}
              aria-pressed={view === id}
              onClick={() => {
                setView(id);
                setApplication("");
              }}
            >
              {label}
            </button>
          ))}
      </nav>
      <div className={styles.filters}>
        <label>
          Cliente
          <select
            value={clientId}
            onChange={(e) => {
              setClient(e.target.value);
              setSelected([]);
              setVacancy("");
              setApplication("");
              setProfileEditor("");
            }}
          >
            <option value="">Todos mis clientes</option>
            {clients.map((c) => (
              <option key={c.id} value={c.id}>
                {str(c.name)}
              </option>
            ))}
          </select>
        </label>
        <label>
          Vacante
          <select
            value={vacancyId}
            onChange={(e) => {
              setVacancy(e.target.value);
              setSelected([]);
              setApplication("");
              setProfileEditor("");
            }}
          >
            <option value="">Todas mis vacantes</option>
            {vacancies.map((v) => (
              <option key={v.id} value={v.id}>
                {str(v.code)} · {str(v.title)}
              </option>
            ))}
          </select>
        </label>
        <button onClick={() => void load()}>Actualizar</button>
      </div>
      {error && (
        <div role="alert">
          <p>{error}</p>
          <button onClick={() => void load()}>Reintentar consulta</button>
        </div>
      )}
      {notice && <p role="status">{notice}</p>}
      {loading && snapshot && <p role="status">Actualizando…</p>}
      {view === "overview" && <AgencyOverviewPanel model={model} />}
      {view === "clients" && <AgencyClientsPanel model={model} />}
      {view === "vacancies" && <AgencyVacanciesPanel model={model} />}
      {view === "templates" && <AgencyTemplatesPanel model={model} />}
      {view === "applications" && <AgencyApplicationsPanel model={model} />}
      {view === "records" && <AgencyRecordsPanel model={model} />}
      {view === "team" && <AgencyTeamPanel model={model} />}
      {!snapshot?.clients.length && view !== "clients" && (
        <p>
          No hay clientes operativos asignados a tu cuenta. Puedes crear uno si
          tu módulo está habilitado o solicitar una colaboración autorizada.
        </p>
      )}
      <p className={styles.footnote}>
        Micro ID activo: {session?.user.id} · Espacio: {workspaceId}. Las
        evaluaciones experimentales no sustituyen la revisión profesional.
      </p>
    </section>
  );
}
