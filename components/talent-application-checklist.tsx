import styles from "./talent-continuity.module.css";

/** Orientación operativa; sin datos de candidaturas ni decisiones automatizadas. */
export function TalentApplicationChecklist() {
  return (
    <details className={styles.notice}>
      <summary>Buenas prácticas antes, durante y después de aplicar</summary>
      <ol>
        <li>
          Comprueba el puesto, la batería, el número de pruebas y el tiempo
          global. Realiza un recorrido ficticio antes de la aplicación real.
        </li>
        <li>
          Entrega una liga individual por persona y registra el folio. No
          compartas una liga ya iniciada con otra candidatura.
        </li>
        <li>
          Explica que terminar una prueba no completa la batería. Indica cuántas
          secciones hay y que los descansos cuentan dentro del tiempo global.
        </li>
        <li>
          Usa un dominio estable durante la aplicación. La continuación depende
          del navegador y del acceso original; un cambio de equipo, dominio o
          caducidad requiere revisión del responsable.
        </li>
        <li>
          Acuerda un canal de soporte y los apoyos de accesibilidad antes de
          empezar. Ante un fallo, conserva la pestaña y consulta el avance
          guardado; no reinicies ni reasignes la aplicación.
        </li>
        <li>
          Comprueba la revisión final y el acuse con folio y fecha. Contrasta
          después el estado en el panel: un mensaje de la candidatura no
          sustituye la recepción del servidor.
        </li>
        <li>
          Revisa omisiones y condiciones de aplicación antes de interpretar. Una
          interrupción no demuestra falta de aptitud, desinterés ni respuesta
          inválida. Los bancos exploratorios no justifican decisiones laborales
          por sí solos.
        </li>
      </ol>
    </details>
  );
}
