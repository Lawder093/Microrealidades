"use client";
import { useState } from "react";
import Link from "next/link";
import { Drawing } from "@/components/genogram/drawing";
import {
  canvasGraph,
  nodeDrawing,
  edgeDrawing,
} from "@/lib/cartography/drawing";
import { diagramBounds } from "@/lib/genogram/geometry";
import { newCartography, learningMap } from "@/lib/cartography/content";
import type { Cartography } from "@/lib/cartography/model";
import { CartographyEditor } from "./editor";
import common from "@/components/genogram/genogram.module.css";
import styles from "./cartography.module.css";
const example = learningMap(0).map,
  preview = canvasGraph(example),
  bounds = diagramBounds(preview);
export function CartographyProject() {
  const [document, setDocument] = useState<Cartography | null>(null),
    [adult, setAdult] = useState(false);
  return (
    <div className={`${common.project} ${styles.root}`}>
      {document ? (
        <CartographyEditor initial={document} />
      ) : (
        <section className={`${common.intro} ${styles.intro}`}>
          <Link className={common.backLink} href="/proyectos">
            ← Volver a Proyectos
          </Link>
          <div className={common.introGrid}>
            <div>
              <p className={common.eyebrow}>
                Proyecto 07 · Prototipo experimental v0.1
              </p>
              <h1>
                Cartografía<span>de Microrealidades</span>
              </h1>
              <p className={common.introCopy}>
                Explora las relaciones personales, comunitarias, territoriales y
                materiales que atraviesan la vida cotidiana. Un mapa abierto
                para reconocer recursos, preguntas y posibilidades colectivas.
              </p>
              <label className={`${common.check} ${styles.adult}`}>
                <input
                  type="checkbox"
                  checked={adult}
                  onChange={(e) => setAdult(e.target.checked)}
                />
                Tengo 18 años o más. Entiendo que este prototipo no es una
                evaluación psicológica y que no debo incluir datos
                identificables.
              </label>
              <div className={common.actions}>
                <button
                  className={common.primary}
                  disabled={!adult}
                  onClick={() => setDocument(newCartography("guided"))}
                >
                  Explorar con preguntas
                </button>
                <button
                  className={common.introSecondary}
                  disabled={!adult}
                  onClick={() => setDocument(newCartography("free"))}
                >
                  Crear un mapa libre
                </button>
                <button
                  className={common.introSecondary}
                  disabled={!adult}
                  onClick={() =>
                    setDocument({ ...learningMap(0), id: crypto.randomUUID() })
                  }
                >
                  Practicar con un caso ficticio
                </button>
              </div>
              <p className={common.introNote}>
                Gratuito · sin registro · contenido solo en tu navegador. Las
                categorías son abiertas y modificables; no son escalas ni
                puntuaciones.
              </p>
              <Link
                className={styles.documentationLink}
                href="/proyectos/cartografia-de-microrealidades/documentacion"
              >
                Objetivos, marco teórico y documentación experimental
              </Link>
            </div>
            <figure className={common.example}>
              <figcaption>
                <span>Cuidados, territorio y participación</span>
                <small>Caso completamente ficticio</small>
              </figcaption>
              <svg
                viewBox={`${bounds.x} ${bounds.y} ${bounds.width} ${bounds.height}`}
                role="img"
                aria-label="Mapa ficticio de recursos, cuidados, trabajo y participación comunitaria"
              >
                <Drawing
                  items={[
                    ...preview.relations.flatMap((r) =>
                      edgeDrawing(r, preview, example),
                    ),
                    ...preview.people.flatMap((p) => nodeDrawing(p, example)),
                  ]}
                />
              </svg>
              <p>
                La posición, el tamaño de la red y los colores no se interpretan
                automáticamente.
              </p>
            </figure>
          </div>
        </section>
      )}
    </div>
  );
}
