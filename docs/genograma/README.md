# Genograma · versión experimental 0.1

Implementado el 26 de diciembre de 2026 exclusivamente en `feature/microlab`. Ruta pública: `/proyectos/genograma`, disponible desde Proyectos. No requiere cuenta. No hay migraciones, cambios de permisos, acceso a Supabase ni despliegue. Main conserva su estado previo.

## Uso y funcionalidades

Crear mi genograma abre un documento vacío. Pulsa o arrastra un círculo, cuadrado o rombo; todos los datos son opcionales. Selecciona personas para editarlas o añadir pareja, descendencia, figuras parentales y hermanos con ascendencia compartida explícita. Conectar personas permite registrar uniones, filiación biológica, adopción y crianza/tutela, sin deducir parentesco de nombres, edades o figuras. Una filiación puede tener hasta cuatro figuras parentales. Las uniones asociadas deben registrarse expresamente.

El modo avanzado añade siete vínculos afectivos, observaciones, acontecimientos y contexto. Volver al básico oculta esta capa sin eliminarla. La leyenda permanece disponible. Ninguna posición, forma o vínculo produce interpretaciones psicológicas.

El lienzo admite arrastre, zoom, desplazamiento, pellizco táctil, ajuste de vista y organización por generaciones. Tab recorre elementos; Enter abre propiedades; flechas mueven una persona; Mayús amplía el paso; Supr elimina con confirmación. En el fondo, flechas desplazan la vista, +/− amplían y Inicio encuadra. Deshacer y Rehacer conservan hasta 40 cambios y un presupuesto de memoria acotado. En móvil se alternan Personas y vínculos, Lienzo y Propiedades.

## Privacidad y archivos

El contenido solo vive en memoria. No se envía a APIs, Supabase, IA ni analítica; no hay autosave, localStorage, sessionStorage o IndexedDB. La navegación conserva únicamente un marcador técnico, sin contenido familiar, para proteger el botón Atrás. Cerrar o recargar descarta el trabajo. Los avisos de cierre dependen de las posibilidades del navegador y no sustituyen guardar el archivo.

Guardar JSON editable conserva personas, relaciones, notas y acontecimientos; Importar JSON permite continuar. Se comprueban formato y versión, límites, fechas, IDs únicos, referencias existentes, correspondencia entre unión y filiación, y ausencia de ciclos parentales. No se ejecutan datos importados. Un archivo inválido deja intacto el documento abierto.

SVG conserva vectores. PNG y PDF se generan íntegramente en el navegador; el PDF contiene una imagen del conjunto completo en una página A3. Todas las exportaciones visuales incluyen leyenda; los vínculos afectivos y el anexo de observaciones/contexto son configurables. Las notas están excluidas inicialmente de la imagen. Una exportación visual no reemplaza el JSON editable. La aplicación confirma el inicio de la descarga, no que el usuario haya conservado físicamente el archivo.

La interfaz y el lienzo usan Dubai local. Los SVG autónomos y las imágenes derivadas utilizan Arial/sans-serif para no solicitar fuentes externas durante la exportación; su apariencia tipográfica puede variar entre equipos.

Límites: 150 personas, 400 relaciones y 2 MB por JSON; coordenadas y campos acotados. PNG/PDF: máximo 4096 píxeles por lado y aproximadamente 8 megapíxeles. Diagramas extensos pueden resultar pequeños en PDF: utilizar SVG para ampliación. El trazado ortogonal no resuelve automáticamente todas las intersecciones; las posiciones son editables. No existen colaboración, sincronización, almacenamiento remoto ni autenticación del archivo exportado.

## Arquitectura y archivos

- `lib/projects.ts`: una entrada aditiva; reutiliza `ProjectCard` sin modificarlo.
- `app/proyectos/genograma/page.tsx`: ruta pública, metadata, SiteHeader y SiteFooter actuales.
- `components/genogram/project.tsx`: introducción y ejemplo ficticio.
- `components/genogram/editor.tsx`: coordinación del editor e historial en memoria.
- `canvas.tsx`, `drawing.tsx`: interacción SVG y dibujo compartido.
- `person-panel.tsx`, `relation-panel.tsx`, `export-panel.tsx`, `legend.tsx`: propiedades, archivos y simbología.
- `use-leave-guard.ts`: avisos de abandono y protección de la navegación.
- `genogram.module.css`: estilos encapsulados y recursos Dubai ya existentes; conserva su NOTICE y no añade una licencia tipográfica nueva.
- `lib/genogram/model.ts`, `operations.ts`, `history.ts`: modelo validado, integridad y operaciones reversibles.
- `geometry.ts`, `drawing.ts`, `export.ts`, `pdf.ts`: geometría, primitivas SVG y exportaciones locales sin dependencias añadidas.
- `example.ts`, `references.ts`: ejemplo ficticio y fuentes.
- `tests/genogram.test.mjs`, `scripts/verify-genogram-e2e.mjs`: verificación reproducible.

