# Cerebro 2.0 · laboratorio educativo experimental

Implementación del 26 de diciembre de 2026, exclusivamente en `feature/microlab`. Se amplía la ruta existente `/proyectos/cerebro`: no se crea un atlas paralelo. Acceso público, sin Micro ID, registros, captura de respuestas ni base de datos. No hay nuevas dependencias, variables de entorno, migraciones, cambios de permisos o despliegues.

## Funcionalidades

- Exploración de las 35 entradas anatómicas existentes y sus 64 mallas por estructura/lado. Se conservan búsqueda, fichas, categorías, fuentes, aislamiento, capas, transparencia y cortes sagitales, coronales y axiales. Los planos recortan superficies: no son imágenes clínicas ni reconstrucciones volumétricas.
- Giro orbital, zoom, interacción táctil, tercer eje Z, separación de hemisferios, desplazamiento independiente XYZ de la estructura/lado seleccionado, vista explosionada y reensamblaje. Las transformaciones no modifican los archivos GLB.
- Cinco escalas: encéfalo, región seleccionada, red neuronal esquemática, neurona y sinapsis. Cámara interpolada conservando la dirección, contexto anatómico indicado en pantalla y transición breve de escala; con movimiento reducido, cambios inmediatos. La red y las células son modelos educativos propios, no aumentos microscópicos de la superficie seleccionada. Pulsar una célula de la red abre la neurona; pulsar su terminal abre la sinapsis. Los mismos destinos tienen controles accesibles.
- Catálogo inicial de **14 conexiones justificadas individualmente**, con tipo, explicación y fuente. Se separan relaciones estructurales, proyecciones neuroquímicas y circuitos explicativos. Se elimina la conexión automática entre posiciones consecutivas de una lista. La opción funcional informa que no existen matrices o series temporales cargadas: no dibuja correlaciones inventadas. Las curvas de todos los tipos son esquemas, nunca tractografía.
- Ocho sistemas: dopamina, serotonina, noradrenalina, acetilcolina, glutamato, GABA, oxitocina y endorfinas. Familias químicas, orígenes, receptores, mecanismos y límites documentados. Se conservan las cuatro vías dopaminérgicas, identificando los orígenes no segmentados y la particularidad vascular de la vía tuberoinfundibular.
- Microscopio químico y eléctrico con estimulación, reproducción, pausa, velocidad, ocho pasos y reinicio. Liberación relativa, disponibilidad de receptores y retirada cambian marcadores e indicadores. Las opciones químicas quedan deshabilitadas en el esquema eléctrico. Se distinguen captación neuronal/glial, hidrólisis y difusión/degradación según el mensajero; no se representa la recaptación intacta de péptidos o acetilcolina.
- Los parámetros y el tiempo son **arbitrarios e ilustrativos**. El algoritmo conserva un conjunto discreto de marcadores, sin modelar concentraciones, afinidades, potenciales, cinética o efectos farmacológicos. Elegir un receptor modifica la explicación correspondiente; no calcula un potencial postsináptico. Las consecuencias excitatorias/inhibitorias se explican con sus condiciones, sin atribuir un efecto universal a una sustancia.
- Trece escenarios preexistentes conservados, con casos cotidianos nuevos, explícitamente ficticios y contextualizados. Se explican redes distribuidas y condiciones sociales, sin diagnósticos ni cantidades químicas de emociones.
- Cinco etapas de neurodesarrollo, con preguntas, referencias y límites. Se conserva una malla adulta; los resaltados son entradas temáticas, no medidas de maduración. Sin edades universales ni predicciones individuales.
- Se preservan el esquema del organismo, los sistemas autónomos, el eje HHA, lesiones educativas, referencias, alternativa 2D y fichas accesibles. El fallback incorpora conexiones esquemáticas seleccionadas y microscopía reactiva a los mismos controles.

## Arquitectura y archivos

