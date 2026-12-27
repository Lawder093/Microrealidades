"use client";
import {
  labSnapshot,
  transmitterTeaching,
  SYNAPSE_PHASES,
  type LabParameters,
} from "@/lib/brain-atlas/laboratory";
import { AtlasSources } from "./atlas-sources";
export function LaboratoryControls({
  transmitter,
  parameters,
  clock,
  playing,
  onParameters,
  onClock,
  onPlaying,
  motionReduced = false,
}: {
  transmitter: string;
  parameters: LabParameters;
  clock: number;
  playing: boolean;
  onParameters: (p: Partial<LabParameters>) => void;
  onClock: (n: number) => void;
  onPlaying: (v: boolean) => void;
  motionReduced?: boolean;
}) {
  const info = transmitterTeaching[transmitter],
    snapshot = labSnapshot(clock, parameters),
    receptor =
      info.receptors.find((r) => r.id === parameters.receptor) ??
      info.receptors[0];
  return (
    <section className="atlas-laboratory" aria-label="Laboratorio neuroquímico">
      <h2>Manipular un modelo</h2>
      <p className="atlas-small">
        {info.family}. Controles ilustrativos, unidades arbitrarias y tiempo
        virtual. Este modelo original no está validado cuantitativamente y no
        representa emociones ni concentraciones reales.
      </p>
      <div className="atlas-lab-vessels" aria-label="Indicadores ilustrativos">
        <Vessel
          title="Liberación relativa"
          value={parameters.kind === "electrical" ? 0 : parameters.release}
          color="#DD316D"
        />
        <Vessel
          title="Receptores disponibles"
          value={parameters.kind === "electrical" ? 0 : parameters.receptors}
          color="#25749C"
        />
        <Vessel
          title="Retirada relativa"
          value={parameters.kind === "electrical" ? 0 : parameters.clearance}
          color="#F4B827"
        />
      </div>
      <details className="atlas-lab-parameters">
        <summary>Ajustar parámetros y receptores</summary>
        <div className="atlas-lab-inputs">
          <label>
            Tipo de sinapsis
            <select
              aria-label="Tipo de sinapsis"
              value={parameters.kind}
              onChange={(e) => {
                onParameters({ kind: e.target.value as LabParameters["kind"] });
                onClock(0);
                onPlaying(false);
              }}
            >
              <option value="chemical">
                Química · mensajeros y receptores
              </option>
              <option value="electrical">
                Eléctrica · uniones comunicantes
              </option>
            </select>
          </label>
          <fieldset disabled={parameters.kind === "electrical"}>
            <legend>Parámetros del esquema químico</legend>
            <label>
              Liberación relativa · {parameters.release}
              <input
                aria-label="Liberación relativa"
                type="range"
                min={0}
                max={100}
                step={5}
                value={parameters.release}
                onChange={(e) =>
                  onParameters({ release: Number(e.target.value) })
                }
              />
            </label>
            <label>
              Disponibilidad relativa de receptores · {parameters.receptors}
              <input
                aria-label="Disponibilidad relativa de receptores"
                type="range"
                min={0}
                max={100}
                step={5}
                value={parameters.receptors}
                onChange={(e) =>
                  onParameters({ receptors: Number(e.target.value) })
                }
              />
            </label>
            <label>
              {info.withdrawal} · {parameters.clearance}
              <input
                aria-label="Retirada relativa"
                type="range"
                min={0}
                max={100}
                step={5}
                value={parameters.clearance}
                onChange={(e) =>
                  onParameters({ clearance: Number(e.target.value) })
                }
              />
            </label>
            <label>
              Familia de receptores
              <select
                aria-label="Familia de receptores"
                value={receptor.id}
                onChange={(e) => onParameters({ receptor: e.target.value })}
              >
                {info.receptors.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </select>
            </label>
          </fieldset>
        </div>
        <p>
          {parameters.kind === "electrical"
            ? "Paso de corriente por uniones comunicantes; no se liberan neurotransmisores en este esquema. La bidireccionalidad depende del tipo de unión, no es universal."
            : receptor.effect}
        </p>
      </details>
      <div
        className="atlas-lab-playback"
        role="group"
        aria-label="Controles del microscopio"
      >
        <button
          onClick={() => {
            onClock(1);
            onPlaying(false);
          }}
        >
          Estimular
        </button>
        <button
          disabled={motionReduced}
          aria-pressed={playing}
          onClick={() => {
            if (!playing && clock >= 7) onClock(0);
            onPlaying(!playing);
          }}
        >
          {playing ? "Pausar simulación" : "Reproducir simulación"}
        </button>
        <button
          onClick={() => {
            onPlaying(false);
            onClock(Math.min(7, Math.floor(clock) + 1));
          }}
        >
          Avanzar un paso
        </button>
        <button
          onClick={() => {
            onPlaying(false);
            onClock(0);
          }}
        >
          Reiniciar simulación
        </button>
        <label>
          Velocidad ilustrativa
          <select
            aria-label="Velocidad ilustrativa"
            value={parameters.speed}
            onChange={(e) => onParameters({ speed: Number(e.target.value) })}
          >
            <option value={0.25}>0.25 ×</option>
            <option value={0.5}>0.5 ×</option>
            <option value={1}>1 ×</option>
            <option value={2}>2 ×</option>
          </select>
        </label>
      </div>
      <p className="atlas-phase" aria-live="polite">
        <strong>
          Paso {snapshot.phase + 1}/8 · {snapshot.title}
        </strong>
      </p>
      {parameters.kind === "chemical" && (
        <p className="atlas-small">
          Marcadores ilustrativos: {snapshot.free} libres, {snapshot.bound}{" "}
          asociados y {snapshot.removed} retirados. No son concentraciones ni
          una señal medida.
        </p>
      )}
      {motionReduced && (
        <p className="atlas-small">
          Movimiento reducido: utiliza Estimular y Avanzar un paso. La
          reproducción automática está desactivada.
        </p>
      )}
      <details>
        <summary>Explorar las ocho fases</summary>
        <div
          className="atlas-phase-buttons"
          role="group"
          aria-label="Fases del esquema"
        >
          {SYNAPSE_PHASES.map((title, i) => (
            <button
              key={title}
              aria-pressed={snapshot.phase === i}
              onClick={() => {
                onPlaying(false);
                onClock(i);
              }}
            >
              {i + 1}. {title}
            </button>
          ))}
        </div>
      </details>
      <details>
        <summary>Leer el mecanismo y sus límites</summary>
        <p>{info.origin}</p>
        <p>
          Los recipientes muestran parámetros elegidos, no sustancias medidas.
          Los marcadores visibles se conservan entre liberación, unión y
          retirada dentro de este esquema; no predicen señalización real.
        </p>
        <p>
          Las sinapsis peptidérgicas también pueden liberar fuera de una
          terminal convencional. No se modelan volúmenes, afinidades, tiempos,
          co-transmisión, gradientes iónicos ni todos los subtipos de
          receptores.
        </p>
      </details>
      <AtlasSources
        ids={[
          parameters.kind === "electrical" ? "electrical" : "chemical",
          transmitter === "oxytocin"
            ? "oxytocin"
            : transmitter === "endorphins"
              ? "peptides"
              : transmitter === "gaba"
                ? "gaba"
                : transmitter === "acetylcholine"
                  ? "acetylcholine"
                  : "transmitters",
        ]}
      />
    </section>
  );
}
function Vessel({
  title,
  value,
  color,
}: {
  title: string;
  value: number;
  color: string;
}) {
  return (
    <figure>
      <svg
        viewBox="0 0 100 125"
        role="img"
        aria-label={title + ": " + value + " unidades ilustrativas"}
      >
        <path
          d="M35 8h30M40 8v40L16 100q-6 15 10 15h48q16 0 10-15L60 48V8"
          fill="none"
          stroke="#F1EFE8"
          strokeWidth={2}
        />
        <path
          d={`M25 ${108 - value * 0.5}H75L82 102Q87 111 74 111H26Q13 111 18 102Z`}
          fill={color}
          fillOpacity={value > 0 ? 0.85 : 0}
        />
        <rect x={29} y={73} width={42} height={24} rx={4} fill="#101114" />
        <text x={50} y={90} textAnchor="middle" fill="#F1EFE8" fontSize={17}>
          {value}
        </text>
      </svg>
      <figcaption>{title}</figcaption>
    </figure>
  );
}
