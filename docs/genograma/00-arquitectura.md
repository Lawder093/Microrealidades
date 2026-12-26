# Genograma — auditoría y arquitectura experimental

26-12-2026. Repositorio Lawder093/Microrealidades. Trabajo exclusivo en feature/microlab. La rama partía de 63be53f y se avanzó directamente hasta 2210838, que ya contenía Laboratorio y AEC. No se fusionó, modificó ni desplegó main.

Se inspeccionaron Next/React/TypeScript, catálogo lib/projects.ts, ProjectCard, navegación, footer, estilos, Micro ID, Supabase y pruebas. No existen instrucciones AGENTS.md aplicables ni un editor de genogramas previo. Se reutilizan los tokens institucionales y los archivos Dubai existentes. No se requieren servicios, credenciales, tablas ni migraciones.

La nueva ruta /proyectos/genograma será pública y utilizará el catálogo y ProjectCard actuales. Arquitectura: modelo validado y lógica de relaciones en lib/genogram; geometría y primitivas SVG compartidas por lienzo y exportación; componentes separados para editor, lienzo, propiedades, herramientas, leyenda y exportación. Estado e historial únicamente en memoria. Sin localStorage, IndexedDB, autosave, APIs, Supabase, IA ni analítica de datos familiares.

Las relaciones de pareja, filiación/crianza y vínculos afectivos se almacenan por separado. No se deducen género, biología ni parentesco por la figura o la edad. Se soportan datos opcionales, seudónimos y representaciones sin información personal. La simbología tradicional se documenta y las adaptaciones inclusivas o afectivas propias se identifican; no se presenta como notación clínica universal ni como diagnóstico.

Exportación local: SVG vectorial, PNG y PDF con diagrama completo y leyenda; JSON editable validado y versionado. El PDF descargable incorpora una imagen del diagrama; SVG conserva el vector para documentos grandes. Los límites de resolución se informarán. La importación rechazará referencias inválidas, ciclos parentales, IDs repetidos, propiedades no admitidas y archivos excesivos. No se ejecuta contenido del archivo.

Pruebas: regresión inicial; unidades de validación, relaciones, historial, geometría y exportación; recorrido real con Playwright en Chrome y WebKit, móvil/escritorio/táctil/teclado, importación/exportación y bloqueo de navegación con cambios. Se verificarán ausencia de envíos de datos familiares y de almacenamiento automático, y compilaciones disponibles.

Reversión: revertir únicamente los archivos del proyecto y su entrada de catálogo. No hay cambios de base de datos ni datos remotos que revertir.