| Capa                  | Archivos creados o modificados                                                                                                                            |
| --------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Ruta y coordinación   | `app/proyectos/cerebro/page.tsx`, `components/brain/brain-experience.tsx`                                                                                 |
| Motor y navegación    | `components/brain/brain-canvas.tsx`, `brain-controls.ts`, `brain-fallback.tsx`                                                                            |
| Anatomía y conexiones | `components/brain/atlas/atlas-model.tsx`, `atlas-connections.tsx`, `atlas-controls.tsx`; `lib/brain-atlas/state.ts`, `connectivity.ts`                    |
| Laboratorio           | `components/brain/atlas/atlas-micro-scene.tsx`, `atlas-micro-fallback.tsx`, `laboratory-controls.tsx`; `lib/brain-atlas/laboratory.ts`, `transmitters.ts` |
| Contenidos            | `components/brain/atlas/development-panel.tsx`, `atlas-sources.tsx`; `lib/brain-atlas/development.ts`, `scenarios.ts`, `references.ts`                    |
| Identidad visual      | `components/brain/atlas/brain-atlas.module.css`: estilos encapsulados, Dubai y paleta existente                                                           |
| Verificación          | `tests/brain-laboratory.test.mjs`, `tests/brain-experience.test.mjs`, `scripts/check-brain-laboratory.mjs`, `scripts/check-brain-atlas.mjs`               |
| Documentación         | Este informe y `00-auditoria.md`                                                                                                                          |

La capa científica permanece separada del dibujo. Zod valida parámetros/estados y los tests comprueban IDs, extremos de conexiones, referencias y cobertura de escenarios. El motor ilustrativo es determinista y puro. No usa `eval`, llamadas a IA o datos personales.

Se conservan los GLB Draco y sus LOD de escritorio/móvil. La malla permanece montada al cambiar entre escalas; no se vuelve a descargar. Renderizado bajo demanda, DPR adaptativo, pausa gráfica fuera de pantalla y liberación de recursos al salir. El reloj educativo puede continuar mientras se consultan sus controles dentro de la página; se detiene al ocultar la pestaña, al pausar y al completar los pasos. Movimiento reducido evita reproducción automática.

## Recursos, procedencia y licencias

No se incorporaron nuevos modelos anatómicos ni se modificaron los existentes. [Inventario y atribuciones originales](../../public/models/README.md): fuente `itayinbarr/brainproject`, superficies Z-Anatomy/BodyParts3D/DBCLS, **CC BY-SA 4.0** para mallas y metadatos; conservar sus avisos y atribuciones. La licencia Apache-2.0 del código del proveedor no sustituye la de las mallas.

La adaptación previa documenta 280.549 triángulos/1.155.696 bytes en escritorio y 173.527/821.772 bytes en móvil. Algunas estructuras profundas son aproximaciones registradas por el proveedor, de unos 7 mm según su propia declaración, sin validación clínica independiente. No existe segmentación completa de médula ni de todos los núcleos de origen de proyecciones. No se inventan geometrías para suplirlos. Allen se consulta como referencia externa; no se copian sus datos, imágenes o modelos.

Las células, sinapsis, conexiones microscópicas y recipientes son geometrías didácticas propias. Los textos contextuales son ejemplos originales de Microrealidades; no se presentan como resultados de los artículos citados. Se reutilizan las fuentes Dubai ya presentes, manteniendo sus avisos sin añadir una nueva licencia tipográfica.

## Bibliografía comentada y alcance de consulta

El catálogo contiene 47 referencias, con fechas de revisión y citas consultables en la interfaz. Se conservan las fechas de los antecedentes; las incorporaciones nuevas se identifican con 26-12-2026. No se declara una revisión sistemática o una revisión especializada completa de las 47 fuentes.

