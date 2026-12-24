"use client";
import { ResearchField } from "./field";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { useMicrohubAuth } from "@/components/microhub-auth-provider";
import { emptyInstrument } from "@/lib/research/schema";
import type {
  ResearchSnapshot,
  ResearchMetrics,
  ResearchRequest,
  ResearchCommand,
} from "@/lib/research/client-types";
import { ResearchBuilder } from "./builder";
import { ResearchBank } from "./bank";
import { ResearchOverview } from "./overview";
import { ResearchCampaigns } from "./campaigns";
import { ResearchAnalysisPanel } from "./analysis";
import {
  ResearchVersions,
  ResearchEvidence,
  ResearchExpertReview,
} from "./evidence";
import styles from "./research.module.css";
const sections = [
  ["overview", "Investigación"],
  ["builder", "Constructor"],
  ["bank", "Banco de reactivos"],
  ["versions", "Versiones"],
  ["campaigns", "Campañas e invitaciones"],
  ["analysis", "Análisis y exportación"],
  ["evidence", "Evidencia"],
  ["review", "Revisión especializada"],
  ["access", "Accesos y privacidad"],
] as const;
export function ResearchWorkbench() {
  const { session, loading, authFetch } = useMicrohubAuth(),
    [snapshot, setSnapshot] = useState<ResearchSnapshot | null>(null),
    [metrics, setMetrics] = useState<ResearchMetrics | null>(null),
    [selected, setSelected] = useState(""),
    [tab, setTab] = useState("overview"),
    [error, setError] = useState(""),
    [pending, setPending] = useState(false),
    [dirty, setDirty] = useState(false),
    [sources, setSources] = useState<
      Array<{ id: string; name: string; title?: string }>
    >([]);
  const generation = useRef(0),
    selectedRef = useRef(""),
    metricsFilter = useRef(""),
    metricsTurn = useRef(0),
    userId = session?.user.id;
  const request: ResearchRequest = useCallback(
    async <T,>(path: string, init?: RequestInit) => {
      const response = await authFetch("/api/investigacion/admin" + path, init);
      const data = await response.json();
      if (!response.ok)
        throw Error(data.error ?? "No se pudo consultar el laboratorio.");
      return data as T;
    },
    [authFetch],
  );
  const reload = useCallback(
    async (id = selectedRef.current) => {
      const turn = ++generation.current;
      const data = await request<ResearchSnapshot>(
        "?view=snapshot" + (id ? "&instrumentId=" + id : ""),
      );
      if (turn !== generation.current) return;
      if (id === "") setMetrics(null);
      setSnapshot(data);
      const next = data.instrument?.id ?? "";
      setSelected(next);
      selectedRef.current = next;
      return data;
    },
    [request],
  );
  const filter = useCallback(
    async (query: string) => {
      const turn = ++metricsTurn.current;
      metricsFilter.current = query;
      setPending(true);
      try {
        const data = await request<ResearchMetrics>(
          "?view=metrics" + (query ? "&" + query : ""),
        );
        if (turn === metricsTurn.current && data.userId === userId)
          setMetrics(data);
      } catch (error) {
        if (turn === metricsTurn.current)
          setError(
            error instanceof Error
              ? error.message
              : "No se pudieron consultar los indicadores.",
          );
      } finally {
        if (turn === metricsTurn.current) setPending(false);
      }
    },
    [request, userId],
  );
  const metricsAllowed = Boolean(
    userId && snapshot?.userId === userId && snapshot?.role !== "reviewer",
  );
  useEffect(() => {
    if (!metricsAllowed || tab !== "overview") return;
    const refresh = () => {
      if (document.visibilityState === "visible")
        void filter(metricsFilter.current);
    };
    const initial = window.setTimeout(refresh, 0);
    const timer = window.setInterval(refresh, 30000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.clearTimeout(initial);
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [metricsAllowed, tab, filter]);
  useEffect(() => {
    if (!userId) return;
    let active = true;
    void reload("").catch((error) => {
      if (active) setError(error.message);
    });
    return () => {
      active = false;
    };
  }, [userId, reload, filter]);
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (dirty) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  useEffect(() => {
    const guard = (event: MouseEvent) => {
      const anchor =
        event.target instanceof Element
          ? event.target.closest("a[href]")
          : null;
      if (
        !dirty ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey ||
        !(anchor instanceof HTMLAnchorElement) ||
        anchor.closest("section")?.className.includes(styles.root) ||
        anchor.target === "_blank"
      )
        return;
      if (
        !window.confirm(
          "Hay cambios del laboratorio sin guardar. ¿Descartarlos y salir?",
        )
      ) {
        event.preventDefault();
        event.stopPropagation();
      }
    };
    document.addEventListener("click", guard, true);
    return () => document.removeEventListener("click", guard, true);
  }, [dirty]);
  const command: ResearchCommand = useCallback(
    async (data) => {
      const saved = await request<Record<string, unknown>>("", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      await reload();
      return saved;
    },
    [request, reload],
  );
  function leave() {
    if (
      dirty &&
      !window.confirm("Hay cambios sin guardar. ¿Quieres descartarlos?")
    )
      return false;
    setDirty(false);
    return true;
  }
  async function perform(action: () => Promise<void>) {
    setPending(true);
    setError("");
    try {
      await action();
    } catch (error) {
      setError(
        error instanceof Error ? error.message : "No se completó la operación.",
      );
    } finally {
      setPending(false);
    }
  }
  if (loading)
    return (
      <section className={styles.root} role="status">
        Comprobando Micro ID…
      </section>
    );
  if (!session)
    return (
      <section className={styles.root}>
        <h1>Laboratorio Psicométrico</h1>
        <p>
          Este espacio de investigación requiere un Micro ID expresamente
          autorizado.
        </p>
        <Link
          className={styles.button}
          href="/ingresar?next=%2Fmicrohub%2Flaboratorio"
        >
          Ingresar con Micro ID
        </Link>
      </section>
    );
  if (!snapshot || snapshot.userId !== session.user.id)
    return (
      <section className={styles.root}>
        <h1>Laboratorio Psicométrico</h1>
        <p role={error ? "alert" : "status"}>
          {error || "Verificando el acceso al laboratorio…"}
        </p>
        <button
          className={styles.secondary}
          onClick={() =>
            void perform(async () => {
              await reload();
            })
          }
        >
          Reintentar acceso
        </button>
        <p>
          <Link href="/microhub">Volver a MicroHub</Link>
        </p>
      </section>
    );
  const writer = snapshot.role !== "reviewer",
    instrument = snapshot.instrument,
    canWrite = instrument?.canWrite;
  const visible = sections.filter(([id]) =>
    writer ? true : ["overview", "versions", "evidence", "review"].includes(id),
  );
  return (
    <section className={styles.root}>
      <header className={styles.header}>
        <div>
          <p className={styles.label}>
            Microrealidades · Psicología · Tecnología · Comunalidad
          </p>
          <h1>
            Laboratorio
            <br />
            Psicométrico.
          </h1>
          <p>
            Construye instrumentos, documenta decisiones y estudia evidencia
            para interpretaciones y usos concretos.
          </p>
        </div>
        <Link
          className={styles.secondary}
          href="/microhub"
          onClick={(e) => {
            if (!leave()) e.preventDefault();
          }}
        >
          Volver a MicroHub
        </Link>
      </header>
      <p className={styles.notice}>
        {snapshot.syntheticOnly
          ? "Entorno experimental: se permiten únicamente datos sintéticos."
          : "Entorno de investigación: cada campaña requiere las autorizaciones éticas y de privacidad correspondientes."}{" "}
        Ninguna puntuación experimental constituye por sí sola un diagnóstico ni
        una decisión laboral.
      </p>
      {error && (
        <p role="alert" className={`${styles.notice} ${styles.error}`}>
          {error}
        </p>
      )}
      <ResearchField className={styles.field}>
        Instrumento de investigación
        <select
          value={selected}
          onChange={(e) => {
            if (!leave()) return;
            const id = e.target.value;
            setSelected(id);
            selectedRef.current = id;
            void perform(async () => {
              await reload(id);
            });
          }}
        >
          <option value="" disabled>
            Selecciona un instrumento
          </option>
          {snapshot.instruments.map((i) => (
            <option value={i.id} key={i.id}>
              {i.title}
            </option>
          ))}
        </select>
      </ResearchField>
      {writer && (
        <details className={styles.panel}>
          <summary>Crear, duplicar o incorporar un instrumento</summary>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!leave()) return;
              const data = new FormData(e.currentTarget);
              void perform(async () => {
                const saved = await command({
                  action: "instrument.create",
                  definition: {
                    ...emptyInstrument(),
                    name: String(data.get("name")),
                  },
                });
                await reload(String(saved.id));
                setTab("builder");
              });
            }}
          >
            <ResearchField className={styles.field}>
              Nombre del nuevo instrumento
              <input name="name" minLength={3} maxLength={200} required />
            </ResearchField>
            <button className={styles.button} disabled={pending}>
              Crear borrador
            </button>
          </form>
          {instrument && canWrite && (
            <button
              type="button"
              className={styles.secondary}
              disabled={pending}
              onClick={() => {
                if (!leave()) return;
                void perform(async () => {
                  const saved = await command({
                    action: "instrument.create",
                    definition: {
                      ...instrument.draft,
                      name: instrument.title + " · copia de investigación",
                    },
                  });
                  await reload(String(saved.id));
                  setTab("builder");
                });
              }}
            >
              Duplicar como instrumento independiente
            </button>
          )}
          <hr className={styles.divider} />
          <p>
            El adaptador copia una definición de MicroTalento a investigación.
            Conserva su procedencia y deja intactos sus registros, algoritmos
            operativos y reportes.
          </p>
          <button
            type="button"
            className={styles.secondary}
            onClick={() =>
              void perform(async () => {
                const result = await request<{ sources: typeof sources }>(
                  "?view=sources",
                );
                setSources(result.sources);
              })
            }
          >
            Consultar fuentes de MicroTalento
          </button>
          {sources.length > 0 && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!leave()) return;
                const data = new FormData(e.currentTarget);
                void perform(async () => {
                  const saved = await command({
                    action: "instrument.import",
                    sourceId: data.get("source"),
                  });
                  await reload(String(saved.id));
                  setTab("builder");
                });
              }}
            >
              <ResearchField className={styles.field}>
                Definición de origen
                <select name="source">
                  {sources.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name ?? s.title ?? s.id}
                    </option>
                  ))}
                </select>
              </ResearchField>
              <button className={styles.secondary} disabled={pending}>
                Copiar definición para investigación
              </button>
            </form>
          )}
        </details>
      )}
      <nav className={styles.nav} aria-label="Áreas del laboratorio">
        {visible.map(([id, label]) => (
          <button
            type="button"
            key={id}
            aria-pressed={tab === id}
            onClick={() => {
              if (leave()) setTab(id);
            }}
          >
            {label}
          </button>
        ))}
      </nav>
      {tab === "overview" &&
        (writer ? (
          <ResearchOverview
            snapshot={snapshot}
            metrics={metrics?.userId === userId ? metrics : null}
            onFilter={filter}
            pending={pending}
          />
        ) : (
          <p>
            Tu acceso permite revisar las versiones asignadas y documentar
            observaciones; no incluye respuestas ni estadísticas de
            participantes.
          </p>
        ))}
      {tab === "builder" && canWrite && (
        <ResearchBuilder
          key={instrument.id + ":" + instrument.lockVersion}
          snapshot={snapshot}
          command={command}
          onDirty={setDirty}
        />
      )}
      {tab === "bank" && writer && (
        <ResearchBank
          snapshot={snapshot}
          request={request}
          command={command}
          onDirty={setDirty}
        />
      )}
      {tab === "versions" && instrument && (
        <ResearchVersions snapshot={snapshot} command={command} />
      )}
      {tab === "campaigns" && writer && (
        <ResearchCampaigns
          snapshot={snapshot}
          command={command}
          request={request}
        />
      )}
      {tab === "analysis" && writer && (
        <ResearchAnalysisPanel
          snapshot={snapshot}
          command={command}
          request={request}
        />
      )}
      {tab === "evidence" && instrument && (
        <ResearchEvidence snapshot={snapshot} command={command} />
      )}
      {tab === "review" && instrument && (
        <ResearchExpertReview
          key={instrument.id}
          snapshot={snapshot}
          command={command}
          onDirty={setDirty}
        />
      )}
      {tab === "access" && writer && (
        <section className={styles.panel}>
          <h2>Colaboradores y privacidad</h2>
          {instrument?.canWrite && (
            <>
              <h3>Colaboración en este instrumento</h3>
              <p>
                La persona debe contar con permiso general de investigador
                otorgado por el administrador. Esta asignación concede edición
                solo en el instrumento seleccionado.
              </p>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const data = new FormData(e.currentTarget);
                  void perform(async () => {
                    await command({
                      action: "collaborator.set",
                      instrumentId: instrument.id,
                      userId: data.get("collaborator"),
                      active: data.get("collaboratorActive") === "on",
                    });
                  });
                }}
              >
                <ResearchField className={styles.field}>
                  Micro ID del investigador colaborador
                  <input
                    name="collaborator"
                    required
                    pattern="[a-fA-F0-9-]{36}"
                  />
                </ResearchField>
                <label className={styles.check}>
                  <input
                    type="checkbox"
                    name="collaboratorActive"
                    defaultChecked
                  />
                  Colaboración activa
                </label>
                <button className={styles.secondary} disabled={pending}>
                  Guardar colaboración de este instrumento
                </button>
              </form>
              <ul>
                {snapshot.collaborators.map((c) => (
                  <li key={c.userId}>
                    {c.userId} · {c.role} · {c.active ? "Activo" : "Retirado"}
                  </li>
                ))}
              </ul>
            </>
          )}
          {snapshot.role === "root" ? (
            <>
              <p>
                La autorización de investigación es independiente de las
                licencias profesionales, la administración tecnológica y la
                publicación editorial. Un revisor recibe acceso a versiones
                concretas mediante una invitación.
              </p>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const data = new FormData(e.currentTarget);
                  void perform(async () => {
                    await command({
                      action: "access.grant",
                      userId: data.get("user"),
                      role: data.get("role"),
                      active: data.get("active") === "on",
                    });
                  });
                }}
              >
                <div className={styles.grid}>
                  <ResearchField className={styles.field}>
                    Micro ID
                    <select name="user">
                      {snapshot.accounts.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.name || a.email} ·{" "}
                          {a.active ? a.researchRole : "sin acceso"}
                        </option>
                      ))}
                    </select>
                  </ResearchField>
                  <ResearchField className={styles.field}>
                    Rol de investigación
                    <select name="role">
                      <option value="investigator">Investigador</option>
                      <option value="reviewer">Revisor especializado</option>
                    </select>
                  </ResearchField>
                </div>
                <label className={styles.check}>
                  <input type="checkbox" name="active" defaultChecked />
                  Acceso activo
                </label>
                <button
                  className={styles.button}
                  disabled={pending || !snapshot.accounts.length}
                >
                  Guardar autorización de investigación
                </button>
              </form>
              <h3>Solicitudes de retiro y conservación</h3>
              <p>
                El retiro excluye los protocolos de nuevos análisis. Esta cola
                registra revisión humana; resolver una solicitud no declara una
                eliminación física ni sustituye el procedimiento jurídico de
                conservación.
              </p>
              {snapshot.privacyRequests.map((p) => (
                <article key={p.id} className={styles.listItem}>
                  <p>
                    {p.run_id} · {p.status} · {p.requested_at}
                  </p>
                  {p.resolution ? (
                    <p>{p.resolution}</p>
                  ) : (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        const data = new FormData(e.currentTarget);
                        void perform(async () => {
                          await command({
                            action: "privacy.resolve",
                            id: p.id,
                            resolution: data.get("resolution"),
                          });
                        });
                      }}
                    >
                      <ResearchField className={styles.field}>
                        Decisión y procedimiento pendiente
                        <textarea
                          name="resolution"
                          minLength={30}
                          maxLength={5000}
                          required
                        />
                      </ResearchField>
                      <button className={styles.secondary} disabled={pending}>
                        Registrar revisión
                      </button>
                    </form>
                  )}
                </article>
              ))}
            </>
          ) : (
            <p>
              Solo el administrador principal puede conceder accesos generales y
              revisar solicitudes de privacidad.
            </p>
          )}
          <p>
            La retención se configura por campaña. No se ejecutan borrados
            automáticos de respuestas.
          </p>
        </section>
      )}
      {!instrument &&
        ["builder", "versions", "evidence", "review"].includes(tab) && (
          <p>Crea o selecciona un instrumento para trabajar en esta sección.</p>
        )}
    </section>
  );
}
