"use client";
import type { CSSProperties } from "react";
import {
  AtlasBodyIllustration,
  BODY_LANDMARKS,
} from "./atlas-body-illustration";
export type BodySystem =
  | "sympathetic"
  | "parasympathetic"
  | "vagus"
  | "hpa"
  | "recovery";
export const BODY_SYSTEMS = [
  { id: "sympathetic", name: "Simpático" },
  { id: "parasympathetic", name: "Parasimpático" },
  { id: "vagus", name: "Nervio vago" },
  { id: "hpa", name: "Eje HHA" },
  { id: "recovery", name: "Recuperación" },
] as const;
export const BODY_TEXT: Record<
  BodySystem,
  { title: string; text: string; steps: string[]; limit: string }
> = {
  sympathetic: {
    title: "Movilizar recursos",
    text: "Salida toracolumbar con relevos ganglionares. Puede aumentar actividad cardiovascular y redistribuir recursos según la demanda.",
    steps: [
      "Hipotálamo y tronco integran señales",
      "Neuronas preganglionares toracolumbares",
      "Ganglios y órganos diana",
    ],
    limit:
      "El simpático no es siempre perjudicial; su acción depende del órgano y del contexto.",
  },
  parasympathetic: {
    title: "Regulación craneosacra",
    text: "Incluye salidas craneales y sacras. Participa en regulación de órganos, digestión y control cardiovascular.",
    steps: [
      "Tronco y salida sacra",
      "Ganglios próximos al órgano",
      "Acciones específicas en órganos",
    ],
    limit:
      "No equivale a apagar el simpático. Los sistemas pueden coordinarse y no todos los órganos reciben el mismo patrón.",
  },
  vagus: {
    title: "Un intercambio entre encéfalo y organismo",
    text: "El nervio vago lleva señales aferentes y eferentes entre tronco y territorios torácicos y abdominales. Participa en regulación cardíaca y visceral.",
    steps: [
      "Aferencias viscerales al tronco",
      "Integración en circuitos centrales",
      "Eferencias hacia órganos",
    ],
    limit:
      "No es toda la vía parasimpática. El dibujo no delimita ramas, calibres o trayectos quirúrgicos.",
  },
  hpa: {
    title: "Una vía hormonal, no un cable neuronal",
    text: "Hipotálamo: CRH. Adenohipófisis: ACTH. Corteza suprarrenal: glucocorticoides. Hay retroalimentación sobre distintos niveles.",
    steps: [
      "Hipotálamo · CRH",
      "Adenohipófisis · ACTH",
      "Corteza suprarrenal · cortisol",
    ],
    limit:
      "Los pasos no tienen la velocidad de la animación. No se representa concentración hormonal ni respuesta individual.",
  },
  recovery: {
    title: "Recuperación contextual",
    text: "Al cambiar las demandas, mecanismos centrales, autonómicos y endocrinos participan en el ajuste fisiológico.",
    steps: [
      "Cambian las demandas del entorno",
      "Se reajusta la regulación autonómica",
      "La retroalimentación endocrina contribuye al ajuste",
    ],
    limit:
      "No es una técnica de tratamiento, un estado garantizado ni una medida de recuperación psicológica.",
  },
};
export function AtlasBody({
  system,
  step,
  onSelect,
}: {
  system: BodySystem;
  step: number;
  onSelect: (id: string) => void;
}) {
  const phase = Number.isFinite(step)
      ? Math.max(0, Math.min(2, Math.trunc(step)))
      : 0,
    hormonal = system === "hpa",
    accent = hormonal
      ? "#F4B827"
      : system === "sympathetic"
        ? "#e98ba9"
        : "#76b6d0",
    name = BODY_SYSTEMS.find((s) => s.id === system)!.name;
  return (
    <figure
      className="atlas-body-figure"
      style={{ "--body-accent": accent } as CSSProperties}
    >
      <div className="atlas-body-graphic">
        <AtlasBodyIllustration
          system={system}
          step={phase}
          onSelect={onSelect}
        />
      </div>
      <figcaption className="atlas-body-caption">
        <div className="atlas-body-readout">
          <span>
            <i
              className={
                hormonal ? "atlas-body-swatch is-hormonal" : "atlas-body-swatch"
              }
              aria-hidden="true"
            />
            {name} · {hormonal ? "señal hormonal" : "regulación nerviosa"}
          </span>
          <span>Paso {phase + 1} / 3</span>
        </div>
        <p className="atlas-body-phase" aria-live="polite">
          {BODY_TEXT[system].steps[phase]}
        </p>
        <ol
          className="atlas-body-mobile-key"
          aria-label="Estructuras del esquema"
        >
          {BODY_LANDMARKS.map((label, i) => (
            <li key={label.name}>
              <span aria-hidden="true">{i + 1}</span>
              {label.name}
            </li>
          ))}
        </ol>
        <div className="atlas-body-caption-bottom">
          <small>Esquema propio · órganos y vías sin escala anatómica</small>
          <button type="button" onClick={() => onSelect("brainstem")}>
            Explorar tronco en el atlas <span aria-hidden="true">↗</span>
          </button>
        </div>
      </figcaption>
    </figure>
  );
}
