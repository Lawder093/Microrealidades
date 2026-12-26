"use client";
import { useState } from "react";
import Link from "next/link";
import { newGenogram, type Genogram } from "@/lib/genogram/model";
import { exampleGenogram } from "@/lib/genogram/example";
import { diagramBounds } from "@/lib/genogram/geometry";
import {
  personDrawing,
  relationDrawing,
  adoptionDrawing,
} from "@/lib/genogram/drawing";
import { GenogramEditor } from "./editor";
import { Drawing } from "./drawing";
import { GenogramLegend } from "./legend";
import styles from "./genogram.module.css";
const example = exampleGenogram(),
  box = diagramBounds(example);
export function GenogramProject() {
  const [document, setDocument] = useState<{
    graph: Genogram;
    saved: boolean;
  } | null>(null);
  return (
    <div className={styles.project}>
      {!document ? (
        <>
          <section className={styles.intro}>
            <Link className={styles.backLink} href="/proyectos">
              ← Volver a Proyectos
            </Link>
            <div className={styles.introGrid}>
              <div>
                <p className={styles.eyebrow}>
                  Proyecto 06 · Psicología · Tecnología · Comunalidad
                </p>
                <h1>
                  Genograma
                  <span>
                    Comprender nuestra historia,
                    <br />
                    reconocer nuestros vínculos.
                  </span>
                </h1>
                <p className={styles.introCopy}>
                  Una herramienta abierta para representar las estructuras
                  familiares, explorar relaciones y comprender las historias que
                  atraviesan nuestras vidas.
                </p>
                <div className={styles.actions}>
                  <button
                    className={styles.primary}
                    onClick={() =>
                      setDocument({ graph: newGenogram(), saved: true })
                    }
                  >
                    Crear mi genograma
                  </button>
                  <button
                    className={styles.introSecondary}
                    onClick={() =>
                      setDocument({
                        graph: {
                          ...exampleGenogram(),
                          id: crypto.randomUUID(),
                        },
                        saved: false,
                      })
                    }
                  >
                    Explorar el ejemplo
                  </button>
                </div>
                <p className={styles.introNote}>
                  Gratuito · sin cuenta · datos solo en tu navegador
                  <br />
                  Herramienta educativa experimental. No constituye una
                  evaluación ni un diagnóstico psicológico.
                </p>
              </div>
              <figure className={styles.example}>
                <figcaption>
                  <span>Un mapa de vínculos</span>
                  <small>Ejemplo completamente ficticio</small>
                </figcaption>
                <svg
                  viewBox={`${box.x} ${box.y} ${box.width} ${box.height}`}
                  role="img"
                  aria-label="Ejemplo ficticio: Ada, Ari, Noa y Sol, con tres generaciones, una pareja y un vínculo de adopción"
                >
                  <Drawing
                    items={[
                      ...example.relations.flatMap((r) =>
                        relationDrawing(r, example),
                      ),
                      ...example.people.flatMap(personDrawing),
                      ...adoptionDrawing(example),
                    ]}
                  />
                </svg>
                <p>
                  Las familias tienen muchas formas. Las figuras se eligen; la
                  identidad se expresa con palabras.
                </p>
              </figure>
            </div>
          </section>
          <div className={styles.introLegend}>
            <GenogramLegend />
          </div>
        </>
      ) : (
        <GenogramEditor
          initial={document.graph}
          initialSaved={document.saved}
        />
      )}
    </div>
  );
}