| Fuente                                                                                                                                                                                                                    | Uso y limitación                                                                                                                                                                    |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Purves y colaboradores (2001), _Neuroscience_, 2.ª ed. [Transmisión química](https://www.ncbi.nlm.nih.gov/books/NBK11009/), [sinapsis eléctricas](https://www.ncbi.nlm.nih.gov/books/NBK11164/) y capítulos por mensajero | Fundamentos de transmisión y receptores. Algunos accesos NCBI exigieron CAPTCHA; se consultaron textos/fichas disponibles. No aporta un modelo cuantitativo para los deslizadores.  |
| Pessoa (2017), _A Network Model of the Emotional Brain_. DOI [10.1016/j.tics.2017.03.002](https://doi.org/10.1016/j.tics.2017.03.002), PMID 28363681                                                                      | Modelo de redes distribuidas; no valida las curvas, animaciones o escenarios individuales de esta interfaz.                                                                         |
| Schultz (2016), _Dopamine reward prediction-error signalling: a two-component response_. DOI [10.1038/nrn.2015.26](https://doi.org/10.1038/nrn.2015.26), PMID 26865020                                                    | Señalización y aprendizaje; no permite equiparar dopamina con placer o una experiencia subjetiva. Ficha editorial y copia académica consultadas.                                    |
| Bartz, Zaki, Bolger y Ochsner (2011), _Social effects of oxytocin in humans: context and person matter_. DOI [10.1016/j.tics.2011.05.002](https://doi.org/10.1016/j.tics.2011.05.002), PMID 21696997                      | Dependencia de persona/contexto, límites de inferencia; no representa una cantidad de amor. PubMed y copia de autor consultados.                                                    |
| Bethlehem y colaboradores (2022), _Brain charts for the human lifespan_. DOI [10.1038/s41586-022-04554-y](https://doi.org/10.1038/s41586-022-04554-y), [texto PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC9021021/)     | Trayectorias estructurales poblacionales y variabilidad. No se importan sus curvas ni se extrapolan a capacidades individuales.                                                     |
| Maier-Hein y colaboradores (2017), _The challenge of mapping the human connectome based on diffusion tractography_. DOI [10.1038/s41467-017-01285-x](https://doi.org/10.1038/s41467-017-01285-x), PMID 29116093           | Límites de la reconstrucción de conexiones; refuerza la identificación de líneas propias como esquemas. Algunos accesos PMC estuvieron restringidos.                                |
| Lipina y Posner (2012), _The impact of poverty on the development of brain networks_. DOI [10.3389/fnhum.2012.00238](https://doi.org/10.3389/fnhum.2012.00238)                                                            | Investigación con participación argentina; contextualización de oportunidades y condiciones materiales, sin determinismo o inferencias sobre una persona. Texto abierto consultado. |
| Hawrylycz y colaboradores (2012), _An anatomically comprehensive atlas of the adult human brain transcriptome_. DOI [10.1038/nature11405](https://doi.org/10.1038/nature11405)                                            | Referencia Allen externa. Un atlas de expresión no equivale a actividad funcional ni autoriza automáticamente redistribuir sus datos.                                               |

Las fichas anatómicas y de alteraciones preexistentes se preservan con sus referencias. La revisión externa de correspondencias, exactitud de cada estructura, contenido neuroquímico, accesibilidad educativa y suficiencia de las fuentes permanece pendiente.

## Pruebas y resultados reales

- `npm test`: compilación Vinext correcta; **228 pruebas, 227 aprobadas, 0 fallidas, 1 omitida**. La omitida requiere una rúbrica privada verificada ausente en este checkout; no se toca el motor de MicroTalento. Las diez pruebas nuevas de laboratorio verifican conexiones/fuentes, reloj, conservación de marcadores, parámetros extremos, sinapsis eléctrica, transformaciones por lado, límites de región y cobertura de etapas/escenarios.
- `npm run lint`: 0 errores; dos avisos previos de navegación en `microhub-access.tsx` y `super-battery-01.tsx`, ajenos a esta intervención. TypeScript sin errores y compilación Next/Webpack correcta. Se usa `--webpack` por el enlace local de node_modules compartido, que Turbopack no resuelve en este equipo; no se cambió la configuración por ello.
- Regresión del atlas: Chrome escritorio/móvil y WebKit móvil, con WebGL real, selección, capas, hemisferios, cortes, escenarios, cuatro vías dopaminérgicas, organismo, lesiones, microscopía y alternativa 2D; sin errores JavaScript en los recorridos ejecutados.
- Ampliaciones: Chrome escritorio/móvil, Chrome con 2D forzado y WebKit móvil con movimiento reducido. Cinco escalas sin recarga GLB, explosión/reensamblaje, desplazamientos independientes, rotación Z/plano, ocho sustancias y ocho pasos, parámetros extremos, pausa/reinicio, trece casos y cinco etapas. Selección directa de célula y terminal microscópica mediante ratón en escritorio y toque en Chrome/WebKit móvil. Sin desbordamiento horizontal.
- Recuperación: WebGL no disponible, modelo con HTTP 503, pérdida real de contexto WebGL y abandono de una carga pendiente. Los cuatro casos pasan sin errores JavaScript no controlados ni descarga del GLB pesado como rescate.
- Rendimiento con Chrome aislado sobre **Apple M2 / ANGLE Metal**, durante rotación: 60,21 FPS en escritorio (215 cuadros/3,57 s) y 60,10 FPS en viewport móvil (339/5,64 s). Son medidas en este ordenador, no teléfonos físicos ni una garantía universal. Selección directa de malla en escritorio; rotación/pellizco CDP y recuperación del desplazamiento de página en móvil. Pausa y suspensión gráfica fuera de pantalla comprobadas. Tres ciclos de navegación por variante terminaron con cero buffers y programas WebGL rastreados pendientes.
- Genograma: cuatro recorridos de regresión, Chrome y WebKit en escritorio/móvil. Cartografía: Chrome escritorio/móvil y WebKit móvil. Exportaciones, recuperación JSON y privacidad comprobadas con datos ficticios. Los PDF descargados se inspeccionaron y renderizaron localmente.

No se han probado teléfonos Android/iOS físicos, lectores de pantalla reales ni un estudio de comprensión con usuarios. Firefox local no llegó a iniciar correctamente y no se declara validado. Las verificaciones no constituyen certificación de accesibilidad, validación científica ni prueba de rendimiento en dispositivos de gama media.

## Evaluar y reproducir

```sh
git switch feature/microlab
npm test
npm run lint
npx next build --webpack
npx tsc --noEmit
npx next start --hostname 127.0.0.1 --port 4908
```

Abrir `/proyectos/cerebro`; `?atlas2d=1` fuerza la alternativa 2D y `?brainDebug=1` habilita atributos técnicos de QA sin registrar datos. Probar con teclado y modo de movimiento reducido. No se necesita Supabase para estos tres proyectos públicos.

Los scripts de navegador usan Playwright solo para QA, sin añadirlo a producción. Configurar `PLAYWRIGHT_MODULE` o `ATLAS_PLAYWRIGHT_ROOT`, `PLAYWRIGHT_BROWSERS_PATH` para WebKit y `ATLAS_CHROME_PATH` según el equipo. Ejecutar contra localhost:

```sh
ATLAS_BASE_URL=http://127.0.0.1:4908 node scripts/check-brain-atlas.mjs
ATLAS_BASE_URL=http://127.0.0.1:4908 node scripts/check-brain-laboratory.mjs
ATLAS_BASE_URL=http://127.0.0.1:4908 node scripts/check-brain-atlas-recovery.mjs
ATLAS_BASE_URL=http://127.0.0.1:4908 node scripts/check-brain-atlas-performance.mjs
```

`ATLAS_REPORT_DIR` permite conservar capturas e informes fuera de Git. No introducir información personal para estas comprobaciones.

## Activación y reversión

La ruta queda disponible únicamente al ejecutar esta rama experimental. No hay activación remota, SQL pendiente o modificación de producción. Para deshacer esta ampliación, revertir exclusivamente su commit en la rama experimental; los commits independientes de Genograma, Cartografía, AEC y Laboratorio permanecen. No borrar ni regenerar modelos para revertir, pues no se modificaron.

Antes de cualquier publicación futura: revisión neurocientífica y educativa externa, pruebas físicas Android/Safari iOS y evaluación de accesibilidad con tecnologías de apoyo. No existe todavía conectividad funcional empírica, tractografía individual, simulación biofísica cuantitativa o anatomía de desarrollo por edades. Estas ausencias se identifican explícitamente en la herramienta.
