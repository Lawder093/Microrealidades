> Etapa histórica inicial. La corrección actual está documentada en [04-correccion-curso-piloto.md](04-correccion-curso-piloto.md) y [02-administracion-y-contenidos.md](02-administracion-y-contenidos.md). El piloto actual permite participar sin cuenta y utiliza la adaptación documental autorizada.

# Expediente AEC · Proyecto 01

Versión técnica inicial: 1.0.0. Estado: **experimental, en preparación documental**. Fecha: 24 de diciembre de 2026. No equivale a aprobación institucional del curso. No existe una plantilla institucional de expedientes en el checkout; este documento organiza las secciones solicitadas y queda sujeto a revisión.

## Conceptualización y población

El Acompañamiento Educativo Crítico propone comprender y acompañar procesos educativos desde las realidades, vínculos y comunidades donde ocurren. La inducción se dirige inicialmente a personas adultas que se incorporan mediante servicio social, prácticas profesionales o colaboración a Centros de Desarrollo Escultista. No crea un producto comercial ni un expediente psicológico. No registra información de menores.

El texto institucional anterior del proyecto 01 permanece intacto. Se añade el concepto «Aprender a acompañar, construir en comunidad», el propósito de la inducción, duración estimada, ruta, acceso mediante Micro ID y fuentes. La conclusión no acredita competencia profesional, no sustituye requisitos de ingreso y no autoriza por sí sola el trabajo con NNA.

## Arquitectura pedagógica

| Etapa           | Distribución                                                                            | Duración estimada |
| --------------- | --------------------------------------------------------------------------------------- | ----------------- |
| Tronco común    | Historia 3; pedagogía 3; comunalidad 3; organización 2; protección 5; servicio social 2 | 35–40 minutos     |
| Especialización | Ronda, Manada, Tropa o Clan; dos módulos de cuatro reactivos y un caso por comunidad    | 20–25 minutos     |
| Primera ruta    | 18 + 8 reactivos y un caso integrador                                                   | 55–65 minutos     |

El programa de temas procede de la solicitud del responsable, no de libros que se hayan consultado íntegramente. Los rangos 3–6, 7–11, 12–17 y 17–21 son orientativos y configurables por versión. Las discrepancias documentales requieren decisión del CDE.

El motor admite opción única, selección múltiple, asociación y ordenamiento accesible mediante botones. Los casos integran reflexión escrita y autoevaluación, con revisión humana. Cada módulo exige objetivo, contenido clasificado, citas, actividades y retroalimentación. El motor comprueba todas las actividades comunes antes de las especializaciones y el orden de módulos, incluidas las cinco actividades de protección. Permite reintentos sin penalización. Las especializaciones adicionales conservan el tronco común comprendido en la misma versión.

## Fundamentación y procedencia

Se consultó `Anteproyecto_AEC_Registro.docx`, localizado en Descargas, como contexto de la propuesta de investigación del AEC. No se distribuye el documento ni se presentan sus hipótesis como resultados comprobados. Tampoco sustituye el prototipo requerido.

Fuentes indicadas para el futuro cotejo:

1. Martínez Hernández y Wild — Guía Operativa para Grupos Escultistas Comunales.
2. Martínez Hernández, Ramírez, Contreras, Aluci y Chantez — Guía de Progresión para Maestres Educadores.
3. Martínez Hernández — Guía para el Educador Aprendiz de la Comunidad de Tropa.
4. Manual de Tercera Clase de Tropa.
5. Reglamento de la CCEP.
6. Políticas de Protección a Menores de la CCEP.
7. Uniforme de las Comunidades Educativas de la CCEP.

Sus ediciones, páginas, disponibilidad, derechos y correspondencia con cada actividad están pendientes. No se inventaron fechas, enlaces, ISBN ni citas. El importador requiere localizadores verificables y confirmación de derechos antes de registrar una versión. Distingue contenido documentado, normativa institucional, ejemplos propios y propuestas del AEC; no atribuye estas últimas a Gerardo Martínez ni a otros autores.

## Identidad visual y recursos

Se reutilizan los tokens rosa `#DD316D`, azul `#25749C`, amarillo `#F4B827`, tinta `#101114`, papel `#F1EFE8` y blanco `#FAFAFA`. Coinciden con el manual solicitado. Azul para acciones, rosa como acento y amarillo para orientaciones, sin nuevos logotipos ni glassmorphism. Se mantienen `SiteHeader`, `SiteFooter` y el contenido del catálogo de Proyectos.

No se encontraron archivos ni licencia de Dubai. El CSS modular declara Dubai con pesos regular, medium y bold, seguido de Arial/Helvetica. Por ahora se verá el fallback salvo que el dispositivo tenga Dubai. No se descargó ni distribuyó una fuente sin licencia y no se cambió la tipografía global. Queda pendiente incorporar recursos autorizados.

## Arquitectura e integridad

- Programa, esquema y DTO público separados de la interfaz; las claves y retroalimentaciones se resuelven en PostgreSQL.
- API AEC reutiliza Micro ID y su JWT. No hay cuentas nuevas ni dependencia comercial de MicroHub.
- Siete tablas `micro_aec_*` con RLS y escrituras exclusivamente mediante comandos autorizados.
- Versiones publicadas, intentos y comprensión son inmutables. Las reflexiones generan revisiones sucesivas, no reemplazan envíos anteriores.
- Unicidad de inscripción por persona/versión; claves de idempotencia y bloqueo de inscripción para escrituras concurrentes. Los conflictos se devuelven al usuario, sin descartar silenciosamente un envío.
- Coordinación y revisión acotadas al proyecto; ningún permiso AEC concede permisos de psicometría, MicroTalento o administración global.
- Auditoría reutiliza `micro_audit`, registrando identificadores de operación; no copia reflexiones ni respuestas a logs técnicos.
- El estado sin enviar vive únicamente en memoria; las reflexiones avisan antes de abandonar o cambiar de módulo. No se promete recuperación de texto no enviado después de cerrar el navegador.

## Decisiones y límites

El esquema exige exactamente 14 módulos, 50 reactivos únicos y cuatro casos. Es la estructura inicial del curso solicitado, no un constructor universal de cursos. Los cambios de contenido requieren una nueva versión; las personas inscritas siguen vinculadas a la versión anterior. No hay equivalencias automáticas entre versiones ni migraciones de avance.

Se guarda el historial íntegro de intentos en base de datos; la pantalla y el JSON formativo muestran los 250 más recientes. La exportación incluye toda la comprensión confirmada y todos los casos del registro seleccionado. No es una exportación administrativa masiva ni una certificación.

No hay emisión de certificados, notificaciones, integración con listas externas de CCEP ni distribución de libros. Los registros pueden contener datos de personas adultas y deben tener un plazo de conservación institucional antes de un pilotaje real. No se implementó borrado automático; la inmutabilidad requiere un procedimiento autorizado de conservación, rectificación y eliminación antes de operar con participantes reales.

## Historial

- Se auditó y guardó el estado previo del Laboratorio en `f0fce7b`, rama experimental compartida.
- Se extendió exclusivamente el proyecto 01 con curso y seguimiento AEC.
- Se probó un banco sintético de 50 actividades y cuatro casos; no se publica como contenido real.
- Pendientes: fuente HTML original, revisión de las siete fuentes, derechos, protección institucional, edades, licencia tipográfica, retención y aprobación del responsable educativo.
