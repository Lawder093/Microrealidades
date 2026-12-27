import {
  DEFAULT_LAB,
  labSnapshot,
  type LabParameters,
} from "@/lib/brain-atlas/laboratory";
const LINKS = [
    [0, 2],
    [1, 2],
    [2, 3],
    [2, 4],
    [3, 5],
    [4, 5],
  ] as const,
  POINTS = [
    [80, 100],
    [80, 270],
    [220, 190],
    [340, 95],
    [340, 285],
    [440, 190],
  ] as const;
export function AtlasMicroFallback({
  scale,
  clock = 0,
  parameters = DEFAULT_LAB,
  color,
  transmitterId,
}: {
  scale: "network" | "neuron" | "synapse";
  clock?: number;
  parameters?: LabParameters;
  color: string;
  transmitterId: string;
  step?: number;
}) {
  const state = labSnapshot(clock, parameters),
    electrical = parameters.kind === "electrical";
  return (
    <svg
      viewBox="0 0 520 390"
      role="img"
      aria-label={
        scale === "network"
          ? "Red neuronal 2D esquemática, no circuito anatómico"
          : scale === "neuron"
            ? "Esquema 2D de neurona con soma, dendritas y axón"
            : "Esquema 2D de terminal presináptica, hendidura y receptores"
      }
      style={{ width: "100%", height: "100%", maxHeight: 540 }}
    >
      <title>{state.title}</title>
      {scale === "network" ? (
        <>
          {LINKS.map(([a, b], i) => (
            <line
              key={i}
              x1={POINTS[a][0]}
              y1={POINTS[a][1]}
              x2={POINTS[b][0]}
              y2={POINTS[b][1]}
              stroke="#25749C"
              strokeWidth={3}
            />
          ))}
          {POINTS.map(([x, y], i) => (
            <g key={i}>
              <circle
                cx={x}
                cy={y}
                r={22}
                fill="#101114"
                stroke={i === state.phase % 6 ? "#F4B827" : "#F1EFE8"}
                strokeWidth={3}
              />
              <text
                x={x}
                y={y + 5}
                textAnchor="middle"
                fill="#F1EFE8"
                fontSize={14}
              >
                {i + 1}
              </text>
            </g>
          ))}
          <text
            x={260}
            y={355}
            textAnchor="middle"
            fill="#F1EFE8"
            fontSize={14}
          >
            Circuito hipotético · no corresponde a una emoción
          </text>
        </>
      ) : scale === "neuron" ? (
        <>
          <g stroke="#25749C" strokeWidth={4} fill="none">
            {Array.from({ length: 7 }, (_, i) => {
              const a = (i * Math.PI) / 3.5,
                x = 175 + Math.cos(a) * 90,
                y = 195 + Math.sin(a) * 90;
              return (
                <path
                  key={i}
                  d={`M175 195L${x} ${y}l${Math.cos(a + 0.6) * 35} ${Math.sin(a + 0.6) * 35}M${x} ${y}l${Math.cos(a - 0.6) * 35} ${Math.sin(a - 0.6) * 35}`}
                />
              );
            })}
            <path d="M195 195H440" />
          </g>
          <circle cx={175} cy={195} r={30} fill="#25749C" stroke="#F1EFE8" />
          <circle cx={445} cy={195} r={13} fill="#DD316D" />
          {state.phase > 0 && state.phase < 6 && (
            <circle
              cx={205 + (state.time % 1) * 230}
              cy={195}
              r={9}
              fill="#F4B827"
            />
          )}
          <g fill="#F1EFE8" fontSize={14}>
            <text x={150} y={145}>
              Soma
            </text>
            <text x={65} y={75}>
              Dendritas
            </text>
            <text x={310} y={225}>
              Axón
            </text>
            <text x={365} y={170}>
              Terminal
            </text>
          </g>
        </>
      ) : (
        <>
          <path
            d="M70 40H450V100Q260 180 70 100Z"
            fill="#25749C"
            fillOpacity={0.6}
            stroke="#F1EFE8"
          />
          <path
            d="M70 270Q260 220 450 270V330H70Z"
            fill="#F1EFE8"
            fillOpacity={0.2}
            stroke="#F1EFE8"
          />
          {electrical ? (
            <>
              {Array.from({ length: 7 }, (_, i) => (
                <rect
                  key={i}
                  x={150 + i * 30}
                  y={130}
                  width={10}
                  height={115}
                  rx={3}
                  fill="#F4B827"
                />
              ))}
              {state.phase > 0 && state.phase < 5 && (
                <circle
                  cx={245}
                  cy={135 + (state.time % 1) * 105}
                  r={9}
                  fill="#F1EFE8"
                />
              )}
              <text
                x={260}
                y={365}
                textAnchor="middle"
                fill="#F1EFE8"
                fontSize={14}
              >
                Uniones comunicantes · paso de corriente
              </text>
            </>
          ) : (
            <>
              {Array.from({ length: 6 }, (_, i) => (
                <circle
                  key={i}
                  cx={140 + i * 45}
                  cy={80}
                  r={17}
                  fill="none"
                  stroke="#F4B827"
                  strokeWidth={2}
                />
              ))}
              {Array.from({ length: 8 }, (_, i) => (
                <rect
                  key={i}
                  x={130 + i * 33}
                  y={250}
                  width={14}
                  height={24}
                  rx={5}
                  fill={
                    i < Math.round((parameters.receptors / 100) * 8)
                      ? "#F4B827"
                      : "#777777"
                  }
                />
              ))}
              {Array.from(
                { length: Math.min(24, state.released - state.removed) },
                (_, i) => (
                  <circle
                    key={i}
                    cx={
                      state.phase >= 5 && transmitterId === "glutamate"
                        ? 445 + (i % 3) * 15
                        : 130 + (i % 8) * 33
                    }
                    cy={
                      state.phase < 4
                        ? 140 + (state.time % 1) * 65
                        : state.phase === 4
                          ? i < state.bound
                            ? 245
                            : 190 + (i % 3) * 12
                          : transmitterId === "acetylcholine" ||
                              transmitterId === "endorphins" ||
                              transmitterId === "oxytocin" ||
                              transmitterId === "glutamate"
                            ? 180 + (i % 3) * 12
                            : 210 - (state.time - 5) * 50
                    }
                    r={4}
                    fill={color}
                  />
                ),
              )}
              {state.phase === 2 && (
                <text
                  x={260}
                  y={180}
                  textAnchor="middle"
                  fill="#F1EFE8"
                  fontSize={18}
                >
                  Ca²⁺ → terminal
                </text>
              )}
              <text
                x={260}
                y={360}
                textAnchor="middle"
                fill="#F1EFE8"
                fontSize={13}
              >
                {transmitterId === "acetylcholine"
                  ? "Hidrólisis; recuperación de colina"
                  : transmitterId === "oxytocin" ||
                      transmitterId === "endorphins"
                    ? "Difusión y degradación extracelular"
                    : transmitterId === "glutamate"
                      ? "Captación neuronal y glial"
                      : "Recaptación y metabolismo según el sistema"}
              </text>
            </>
          )}
          <g fill="#F1EFE8" fontSize={13}>
            <text x={75} y={25}>
              Terminal presináptica
            </text>
            <text x={75} y={315}>
              Membrana postsináptica
            </text>
          </g>
        </>
      )}
      <text x={260} y={385} textAnchor="middle" fill="#b4bdc8" fontSize={12}>
        Esquema educativo · no a escala ni tiempo fisiológico
      </text>
    </svg>
  );
}