Modelo: documento versionado con personas y tres tipos diferenciados de relaciones (`partnership`, `parentage`, `emotional`). Los futuros ecomapas podrán utilizar las primitivas de dibujo y exportación sin convertir parentescos en relaciones territoriales ni alterar este formato.

## Fuentes y decisiones

McGoldrick, M., Gerson, R. y Petry, S. (2008). *Genograms: Assessment and Intervention*, 3.ª ed., Norton. ISBN 9780393705096. [Registro NLM](https://www.ncbi.nlm.nih.gov/nlmcatalog/101297310).

Bennett y colaboradores (2022). *Practice resource-focused revision: Standardized pedigree nomenclature update centered on sex and gender inclusivity*. [DOI 10.1002/jgc4.1621](https://doi.org/10.1002/jgc4.1621).

Se documentan las figuras tradicionales y la separación entre sexo/género y representación. Los patrones afectivos y la posibilidad de elegir figuras constituyen adaptaciones educativas identificadas, sin reclamar una notación universal o validación clínica. No se reproducen libros ni se incorporan recursos gráficos externos.

## Verificación realizada

- Línea base: 193 pruebas aprobadas, ninguna fallida y una omitida.
- Con Genograma: `npm test` completa compilación Vinext y 209 pruebas: **208 aprobadas, 0 fallidas, 1 omitida**. La omitida depende de la rúbrica privada verificada ausente en este checkout; no se modificó el motor de calificación.
- TypeScript: sin errores. Next.js con `next build --webpack`: compilación correcta. Turbopack no resuelve el enlace a node_modules compartido de este equipo; no se cambió la configuración del proyecto por esa particularidad local.
- Chrome: escritorio y móvil 390×844. WebKit: escritorio y móvil. Las cuatro variantes completaron creación, edición, adopción con unión explícita, siete vínculos afectivos, cambio de modos, teclado, zoom, arrastre/soltar, eliminación y recuperación, organización, importación válida e inválida, exportaciones y protección de navegación.
- Pellizco comprobado con entradas táctiles CDP en Chrome móvil; las demás variantes verifican controles y navegación. Sin pruebas en dispositivos iOS/Android físicos.
- Se verificaron ausencia de envíos con el marcador de datos ficticios y ausencia de escrituras de almacenamiento. No se accedió a cuentas o datos reales.
- PDF inspeccionado con pypdf y renderizado localmente: una página A3, imagen incrustada y leyenda completa. PNG y SVG reales descargados; JSON recupera el documento sin pérdidas.
- Firefox local quedó bloqueado al iniciar su proceso; se detuvo y **no se declara validado**.

El script E2E abre también Proyectos, AEC, MicroHub, Microtalento y Publicaciones en páginas separadas, esperando a que termine la carga. La regresión automatizada incluye sus controles existentes. No se realizaron aplicaciones reales ni consultas a producción.

## Reproducción y reversión

Con Node compatible y dependencias existentes: `npm test`, `npm run lint`, `npx tsc --noEmit`, `npx next build --webpack`. Para navegador, iniciar `npx next start --hostname 127.0.0.1 --port 4906` después de compilar y ejecutar el script E2E con `PLAYWRIGHT_MODULE` apuntando a Playwright instalado para QA, `CHROME_PATH` si corresponde y `PLAYWRIGHT_BROWSERS_PATH` para WebKit. Los artefactos contienen exclusivamente datos ficticios y se escriben fuera de Git.

La reversión consiste en revertir el commit de Genograma: sus archivos y la entrada del catálogo. No hay cambios de infraestructura, permisos o base de datos que revertir. No publicar esta rama automáticamente.
