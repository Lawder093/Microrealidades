"use client";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { BrainFallback } from "./brain-fallback";
import { chooseBrainQuality, type BrainQuality } from "./brain-quality";
import type { CameraCommand } from "./brain-canvas";
import { AtlasBoundary } from "./atlas/atlas-boundary";
import { AtlasSidebar } from "./atlas/atlas-sidebar";
import { AtlasInfo } from "./atlas/atlas-info";
import { AtlasControls } from "./atlas/atlas-controls";
import { AtlasBody, BODY_TEXT, type BodySystem } from "./atlas/atlas-body";
import { AtlasMicroFallback } from "./atlas/atlas-micro-fallback";
import { STRUCTURE_BY_ID } from "@/lib/brain-atlas/structures";
import { SCENARIOS, SCENARIO_BY_ID } from "@/lib/brain-atlas/scenarios";
import {
  TRANSMITTERS,
  TRANSMITTER_BY_ID,
} from "@/lib/brain-atlas/transmitters";
import { CONDITIONS } from "@/lib/brain-atlas/conditions";
import {
  DEFAULT_VIEW,
  type AtlasMode,
  type AtlasView,
  type AtlasScale,
} from "@/lib/brain-atlas/state";
import { atlasMessages } from "@/lib/brain-atlas/i18n";
import { REFERENCES } from "@/lib/brain-atlas/references";
import { selectedPoint } from "@/lib/brain-atlas/state";
import {
  DEFAULT_LAB,
  advanceLabClock,
  type LabParameters,
} from "@/lib/brain-atlas/laboratory";
import {
  connectionKinds,
  selectConnections,
  type ConnectionKind,
} from "@/lib/brain-atlas/connectivity";
import {
  DEVELOPMENT_PHASES,
  SCENARIO_CONTEXTS,
} from "@/lib/brain-atlas/development";
import { LaboratoryControls } from "./atlas/laboratory-controls";
import { DevelopmentPanel } from "./atlas/development-panel";
import { AtlasSources } from "./atlas/atlas-sources";
import styles from "./atlas/brain-atlas.module.css";
const BrainCanvas = dynamic(
  () => import("./brain-canvas").then((m) => m.BrainCanvas),
  {
    ssr: false,
    loading: () => (
      <p className="atlas-loading" role="status">
        Preparando el motor 3D…
      </p>
    ),
  },
);
const modes: AtlasMode[] = [
  "anatomy",
  "networks",
  "transmission",
  "body",
  "conditions",
];
function supportsWebGL() {
  try {
    const canvas = document.createElement("canvas"),
      gl = canvas.getContext("webgl2");
    if (!gl) return false;
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return true;
  } catch {
    return false;
  }
}
export function BrainExperience() {
  const messages = atlasMessages();
  const [mode, setMode] = useState<AtlasMode>("anatomy"),
    [selected, setSelected] = useState("frontal"),
    [query, setQuery] = useState(""),
    [category, setCategory] = useState("all");
  const [view, setView] = useState<AtlasView>(DEFAULT_VIEW),
    [scale, setScale] = useState<AtlasScale>("brain");
  const [scenarioId, setScenarioId] = useState(SCENARIOS[0].id),
    [transmitterId, setTransmitterId] = useState(TRANSMITTERS[0].id),
    [conditionId, setConditionId] = useState(CONDITIONS[0].id);
  const [routeId, setRouteId] = useState("mesolimbic"),
    [step, setStep] = useState(0),
    [labClock, setLabClock] = useState(0),
    [bodySystem, setBodySystem] = useState<BodySystem>("sympathetic"),
    [comparison, setComparison] = useState(false);
  const [available, setAvailable] = useState<boolean | null>(null),
    [quality, setQuality] = useState<BrainQuality | null>(null),
    [ready, setReady] = useState(false),
    [reducedMotion, setReducedMotion] = useState(false);
  const [playing, setPlaying] = useState(false),
    [autoRotate, setAutoRotate] = useState(false),
    [touchEnabled, setTouchEnabled] = useState(false),
    [connections, setConnections] = useState(false);
  const [parameters, setParameters] = useState<LabParameters>(DEFAULT_LAB),
    [connectionKind, setConnectionKind] =
      useState<ConnectionKind>("structural"),
    [development, setDevelopment] = useState(false),
    [developmentIndex, setDevelopmentIndex] = useState(0);
  const [active, setActive] = useState(true),
    [entered, setEntered] = useState(false),
    [pageVisible, setPageVisible] = useState(true),
    [depth, setDepth] = useState<"essential" | "detail">("essential"),
    [infoOpen, setInfoOpen] = useState(true),
    [catalogOpen, setCatalogOpen] = useState(true);
  const [command, setCommand] = useState<CameraCommand>({
    type: "reset",
    nonce: 0,
  });
  const stage = useRef<HTMLDivElement>(null),
    infoPanel = useRef<HTMLDetailsElement>(null);
  const onReady = useCallback(() => setReady(true), []),
    onFailure = useCallback(() => {
      setAvailable(false);
      setReady(false);
    }, []);
  useEffect(() => {
    const motion = matchMedia("(prefers-reduced-motion: reduce)"),
      small = matchMedia("(max-width: 760px)");
    const update = () => {
      setReducedMotion(motion.matches);
      if (motion.matches) setPlaying(false);
    };
    motion.addEventListener("change", update);
    // Detectar capacidades tras el primer pintado mantiene el HTML inicial
    // consistente con SSR y agrupa la inicialización del navegador.
    const initialize = requestAnimationFrame(() => {
      update();
      const coarse =
        matchMedia("(pointer: coarse)").matches ||
        (navigator.maxTouchPoints > 0 && small.matches);
      setQuality(
        chooseBrainQuality(coarse, navigator.hardwareConcurrency || 4),
      );
      setAvailable(
        new URLSearchParams(location.search).has("atlas2d")
          ? false
          : supportsWebGL(),
      );
      setInfoOpen(!small.matches);
      setCatalogOpen(!small.matches);
    });
    const visibility = () => setPageVisible(!document.hidden);
    document.addEventListener("visibilitychange", visibility);
    const preload = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) setEntered(true);
      },
      { rootMargin: "240px" },
    );
    if (stage.current) preload.observe(stage.current);
    const observer = new IntersectionObserver(
      ([entry]) => {
        setActive(entry.isIntersecting);
        if (!entry.isIntersecting) setTouchEnabled(false);
      },
      { threshold: 0.02 },
    );
    if (stage.current) observer.observe(stage.current);
    return () => {
      cancelAnimationFrame(initialize);
      motion.removeEventListener("change", update);
      document.removeEventListener("visibilitychange", visibility);
      observer.disconnect();
      preload.disconnect();
    };
  }, []);
  const scenario = SCENARIO_BY_ID[scenarioId],
    transmitter = TRANSMITTER_BY_ID[transmitterId],
    condition = CONDITIONS.find((c) => c.id === conditionId)!;
  const route =
    transmitter.routes.find((r) => r.id === routeId) || transmitter.routes[0];
  const synapseStep = Math.min(3, Math.floor(labClock / 2));
  const setSynapseStep = (index: number) => {
    setLabClock(index * 2);
    setPlaying(false);
  };
  const anatomicalScale = scale === "brain" || scale === "region";
  useEffect(() => {
    if (
      !playing ||
      mode !== "transmission" ||
      development ||
      !pageVisible ||
      reducedMotion
    )
      return;
    const timer = setInterval(
      () =>
        setLabClock((time) => advanceLabClock(time, 0.04, parameters.speed)),
      40,
    );
    return () => clearInterval(timer);
  }, [
    playing,
    mode,
    development,
    active,
    pageVisible,
    reducedMotion,
    parameters.speed,
  ]);
  useEffect(() => {
    if (labClock < 7 || !playing) return;
    const frame = requestAnimationFrame(() => setPlaying(false));
    return () => cancelAnimationFrame(frame);
  }, [labClock, playing]);
  const network = useMemo(
    () =>
      development
        ? [...DEVELOPMENT_PHASES[developmentIndex].structures]
        : mode === "networks"
          ? scenario.steps[step].nodes
          : mode === "transmission"
            ? route
              ? [route.from, route.to]
              : transmitter.network
            : mode === "conditions"
              ? condition.network
              : [],
    [
      mode,
      scenario,
      step,
      route,
      transmitter,
      condition,
      development,
      developmentIndex,
    ],
  );
  const documentedEdges = useMemo(() => {
    if (development || !anatomicalScale || (!connections && mode === "anatomy"))
      return [];
    return selectConnections(
      mode === "transmission"
        ? { kind: connectionKind, transmitter: transmitterId, route: route?.id }
        : mode === "anatomy"
          ? { kind: connectionKind, selected }
          : { kind: connectionKind, nodes: network },
    );
  }, [
    development,
    anatomicalScale,
    connections,
    mode,
    connectionKind,
    transmitterId,
    route,
    selected,
    network,
  ]);
  const edges = useMemo<[string, string][]>(
    () => documentedEdges.map((e) => [e.from, e.to]),
    [documentedEdges],
  );
  const selectStructure = useCallback((id: string) => {
    if (!STRUCTURE_BY_ID[id]) return;
    setSelected(id);
    setMode("anatomy");
    setDevelopment(false);
    setScale("brain");
    setInfoOpen(true);
  }, []);
  const updateView = (patch: Partial<AtlasView>) =>
    setView((prev) => ({ ...prev, ...patch }));
  const selectMode = (next: AtlasMode) => {
    setDevelopment(false);
    setConnectionKind(
      next === "transmission"
        ? "neurochemical"
        : next === "networks"
          ? "schematic"
          : "structural",
    );
    if (next === "body") setReady(false);
    setMode(next);
    setScale("brain");
    setStep(0);
    setCatalogOpen(true);
  };
  const changeScale = (next: AtlasScale) => {
    setScale(next);
    setDevelopment(false);
    if (next === "region") {
      setMode("anatomy");
      setView((v) => ({ ...v, isolate: true }));
    } else if (next === "brain") setView((v) => ({ ...v, isolate: false }));
    else {
      setMode("transmission");
      setConnectionKind("neurochemical");
      setCatalogOpen(true);
    }
  };
  const issueCommand = (type: CameraCommand["type"]) => {
    if (type === "reset") setView(DEFAULT_VIEW);
    if (type === "reset") setScale("brain");
    setCommand((prev) => ({ type, nonce: prev.nonce + 1 }));
  };
  const is3d = available === true,
    interactionEnabled = quality?.tier === "desktop" || touchEnabled;
  const title =
    mode === "anatomy"
      ? STRUCTURE_BY_ID[selected].name
      : mode === "networks"
        ? scenario.name
        : mode === "transmission"
          ? transmitter.name
          : mode === "body"
            ? BODY_TEXT[bodySystem].title
            : condition.name;
  const fallback = anatomicalScale ? (
    <BrainFallback
      selected={selected}
      onSelect={selectStructure}
      view={view}
      network={network}
      edges={edges}
    />
  ) : (
    <AtlasMicroFallback
      scale={
        scale === "network"
          ? "network"
          : scale === "synapse"
            ? "synapse"
            : "neuron"
      }
      step={synapseStep}
      clock={labClock}
      parameters={parameters}
      color={transmitter.color}
      transmitterId={transmitterId}
    />
  );
  const catalogLabel = development
    ? "Explorar etapas de la vida"
    : mode === "anatomy"
      ? "Explorar estructuras"
      : mode === "networks"
        ? "Elegir proceso"
        : mode === "transmission"
          ? "Sistemas y mecanismos"
          : mode === "body"
            ? "Sistemas del organismo"
            : "Comparar funciones";
  return (
    <section className={styles.root} aria-labelledby="atlas-title">
      <header className="atlas-header">
        <div>
          <p className="atlas-kicker">
            Microrealidades · Laboratorio interactivo de neurociencias
          </p>
          <h1 id="atlas-title">
            Cerebro<span> 2.0</span>
          </h1>
          <p>
            Toca, separa, conecta y cambia de escala para explorar cómo
            aprendemos sobre el sistema nervioso.
          </p>
        </div>
        <div className="atlas-header-note">
          <span>Prototipo experimental · acceso abierto</span>
          <p>
            Superficies anatómicas y modelos explicativos. No diagnóstico ni
            registro de actividad real.
          </p>
          <Link href="/proyectos">Volver a Proyectos</Link>
        </div>
      </header>
      <nav className="atlas-tabs" aria-label="Áreas del atlas">
        {modes.map((id) => (
          <button
            key={id}
            type="button"
            aria-pressed={!development && mode === id}
            onClick={() => selectMode(id)}
          >
            {messages[id]}
          </button>
        ))}
        <button
          aria-pressed={development}
          onClick={() => {
            setDevelopment(true);
            setMode("anatomy");
            setScale("brain");
            setView((v) => ({ ...v, isolate: false }));
            setCatalogOpen(true);
            setSelected(DEVELOPMENT_PHASES[developmentIndex].structures[0]);
          }}
        >
          Neurodesarrollo
        </button>
      </nav>
      <div className="atlas-layout">
        <details
          className="atlas-catalog"
          open={catalogOpen}
          onToggle={(e) => setCatalogOpen(e.currentTarget.open)}
        >
          <summary>{catalogLabel}</summary>
          <div className="atlas-catalog-body">
            {development ? (
              <DevelopmentPanel
                index={developmentIndex}
                onIndex={(i) => {
                  setDevelopmentIndex(i);
                  setSelected(DEVELOPMENT_PHASES[i].structures[0]);
                }}
              />
            ) : (
              <AtlasSidebar
                mode={mode}
                selected={selected}
                query={query}
                category={category}
                setQuery={setQuery}
                setCategory={setCategory}
                onSelect={selectStructure}
                scenarioId={scenarioId}
                setScenario={(id) => {
                  setScenarioId(id);
                  setStep(0);
                }}
                transmitterId={transmitterId}
                setTransmitter={(id) => {
                  setTransmitterId(id);
                  setSynapseStep(0);
                  setParameters((p) => ({ ...p, receptor: "default" }));
                }}
                routeId={routeId}
                setRoute={setRouteId}
                conditionId={conditionId}
                setCondition={(id) => {
                  setConditionId(id);
                  setComparison(false);
                }}
                comparison={comparison}
                setComparison={setComparison}
                step={step}
                setStep={setStep}
                synapseStep={synapseStep}
                setSynapseStep={setSynapseStep}
                bodySystem={bodySystem}
                setBodySystem={(id) => {
                  setBodySystem(id);
                  setStep(0);
                }}
              />
            )}
          </div>
        </details>
        <div className="atlas-center">
          <div
            ref={stage}
            className="atlas-stage"
            role="group"
            aria-label="Área de exploración cerebral"
            aria-busy={is3d && !ready && anatomicalScale && mode !== "body"}
          >
            <div className="atlas-stage-top">
              <span>
                {mode === "body"
                  ? "Esquema funcional del organismo"
                  : anatomicalScale
                    ? is3d
                      ? "Atlas tridimensional"
                      : "Atlas 2D navegable"
                    : scale === "network"
                      ? "Red neuronal · esquema hipotético"
                      : scale === "neuron"
                        ? "Neurona · representación didáctica"
                        : "Sinapsis · representación didáctica"}
              </span>
              {is3d && mode !== "body" && (
                <button type="button" onClick={() => issueCommand("reset")}>
                  Restablecer
                </button>
              )}
            </div>
            <div
              className={
                mode === "body"
                  ? "atlas-renderer atlas-body-renderer"
                  : "atlas-renderer"
              }
            >
              {mode === "body" ? (
                <AtlasBody
                  system={bodySystem}
                  step={step}
                  onSelect={selectStructure}
                />
              ) : available === null ? (
                <p className="atlas-loading" role="status">
                  Comprobando la vista disponible…
                </p>
              ) : is3d && quality && entered ? (
                <AtlasBoundary fallback={fallback} onFailure={onFailure}>
                  <BrainCanvas
                    quality={quality}
                    active={active && pageVisible}
                    reducedMotion={reducedMotion}
                    playing={playing}
                    autoRotate={autoRotate}
                    interactionEnabled={interactionEnabled}
                    selected={selected}
                    view={view}
                    network={network}
                    edges={edges}
                    comparison={mode === "conditions" && comparison}
                    scale={scale}
                    synapseStep={synapseStep}
                    labClock={labClock}
                    labParameters={parameters}
                    transmitterId={transmitterId}
                    transmitterColor={transmitter.color}
                    command={command}
                    onSelect={selectStructure}
                    onReady={onReady}
                    onFailure={onFailure}
                    onScale={changeScale}
                  />
                </AtlasBoundary>
              ) : (
                fallback
              )}
              {is3d && !ready && anatomicalScale && mode !== "body" && (
                <p className="atlas-loading" role="status">
                  Cargando las superficies anatómicas…
                </p>
              )}
            </div>
            <div className="atlas-stage-bottom">
              <span>
                <i aria-hidden="true" />{" "}
                {development
                  ? "Malla adulta; no reconstrucción del desarrollo"
                  : mode === "conditions"
                    ? "Resaltado conceptual; no lesión reconstruida"
                    : anatomicalScale && mode !== "body"
                      ? "Superficies educativas · conexiones esquemáticas"
                      : "Esquema ilustrativo · no a escala"}
              </span>
              <button
                type="button"
                onClick={() => {
                  setInfoOpen(true);
                  infoPanel.current?.scrollIntoView({
                    block: "nearest",
                    behavior: reducedMotion ? "instant" : "smooth",
                  });
                }}
              >
                Ver ficha
              </button>
            </div>
            {!development && mode === "transmission" && !anatomicalScale && (
              <div
                className="atlas-micro-mini"
                role="group"
                aria-label="Reproducción en el visor"
              >
                <button
                  aria-label="Estimular desde el visor"
                  onClick={() => {
                    setLabClock(1);
                    setPlaying(false);
                  }}
                >
                  Estimular
                </button>
                <button
                  aria-label={
                    playing
                      ? "Pausar desde el visor"
                      : "Reproducir desde el visor"
                  }
                  disabled={reducedMotion}
                  onClick={() => {
                    if (!playing && labClock >= 7) setLabClock(0);
                    setPlaying(!playing);
                  }}
                >
                  {playing ? "Pausar" : "Reproducir"}
                </button>
                <button
                  aria-label="Avanzar un paso desde el visor"
                  onClick={() => {
                    setPlaying(false);
                    setLabClock((t) => Math.min(7, Math.floor(t) + 1));
                  }}
                >
                  Paso siguiente
                </button>
                <span>Paso {Math.floor(labClock) + 1}/8</span>
              </div>
            )}
          </div>
          <div className="atlas-interaction">
            {mode !== "body" && is3d && quality?.tier !== "desktop" && (
              <button
                type="button"
                aria-pressed={touchEnabled}
                onClick={() => setTouchEnabled((v) => !v)}
              >
                {touchEnabled
                  ? "Volver a desplazar la página"
                  : "Activar giro y zoom"}
              </button>
            )}
            <p>
              {mode === "body"
                ? "Selecciona un sistema y recorre sus pasos."
                : is3d
                  ? quality?.tier === "desktop"
                    ? "Arrastra para girar · rueda para ampliar · teclado disponible en el visor"
                    : touchEnabled
                      ? "Un dedo: girar · dos dedos: ampliar"
                      : "Desplázate libremente. Activa los gestos para manipular el modelo."
                  : "Vista 2D: selecciona contornos o utiliza la lista de estructuras."}
            </p>
            {mode !== "body" && (
              <button
                type="button"
                onClick={() => {
                  if (is3d) {
                    setAvailable(false);
                    setTouchEnabled(false);
                  } else {
                    setReady(false);
                    setAvailable(supportsWebGL());
                  }
                }}
              >
                {is3d ? "Usar vista 2D" : "Intentar vista 3D"}
              </button>
            )}
          </div>
          {mode !== "body" && (
            <div
              className="atlas-scale-tabs"
              role="group"
              aria-label="Escalas de exploración"
            >
              {(
                [
                  ["brain", "Encéfalo"],
                  ["region", "Región"],
                  ["network", "Red neuronal"],
                  ["neuron", "Neurona"],
                  ["synapse", "Sinapsis"],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  aria-pressed={scale === id}
                  onClick={() => changeScale(id)}
                >
                  {label}
                </button>
              ))}
            </div>
          )}
          <p className="atlas-scale-context">
            Contexto: {STRUCTURE_BY_ID[selected].name}.{" "}
            {anatomicalScale
              ? "Geometría anatómica con límites documentados."
              : "Cambio a un modelo microscópico propio: no identifica células reales de esta región."}
          </p>
          {anatomicalScale && !selectedPoint(selected) && (
            <p className="atlas-small" role="status">
              Esta estructura no tiene una superficie 3D disponible en el
              recurso. No se ha inventado una malla: consulta su ficha o el
              esquema del organismo.
            </p>
          )}
          {!development && mode !== "body" && anatomicalScale && (
            <section
              className="atlas-connectivity"
              aria-label="Conexiones con fuentes"
            >
              <label htmlFor="atlas-connection-kind">
                Tipo de conectividad
              </label>
              <select
                id="atlas-connection-kind"
                value={connectionKind}
                onChange={(e) =>
                  setConnectionKind(e.target.value as ConnectionKind)
                }
              >
                {Object.entries(connectionKinds).map(([id, label]) => (
                  <option key={id} value={id}>
                    {label}
                  </option>
                ))}
              </select>
              <p className="atlas-small">
                {connectionKind === "functional"
                  ? "No se han cargado matrices ni series temporales funcionales. No se simulan correlaciones medidas."
                  : "Las curvas son trayectorias educativas: no tractografía ni actividad medida. Solo se dibujan relaciones del catálogo documentado."}
              </p>
              <details>
                <summary>
                  Justificación de las conexiones visibles (
                  {documentedEdges.length})
                </summary>
                {!documentedEdges.length && (
                  <p>
                    No hay una conexión documentada que coincida con esta
                    selección y filtro. El resaltado de regiones no implica una
                    arista entre ellas.
                  </p>
                )}
                {documentedEdges.map((e) => (
                  <div key={e.id}>
                    <h3>
                      {STRUCTURE_BY_ID[e.from].name} →{" "}
                      {STRUCTURE_BY_ID[e.to].name}
                    </h3>
                    <p>{e.rationale}</p>
                    <AtlasSources ids={[...e.references, "tractography"]} />
                  </div>
                ))}
              </details>
            </section>
          )}
          {!development && mode === "networks" && (
            <aside className="atlas-context-case">
              <h3>Situación cotidiana · ejemplo ficticio</h3>
              <p>
                {SCENARIO_CONTEXTS[scenario.id] ??
                  "El significado de una experiencia depende de la persona y del contexto."}
              </p>
              <p className="atlas-small">
                No se infiere un patrón neuronal para esta situación. Cambia los
                pasos del escenario para explorar sus conceptos, sin interpretar
                a una persona.
              </p>
              <AtlasSources ids={[...scenario.references, "poverty"]} />
            </aside>
          )}
          {!development && mode === "transmission" && (
            <LaboratoryControls
              transmitter={transmitterId}
              parameters={parameters}
              clock={labClock}
              playing={playing}
              onParameters={(patch) =>
                setParameters((p) => ({ ...p, ...patch }))
              }
              onClock={setLabClock}
              onPlaying={setPlaying}
              motionReduced={reducedMotion}
            />
          )}
          <AtlasControls
            view={view}
            updateView={updateView}
            mode={mode}
            scale={scale}
            setScale={changeScale}
            is3d={is3d}
            playing={playing}
            setPlaying={setPlaying}
            autoRotate={autoRotate}
            setAutoRotate={setAutoRotate}
            connections={connections}
            setConnections={setConnections}
            onCommand={issueCommand}
            selected={selected}
          />
          {reducedMotion && (
            <p className="atlas-small" role="status">
              Movimiento reducido activo: se conservan navegación y pasos
              manuales.
            </p>
          )}
        </div>
        <details
          ref={infoPanel}
          className="atlas-info"
          open={infoOpen}
          onToggle={(e) => setInfoOpen(e.currentTarget.open)}
        >
          <summary>Ficha · {title}</summary>
          <div className="atlas-info-body">
            <div
              className="atlas-toggle"
              role="group"
              aria-label="Profundidad de información"
            >
              <button
                type="button"
                aria-pressed={depth === "essential"}
                onClick={() => setDepth("essential")}
              >
                Esencial
              </button>
              <button
                type="button"
                aria-pressed={depth === "detail"}
                onClick={() => setDepth("detail")}
              >
                Profundizar
              </button>
            </div>
            <AtlasInfo
              mode={mode}
              selected={selected}
              scenario={scenario}
              transmitter={transmitter}
              condition={condition}
              comparison={comparison}
              bodySystem={bodySystem}
              depth={depth}
              onSelect={selectStructure}
            />
          </div>
        </details>
      </div>
      <footer className="atlas-method">
        <div>
          <p className="atlas-kicker">Cómo leer este atlas</p>
          <h2>Observar no es medir.</h2>
          <p>
            El color distingue estructuras; las líneas relacionan conceptos. Las
            animaciones no son señales de resonancia, electroencefalografía ni
            tractografía. Una emoción o una función no pertenece a una sola
            región.
          </p>
        </div>
        <div>
          <h3>Procedencia y precisión</h3>
          <p>
            Modelo derivado de Z-Anatomy / BodyParts3D y del recurso Brain
            Project. Algunos núcleos y tractos son aproximaciones registradas de
            atlas de imagen. Las subdivisiones prefrontales usan referencias de
            superficie, no parcelaciones funcionales exactas.
          </p>
          <p>
            © Z-Anatomy contributors y BodyParts3D / DBCLS. Mallas y metadatos
            derivados:{" "}
            <a
              href="https://creativecommons.org/licenses/by-sa/4.0/"
              target="_blank"
              rel="noreferrer"
            >
              CC BY-SA 4.0
            </a>
            . Adaptación: selección nominal, simplificación y compresión.{" "}
            <a
              href="https://github.com/itayinbarr/brainproject#attribution--licence"
              target="_blank"
              rel="noreferrer"
            >
              Consultar recurso original
            </a>
            .
          </p>
        </div>
      </footer>
      <details className="atlas-bibliography">
        <summary>
          Registro completo de fuentes ({REFERENCES.length}) y estado de
          revisión
        </summary>
        <p>
          Fuentes heredadas revisadas el 8 de diciembre y ampliación registrada
          el 26 de diciembre de 2026. No equivale a revisión científica externa
          ni validación clínica del software. La geometría registrada y los
          modelos de redes tienen límites explícitos en cada ficha.
        </p>
        <ol>
          {REFERENCES.map((r) => (
            <li key={r.id}>
              <a href={r.url} target="_blank" rel="noreferrer">
                {r.title}
              </a>
              <p>{r.citation}</p>
            </li>
          ))}
        </ol>
      </details>
    </section>
  );
}
