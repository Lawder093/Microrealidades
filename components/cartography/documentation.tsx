import Link from "next/link";
import {
  cartographyReferences,
  methodology,
} from "@/lib/cartography/references";
import { dimensions } from "@/lib/cartography/content";
import common from "@/components/genogram/genogram.module.css";
import styles from "./cartography.module.css";
export function CartographyDocumentation() {
  return (
    <article className={`${common.project} ${styles.documentation}`}>
      <p className={common.eyebrow}>
        Proyecto 07 · Prototipo experimental v0.1
      </p>
      <h1>
        Cartografía de Microrealidades<span>Documentación experimental</span>
      </h1>
      <Link href="/proyectos/cartografia-de-microrealidades">
        Volver a la herramienta
      </Link>
      <nav aria-label="Índice de documentación">
        <a href="#cartography-purpose">Objetivos</a>
        <a href="#cartography-framework">Marco y método</a>
        <a href="#cartography-sources">Bibliografía</a>
        <a href="#cartography-limits">Limitaciones</a>
        <a href="#cartography-roadmap">Desarrollo</a>
      </nav>
      <section id="cartography-purpose">
        <h2>Explorar relaciones situadas</h2>
        <p>
          Herramienta gratuita para personas adultas, estudiantes y
          profesionales que desean representar relaciones cotidianas y conversar
          sobre condiciones personales, familiares, comunitarias, territoriales
          e institucionales. No ofrece diagnóstico, tratamiento, perfiles ni
          recomendaciones clínicas.
        </p>
        <p>
          La exploración guiada, el editor libre y los casos ficticios permiten
          diferentes formas de aproximación. Ninguna dimensión es obligatoria;
          los relatos y sus significados pertenecen a quienes los construyen.
        </p>
      </section>
      <section id="cartography-framework">
        <h2>Antecedentes y propuesta propia</h2>
        <p>{methodology}</p>
        <p>
          Los antecedentes latinoamericanos permiten formular preguntas sobre
          redes, territorio, poder, participación y vida cotidiana. El marco de
          determinantes sociales invita a considerar condiciones materiales. Su
          inclusión no equivale a una evaluación de eficacia de esta aplicación.
        </p>
        <h3>Dimensiones iniciales, abiertas y modificables</h3>
        <ul>
          {dimensions.map(([name]) => (
            <li key={name}>{name}</li>
          ))}
        </ul>
        <p>
          Migración, trabajo informal, ruralidad, familias diversas, redes de
          cuidado y desigualdades pueden explorarse si la persona lo considera
          pertinente. No se presume que todas las experiencias latinoamericanas
          sean iguales.
        </p>
        <h3>Decisiones metodológicas</h3>
        <p>
          Preguntas abiertas sin puntuación; relaciones nombradas por el
          usuario; categorías y símbolos editables; separación entre el registro
          gráfico y cualquier interpretación; versiones temporales conservadas
          solo por solicitud explícita. Los casos son composiciones didácticas
          originales y ficticias, no historias obtenidas en investigación.
        </p>
        <p>
          Un mapa individual digital no sustituye procesos participativos,
          diálogo comunitario ni una investigación de campo. El contenido puede
          ser parcial, cambiante o contradictorio; no se corrige
          automáticamente.
        </p>
      </section>
      <section id="cartography-sources">
        <h2>Bibliografía comentada y alcance de consulta</h2>
        <p>
          Revisión inicial: 26 de diciembre de 2026. Se enlazan los originales y
          se explicita el alcance de consulta. No se redistribuyen los textos.
        </p>
        {cartographyReferences.map((r) => (
          <div className={styles.reference} key={r.id}>
            <h3>{r.citation}</h3>
            <a href={r.url} target="_blank" rel="noreferrer noopener">
              {r.identifier}
            </a>
            <p>{r.contribution}</p>
            <p className={common.help}>{r.consulted}</p>
          </div>
        ))}
      </section>
      <section id="cartography-limits">
        <h2>Privacidad y limitaciones</h2>
        <p>
          Los mapas permanecen en memoria, sin cuenta, Supabase, analítica, IA
          ni transmisión de sus contenidos. No se guarda información
          automáticamente. Cerrar o recargar puede descartar el trabajo;
          descarga un JSON para conservarlo. Los archivos pueden contener
          información sensible: utiliza conceptos o seudónimos y evita nombres,
          domicilios u otros datos identificables.
        </p>
        <p>
          Uso personal limitado inicialmente a mayores de edad mediante
          declaración, sin recopilar fecha de nacimiento ni verificar identidad.
          No existe recopilación para investigación; cualquier estudio futuro
          requiere protocolo, revisión ética y consentimiento independientes.
        </p>
        <p>
          Esta versión no tiene evidencia de validez, eficacia, confiabilidad o
          utilidad clínica. No traduce posición, cantidades, colores o
          conexiones en indicadores psicológicos. Las visualizaciones no son
          mapas geográficos ni registran coordenadas territoriales.
        </p>
        <p>
          Límites técnicos: 150 elementos, 400 conexiones, 30 dimensiones, ocho
          versiones temporales y 2 MB por JSON. PNG y PDF tienen resolución
          acotada; SVG conserva vectores. No hay colaboración simultánea ni
          sincronización. La disposición del mapa es manual y puede requerir
          ajustes para evitar cruces.
        </p>
      </section>
      <section id="cartography-roadmap">
        <h2>Estado y siguientes revisiones</h2>
        <p>
          v0.1 · 26-12-2026: editor local, exploración guiada, casos ficticios,
          categorías, conexiones, filtros, versiones y archivos. Desarrollo
          experimental, sin despliegue automático a producción.
        </p>
        <p>
          Propuesta futura: revisión del contenido completo pendiente, co-diseño
          con colectivos diversos, evaluación de accesibilidad y usabilidad,
          entrevistas sobre comprensión y riesgos de interpretación, y revisión
          ética antes de cualquier investigación. Los criterios y resultados se
          publicarán si se realiza el estudio; no se anticipan conclusiones.
        </p>
      </section>
      <Link href="/proyectos">Volver a Proyectos</Link>
    </article>
  );
}
