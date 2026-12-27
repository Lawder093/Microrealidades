"use client";
import { useId } from "react";
import type { BodySystem } from "./atlas-body";

export const BODY_LANDMARKS = [
  { name: "Encéfalo", x: 281, y: 91, side: "left", row: 91, target: [302, 91] },
  {
    name: "Tronco encefálico",
    x: 350,
    y: 158,
    side: "right",
    row: 170,
    target: [331, 153],
  },
  {
    name: "Pulmones",
    x: 266,
    y: 252,
    side: "left",
    row: 250,
    target: [281, 266],
  },
  {
    name: "Corazón",
    x: 369,
    y: 316,
    side: "right",
    row: 310,
    target: [349, 316],
  },
  {
    name: "Estómago",
    x: 390,
    y: 373,
    side: "right",
    row: 378,
    target: [372, 379],
  },
  {
    name: "Suprarrenales",
    x: 267,
    y: 405,
    side: "left",
    row: 403,
    target: [287, 404],
  },
  {
    name: "Médula espinal",
    x: 310,
    y: 492,
    side: "left",
    row: 523,
    target: [330, 477],
  },
] as const;

/** Ilustración propia: órganos y recorridos simplificados, sin escala anatómica. */
export function AtlasBodyIllustration({
  system,
  step,
  onSelect,
}: {
  system: BodySystem;
  step: number;
  onSelect: (id: string) => void;
}) {
  const id = useId().replace(/:/g, ""),
    hpa = system === "hpa",
    sympathetic = system === "sympathetic",
    peripheral = !hpa && !sympathetic,
    target = hpa
      ? [
          [330, 115],
          [340, 137],
          [374, 403],
        ][step]
      : sympathetic
        ? [
            [330, 151],
            [330, 254],
            [349, 316],
          ][step]
        : system === "vagus"
          ? [
              [330, 151],
              [330, 115],
              [373, 380],
            ][step]
          : [
              [330, 151],
              [373, 380],
              [349, 316],
            ][step];
  const select = () => onSelect("brainstem");
  return (
    <svg
      className="atlas-body-drawing"
      viewBox="0 0 660 680"
      role="group"
      aria-label="Esquema funcional del sistema nervioso y organismo, proporciones no anatómicas"
      data-body-system={system}
      data-body-step={step}
    >
      <title>Encéfalo, médula y regulación del organismo</title>
      <desc>
        Ilustración educativa propia. Las etiquetas numeradas identifican las
        estructuras; las líneas de color representan el sistema seleccionado.
        Los recorridos y las proporciones son esquemáticos.
      </desc>
      <defs>
        <linearGradient id={`${id}-body`} x1="0" y1="0" x2="1" y2="1">
          <stop stopColor="#21313c" stopOpacity=".65" />
          <stop offset="1" stopColor="#15202a" stopOpacity=".28" />
        </linearGradient>
        <linearGradient id={`${id}-organ`} x1="0" y1="0" x2="1" y2="1">
          <stop stopColor="#76a9b8" stopOpacity=".38" />
          <stop offset="1" stopColor="#25749c" stopOpacity=".1" />
        </linearGradient>
        <marker
          id={`${id}-arrow`}
          viewBox="0 0 10 10"
          refX="8"
          refY="5"
          markerWidth="5"
          markerHeight="5"
          orient="auto-start-reverse"
        >
          <path
            d="m1 1 7 4-7 4"
            fill="none"
            stroke="var(--body-accent)"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
        </marker>
      </defs>

      <g className="atlas-body-guides" fill="none">
        <path d="M330 25V654" strokeDasharray="2 8" />
        {[192, 346, 491].map((y) => (
          <path key={y} d={`M209 ${y}H451`} strokeDasharray="2 7" />
        ))}
        <ellipse
          cx="330"
          cy="658"
          rx="71"
          ry="6"
          stroke="none"
          fill="#a4c5d0"
          opacity=".06"
        />
      </g>

      <path
        className="atlas-body-silhouette"
        fill={`url(#${id}-body)`}
        d="M330 42C300 42 278 64 278 95c0 25 12 47 28 57l-6 30c-23 12-47 16-63 31-17 17-26 49-32 81l-23 114q-3 14 10 18l11 3q9 1 13-13l22-83 9-24-6 133q-1 38 13 65l12 131q2 11 15 11h23l26-123 26 123h23q13 0 15-11l12-131q14-27 13-65l-6-133 9 24 22 83q4 14 13 13l11-3q13-4 10-18l-23-114c-6-32-15-64-32-81-16-15-40-19-63-31l-6-30c16-10 28-32 28-57 0-31-22-53-52-53Z"
      />
      <g className="atlas-body-contours" fill="none">
        <path d="M300 182q30 15 60 0M259 214q34 0 60 12m22 0q26-12 60-12M247 309l7-59m152 59-7-59M255 491q75 28 150 0" />
        <path
          d="M330 197v119M308 220q-34-3-47 21m47-6q-34-2-48 21m48-6q-34-2-48 21m92-51q34-3 47 21m-47-6q34-2 48 21m-48-6q34-2 48 21"
          opacity=".5"
        />
      </g>

      <g className="atlas-body-central">
        <path
          d="M329 161q-4 87 1 162t0 153"
          fill="none"
          stroke="#253b48"
          strokeWidth="11"
        />
        <path
          d="M329 161q-4 87 1 162t0 153"
          fill="none"
          stroke="#9bbbc5"
          strokeWidth="3"
          strokeLinecap="round"
        />
        {Array.from({ length: 21 }, (_, i) => (
          <path
            key={i}
            d={`M326 ${184 + i * 13}h8`}
            stroke="#66828e"
            strokeWidth="1"
          />
        ))}
      </g>

      <g
        className="atlas-body-organs"
        stroke={`#91b3c1`}
        strokeWidth="1.3"
        strokeLinejoin="round"
        fill={`url(#${id}-organ)`}
      >
        <path d="M325 238c-9-11-21-12-31-4-16 12-24 42-22 66 1 17 13 29 29 27l21-5c-3-25-3-56 3-84Z" />
        <path d="M335 238c9-11 21-12 31-4 16 12 24 42 22 66-1 17-13 29-29 27l-21-5c3-25 3-56-3-84Z" />
        <g fill="none" stroke="#6c9cab" strokeWidth="1.2">
          <path d="M330 195v38m0-3-26 24m26-24 26 24m-53-1-7 19m7-19 8 16m45-16 7 19m-7-19-8 16" />
          <path d="M280 282q21 7 40 2m20 0q19 5 40-2" opacity=".6" />
        </g>
        <g className={hpa ? "" : "atlas-body-heart"}>
          <path
            d="M333 290c-12-4-19 2-19 15 0 20 14 32 31 45 14-13 23-37 18-53-4-13-16-18-26-12l-4 5Z"
            fill="#513141"
            stroke="#c189a3"
          />
          <path
            d="M333 294v-17q1-12 12-12h5m-6 18v-11m-20 29-8-17m27 24q0 17 4 28"
            fill="none"
            stroke="#c189a3"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
        </g>
        <path
          className={peripheral ? "atlas-body-viscera" : ""}
          d="M354 344v18c0 7-6 11-8 18-3 13 4 26 19 26 17 0 25-11 22-25-2-9-9-10-14-6-6 4-7-4-7-13v-18"
        />
        <path d="M293 420c-17-9-26 3-23 21 2 17 14 25 20 17 4-6-3-11 3-18 4-5 5-15 0-20Zm74 0c17-9 26 3 23 21-2 17-14 25-20 17-4-6 3-11-3-18-4-5-5-15 0-20Z" />
        <g
          className={hpa ? "atlas-body-adrenals" : ""}
          fill="#635439"
          stroke="#bca575"
        >
          <path d="m272 409 15-13 15 12q-13-3-30 1Z" />
          <path d="M361 408q15-19 28 2-15-5-28-2Z" />
        </g>
        <g fill="none" stroke="#7295a6" opacity=".75" strokeLinecap="round">
          <path d="M310 414h31q10 0 10 10v43q0 9-9 9h-31q-9 0-9-9v-43q0-10 8-10Z" />
          <path d="M312 426h25q8 0 8 6t-8 6h-17q-8 0-8 6t8 6h17q8 0 8 6t-8 6h-25" />
        </g>
      </g>

      <g
        className="atlas-body-brain"
        stroke="#89b5c3"
        strokeLinejoin="round"
        fill={`url(#${id}-organ)`}
      >
        <path d="M327 72c-7-8-21-6-25 3-12 0-18 10-15 20-5 10 0 21 9 23 5 10 20 12 31 5V72Zm6 0c7-8 21-6 25 3 12 0 18 10 15 20 5 10 0 21-9 23-5 10-20 12-31 5V72Z" />
        <g fill="none" strokeWidth="1" opacity=".8">
          <path d="M303 77q9 0 11 9t10 7m-28-5q10-6 14 1m-16 10q9-6 14 1t15 5m-21 8q0-8 8-9m47-27q-9 0-11 9t-10 7m28-5q-10-6-14 1m16 10q-9-6-14 1t-15 5m21 8q0-8-8-9" />
        </g>
      </g>
      <g
        role="button"
        tabIndex={0}
        aria-label="Seleccionar tronco encefálico"
        className="atlas-body-brainstem"
        onClick={select}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            select();
          }
        }}
      >
        <rect
          className="atlas-body-hit"
          x="297"
          y="120"
          width="66"
          height="66"
          rx="12"
          fill="transparent"
        />
        <path
          d="M324 124q-3 13 1 22l1 20h8l1-20q4-9 1-22"
          fill="#577f91"
          stroke="#adced4"
          strokeWidth="1.3"
        />
      </g>

      {/* Las vías pertenecen al esquema didáctico; no son trazados de nervios. */}
      {sympathetic && (
        <g className="atlas-body-paths" fill="none" stroke="var(--body-accent)">
          {[313, 347].map((x) => (
            <g key={x}>
              <path d={`M${x} 211v227`} opacity=".65" />
              {[225, 254, 283, 312, 341, 370, 399, 428].map((y) => (
                <g key={y}>
                  <path d={`M330 ${y}h${x - 330}`} opacity=".5" />
                  <circle
                    cx={x}
                    cy={y}
                    r="2.8"
                    fill="var(--body-accent)"
                    stroke="none"
                  />
                </g>
              ))}
            </g>
          ))}
          <path
            d="M313 254q-20-5-26 8m60-8q20-5 26 8M347 283l9 19M347 370q13 2 21 13M313 399l-24 4m58-4 26 4"
            markerEnd={`url(#${id}-arrow)`}
          />
        </g>
      )}
      {peripheral && (
        <g className="atlas-body-paths" fill="none" stroke="var(--body-accent)">
          <path
            d="M326 155c-12 26-23 43-23 66s-4 33-15 40m46-106c13 28 24 42 23 66s5 33 16 40M357 236q-18 18-12 56M357 265q12 38 9 61t7 49M357 326q-11 50-21 91"
            markerEnd={`url(#${id}-arrow)`}
          />
          {system !== "vagus" && (
            <path
              d="M330 476q-26-6-22-26m22 26q26-6 22-26"
              strokeDasharray="2 4"
            />
          )}
          {system === "vagus" && (
            <path
              d="M294 279q-11-48 19-100"
              opacity=".5"
              strokeDasharray="3 5"
              markerEnd={`url(#${id}-arrow)`}
            />
          )}
        </g>
      )}
      {hpa && (
        <g
          className="atlas-body-hormonal"
          fill="none"
          stroke="var(--body-accent)"
          strokeWidth="1.8"
          strokeDasharray="5 6"
        >
          <path d="M330 118q0 8 10 17" markerEnd={`url(#${id}-arrow)`} />
          <path
            d="M343 140c70 50 71 179 33 257"
            markerEnd={`url(#${id}-arrow)`}
          />
          <path
            d="M373 397c83-97 64-256-33-281"
            strokeDasharray="2 7"
            opacity=".45"
            markerEnd={`url(#${id}-arrow)`}
          />
          <circle
            cx="330"
            cy="115"
            r="3.5"
            fill="var(--body-accent)"
            stroke="none"
          />
          <circle
            cx="340"
            cy="137"
            r="3.5"
            fill="var(--body-accent)"
            stroke="none"
          />
        </g>
      )}
      {target && (
        <g
          className="atlas-body-phase-target"
          aria-hidden="true"
          transform={`translate(${target[0]} ${target[1]})`}
        >
          <circle
            r="11"
            fill="#101114"
            fillOpacity=".8"
            stroke="var(--body-accent)"
            strokeWidth="1.2"
          />
          <circle r="4" fill="var(--body-accent)" />
        </g>
      )}

      {BODY_LANDMARKS.map((label, i) => (
        <g key={label.name} className="atlas-body-landmark">
          <path
            d={`M${label.x} ${label.y}L${label.target[0]} ${label.target[1]}`}
            fill="none"
            stroke="#69818e"
            strokeWidth=".9"
          />
          <g className="atlas-body-label">
            <path
              d={
                label.side === "left"
                  ? `M${label.x - 10} ${label.y}H228L192 ${label.row}H63`
                  : `M${label.x + 10} ${label.y}H425L461 ${label.row}H476`
              }
              fill="none"
              stroke="#69818e"
              strokeWidth=".8"
            />
            <text
              x={label.side === "left" ? 63 : 478}
              y={label.row - 10}
              fill="#e5e6e4"
              fontSize="16"
            >
              {label.name}
            </text>
          </g>
          <circle
            cx={label.x}
            cy={label.y}
            r="10"
            fill="#101114"
            stroke="#7893a1"
            strokeWidth="1"
          />
          <text
            x={label.x}
            y={label.y + 3.5}
            textAnchor="middle"
            fontSize="10"
            fill="#e5e6e4"
            aria-hidden="true"
          >
            {i + 1}
          </text>
        </g>
      ))}
    </svg>
  );
}
