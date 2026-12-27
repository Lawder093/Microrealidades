# Cartografía de Microrealidades · Prototipo experimental v0.1

Ruta pública `/proyectos/cartografia-de-microrealidades`; documentación pública `/proyectos/cartografia-de-microrealidades/documentacion`. Trabajo exclusivo en `feature/microlab`, sin Supabase, migraciones, cuentas, pagos, despliegue o modificaciones de main.

## Implementado

Exploración guiada con ocho dimensiones y preguntas abiertas, editor libre y tres casos íntegramente ficticios contextualizados en América Latina. Declaración de mayoría de edad sin fecha de nacimiento ni verificación de identidad. Categorías abiertas y editables, figuras y símbolos de texto propios. Elementos con descripciones, preguntas y reflexiones. Cinco tipos de conexiones: apoyo, tensión, ambivalencia, reciprocidad y dependencia, con trazos/flechas y etiquetas. Ninguna característica gráfica se convierte en puntuación o interpretación psicológica.

Arrastrar elementos o el botón de creación al lienzo, selección, edición, eliminación, zoom, desplazamiento, ajuste y alternativas de teclado. Paneles adaptados a móvil. Filtros por dimensión que no eliminan información. Historial acotado para deshacer y rehacer. Hasta ocho versiones temporales explícitas, comparación gráfica y restauración sin alterar las versiones guardadas.

JSON editable con mapa y versiones, importación validada, PNG, PDF y SVG adicionales. Las exportaciones incluyen el mapa completo, independientemente del filtro. El anexo de descripciones, preguntas y reflexiones es configurable. Borrar completamente vacía mapa, versiones e historial; esa acción requiere confirmación y no se puede deshacer. Los archivos ya descargados no se eliminan del equipo.

## Privacidad y método

Contenido solo en memoria; no se transmite ni persiste automáticamente, no hay APIs de mapas, IA, analítica, localStorage, sessionStorage o IndexedDB. El aviso de navegación no sustituye guardar JSON. No se solicitan nombres reales ni domicilios. Los archivos pueden ser sensibles y deben conservarse de manera privada. No hay recopilación para investigación ni inferencias clínicas.

Las dimensiones, casos, preguntas y decisiones de interfaz son propuestas originales del prototipo. Los cinco antecedentes bibliográficos, su contribución y el alcance real de consulta se documentan en `lib/cartography/references.ts` y en la página pública. La ficha y resumen de Barragán-León y la ficha institucional del informe OMS fueron consultados; su revisión integral permanece pendiente. La copia consultada de Martín-Baró está alojada fuera de una institución; no se redistribuye. Las fuentes no validan esta aplicación.

Limitaciones: auto-declaración de mayoría de edad; sin colaboración o sincronización; disposición manual sin resolución automática de todos los cruces. No representa coordenadas geográficas. Un mapa individual no sustituye diálogo o investigación participativa. Máximo 150 elementos, 400 conexiones, 30 dimensiones, ocho momentos y 2 MB por archivo. PDF/PNG utilizan una imagen acotada a 4096 píxeles por lado y aproximadamente 8 MP; el PDF contiene el conjunto en una página A3, por lo que mapas extensos pueden requerir SVG para ampliación.

## Arquitectura y archivos

`lib/cartography/model.ts`: formato independiente, validación y versiones. `content.ts`: dimensiones y casos ficticios. `drawing.ts`: adaptación de interacción SVG y dibujo propio. `references.ts`: bibliografía comentada.

`components/cartography/project.tsx`: entrada; `editor.tsx`: coordinación; `properties.tsx`, `guided.tsx`, `versions.tsx`, `exports.tsx`: operaciones conectadas; `documentation.tsx`: marco público; `cartography.module.css`: estilos encapsulados. Se reutilizan Dubai, paleta, SiteHeader, SiteFooter, ResearchField y ProjectCard existentes.

`components/genogram/canvas.tsx` admite una presentación opcional; sin ella mantiene sus valores anteriores. `lib/genogram/history.ts` permite estados tipados distintos, con el mismo presupuesto de memoria. `lib/genogram/export.ts` expone el renderizado local de escenas y permite un nombre de descarga distinto. Los JSON de ambos proyectos son incompatibles deliberadamente: los datos de Cartografía nunca se exportan como parentescos de Genograma.

`lib/projects.ts` agrega Proyecto 07. Rutas dedicadas en `app/proyectos/cartografia-de-microrealidades`. No se alteran permisos, motores de evaluación, bases de datos, resultados ni PDF de MicroTalento.

## Verificación

Nueve pruebas unitarias nuevas y las quince de Genograma pasan juntas: formatos, referencias, límites, contenido seguro, aislamiento entre proyectos, versiones, eliminación/historial, filtros y exportación. TypeScript y compilación Next/Webpack correctos para esta implementación.

QA E2E ejecutado en Chrome escritorio, Chrome móvil 390×844 y WebKit móvil: acceso público sin cuenta; declaración de mayoría de edad; preguntas; nodos y cinco conexiones; filtros; dos versiones con comparación; JSON/PNG/PDF; importación inválida sin cambios y recuperación válida; dimensiones/símbolos; eliminación/deshacer/rehacer; teclado; borrado completo. Sin errores JavaScript en esos recorridos, desbordamiento horizontal, envíos con el marcador ficticio ni escrituras de almacenamiento. Solo datos sintéticos. No se probaron dispositivos móviles físicos ni lectores de pantalla reales.

`tests/cartography.test.mjs` y `scripts/verify-cartography-e2e.mjs` permiten reproducir las comprobaciones. El script exige localhost; requiere Playwright de QA y una compilación local iniciada en el puerto configurado mediante `CARTOGRAPHY_QA_URL`. No se añade Playwright como dependencia de producción.

## Evaluación futura y reversión

Pendientes: revisión completa de fuentes indicadas, co-diseño con colectivos diversos, estudios de comprensión, accesibilidad y riesgos de interpretación, con protocolo y revisión ética independientes antes de recopilar información. Sin afirmaciones de validez, confiabilidad o utilidad clínica.

Revertir el commit de Cartografía y sus extensiones compartidas restaura el estado anterior. No hay migraciones ni datos remotos que revertir. No activar investigación ni publicar en producción automáticamente.
