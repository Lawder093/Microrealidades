import { emotionalLabels } from "@/lib/genogram/model";
import { symbolDrawing, patternedLine } from "@/lib/genogram/drawing";
import { genogramReferences, notationNotice } from "@/lib/genogram/references";
import { Drawing } from "./drawing";
import styles from "./genogram.module.css";
export function GenogramLegend() {
  return (
    <section
      id="genogram-legend"
      className={styles.legend}
      aria-label="Leyenda del genograma"
    >
      <h3>
        Leyenda <span>Parentescos y afectos son capas distintas.</span>
      </h3>
      <div className={styles.legendGrid}>
        <div>
          <h4>Personas</h4>
          {(
            [
              ["circle", "Círculo"],
              ["square", "Cuadrado"],
              ["diamond", "Rombo: sin especificar / otra representación"],
            ] as const
          ).map(([symbol, label]) => (
            <p key={symbol}>
              <svg
                width={58}
                height={54}
                viewBox="0 0 58 54"
                aria-hidden="true"
              >
                <Drawing items={symbolDrawing(29, 27, symbol)} />
              </svg>
              {label}
            </p>
          ))}
          <p>
            Doble contorno: persona de referencia.
            <br />
            Aspa y texto: fallecimiento.
          </p>
        </div>
        <div>
          <h4>Estructura familiar</h4>
          {[
            ["married", "Matrimonio: continua"],
            ["union", "Pareja / convivencia: discontinua"],
            ["biological", "Filiación biológica: continua"],
            ["unspecified", "Filiación sin especificar: punteada"],
            ["adoptive", "Adopción: discontinua y corchetes"],
            ["caregiver", "Crianza / tutela: trazo-punto"],
          ].map(([style, label]) => (
            <p key={style}>
              <svg
                width={70}
                height={25}
                viewBox="0 0 70 25"
                aria-hidden="true"
              >
                <Drawing
                  items={patternedLine(
                    [
                      { x: 5, y: 12 },
                      { x: 65, y: 12 },
                    ],
                    style,
                  )}
                />
              </svg>
              {label}
            </p>
          ))}
          <p>
            Una barra: separación. Dos barras: divorcio. La unión de
            progenitores se indica solo si se registra explícitamente.
          </p>
        </div>
        <div>
          <h4>Vínculos afectivos</h4>
          {Object.entries(emotionalLabels).map(([style, label]) => (
            <p key={style}>
              <svg
                width={70}
                height={26}
                viewBox="0 0 70 26"
                aria-hidden="true"
              >
                <Drawing
                  items={patternedLine(
                    [
                      { x: 5, y: 13 },
                      { x: 65, y: 13 },
                    ],
                    style,
                    "#25749C",
                  )}
                />
              </svg>
              {label}
            </p>
          ))}
        </div>
      </div>
      <details>
        <summary>Convenciones, fuentes y limitaciones</summary>
        <p>{notationNotice}</p>
        <p>
          El círculo y el cuadrado se han utilizado tradicionalmente para mujer
          y hombre; aquí la figura y el texto de identidad se eligen por
          separado. No se pregunta sexo asignado al nacer. La herramienta no
          realiza interpretaciones ni diagnósticos.
        </p>
        <ul>
          {genogramReferences.map((r) => (
            <li key={r.url}>
              <a href={r.url} target="_blank" rel="noreferrer noopener">
                {r.title}
              </a>{" "}
              · {r.identifier}
            </li>
          ))}
        </ul>
      </details>
    </section>
  );
}
