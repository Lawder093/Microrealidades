import {
  DEVELOPMENT_PHASES,
  DEVELOPMENT_LIMIT,
  DEVELOPMENT_REFERENCES,
} from "@/lib/brain-atlas/development";
import { AtlasSources } from "./atlas-sources";
export function DevelopmentPanel({
  index,
  onIndex,
}: {
  index: number;
  onIndex: (i: number) => void;
}) {
  const phase = DEVELOPMENT_PHASES[index];
  return (
    <section className="atlas-development">
      <h2>Neurodesarrollo</h2>
      <p>Explora cambios promedio, plasticidad y diversidad de trayectorias.</p>
      <label>
        Línea temporal educativa
        <input
          type="range"
          min={0}
          max={4}
          step={1}
          value={index}
          onChange={(e) => onIndex(Number(e.target.value))}
        />
      </label>
      <div
        className="atlas-development-phases"
        role="group"
        aria-label="Etapas de la vida"
      >
        {DEVELOPMENT_PHASES.map((p, i) => (
          <button
            key={p.id}
            aria-pressed={i === index}
            onClick={() => onIndex(i)}
          >
            {p.name}
          </button>
        ))}
      </div>
      <h3>{phase.topic}</h3>
      <p>{phase.text}</p>
      <p className="atlas-question">{phase.question}</p>
      <p className="atlas-small">{DEVELOPMENT_LIMIT}</p>
      <AtlasSources ids={DEVELOPMENT_REFERENCES} />
    </section>
  );
}
