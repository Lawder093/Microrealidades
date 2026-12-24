# AEC — Informe de corrección 1.1.0

24 de diciembre de 2026. Rama `feature/psychometric-research-lab`, compartida con el Laboratorio. Esta corrección no se ha desplegado ni ejecutado sobre Supabase remoto.

## Resultado

El proyecto existente `/proyectos/acompanamiento-educativo-critico` ahora presenta una bienvenida breve y un único campo obligatorio: nombre completo. El visitante entra directamente a la primera lección sin Micro ID. Se eliminó la página de temario extenso y el bloqueo documental del flujo de participantes.

Se implementó el recorrido completo: bienvenida, seis lecciones comunes y 18 actividades, elección de comunidad, dos lecciones y ocho actividades de especialización, caso práctico, reflexión final y finalización personalizada. Las cuatro rutas están operativas y se pueden añadir especializaciones sin repetir el tronco. Cada actividad ofrece retroalimentación, reintentos, navegación y progreso; las cinco actividades de protección son requisito para avanzar. No se utilizan puntuaciones, clasificaciones ni temporizadores.

El nombre identifica el registro, no autentica. Cada participante recibe un UUID distinto; nombres iguales no mezclan información. La sesión remota utiliza un token aleatorio en cookie HttpOnly; solo su hash se guarda en la base. Los visitantes no tienen permisos de lectura directa sobre las tablas. Los endpoints públicos solo entregan el registro vinculado a su cookie, nunca uno seleccionado mediante nombre o UUID.

## Contenido y procedencia

El responsable autorizó expresamente crear un piloto nuevo a partir de los documentos disponibles. El HTML original no se localizó y no se afirma haberlo importado. Se elaboraron **50 actividades educativas reales y cuatro casos**, distintos del banco ficticio de QA anterior, mediante una adaptación de las siete fuentes institucionales y el manuscrito AEC.docx.

La procedencia está en `content/aec/AEC_Piloto_Adaptacion_Documental.md`, y los archivos consultados, números de páginas y huellas en `content/aec/source-manifest.json`. Cada lección, actividad y caso incluye referencias localizables. Las páginas se refieren al PDF, no necesariamente al folio impreso. No se distribuyen los libros íntegros. Los ejemplos son elaboración educativa propia y no se atribuyen como citas a Gerardo Martínez ni a otros autores.

La revisión institucional definitiva sigue pendiente, especialmente vigencia de las políticas de protección, denominaciones y diferencias de edades del Clan. Estas limitaciones se informan sin impedir el piloto. La finalización no certifica competencia ni autoriza trabajo con menores.

## Persistencia y edición

Cuando Supabase aún no está preparado, el curso conserva nombre, respuestas, módulos, posición y casos en el mismo navegador. Los borradores se guardan al escribir. Se informa claramente que esos datos no están en MicroAdmin y se permite descargar el registro. La comprobación de respuestas sigue necesitando conexión con el servidor; no es una aplicación offline completa.

Con las migraciones y una versión publicada, el servidor aplica el mismo motor formativo sobre el estado confirmado de la base. Los envíos usan idempotencia y revisión esperada para evitar duplicados y sobrescrituras. Las versiones publicadas son inmutables. Los registros locales se vinculan a la huella completa del banco y existe una instantánea archivada para conservar su calificación original.

En **MicroAdmin → Curso AEC** se editan lecciones, ejemplos, enunciados, opciones, claves, retroalimentaciones y referencias. Se guardan borradores y la administración principal publica nuevas versiones. El seguimiento muestra participantes, respuestas, módulos, comunidades, fechas y casos para revisión educativa. Se actualiza al entrar y mediante un control manual. Los permisos también se verifican en API y SQL; el editor no está disponible para visitantes ni usuarios normales.

## Pruebas realizadas

| Comprobación                     | Resultado                                                                                                                    |
| -------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| Regresión completa `npm test`    | Build Vinext completado; 194 pruebas aprobadas, cero fallos y cero omitidas                                                  |
| Compilación Next para producción | Aprobada con la antigua bandera del curso apagada                                                                            |
| TypeScript                       | Sin errores                                                                                                                  |
| ESLint                           | Cero errores; dos advertencias preexistentes fuera de AEC                                                                    |
| Chrome y WebKit                  | Ambos completaron el flujo sin cuenta, local y remoto, con participantes ficticios                                           |
| Contenido                        | 14 lecciones, 50 IDs únicos, cuatro casos y referencias validadas por esquema                                                |
| Seguridad                        | RLS, rechazo de lecturas públicas, acceso por UUID, escritura RPC anónima, CSRF y edición no autorizada                      |
| Integridad                       | Reintento después de perder la respuesta, nombres duplicados, conflicto de pestañas, reanudación y conservación de versiones |
| Interfaz                         | Bienvenida a 320/768/1440 px sin desbordamiento; lecciones y actividades móviles; Dubai servido localmente                   |
| Exportación                      | HTML imprimible y JSON; nombres escapados para evitar inyectar contenido ejecutable                                          |
| SQL de verificación              | Once tablas AEC con RLS; sin escrituras directas públicas                                                                    |

El recorrido de navegador completó las cuatro comunidades en modo local (50 actividades y cuatro casos) y una ruta completa en modo remoto (26 actividades y un caso). Verificó la recuperación del borrador, descargas, cookie HttpOnly/Secure, edición y publicación desde MicroAdmin, actualización de participantes y revisión de un caso. No se crearon cuentas para participantes. No hubo excepciones JavaScript.

Las pruebas de integración también verificaron que una versión nueva no cambia preguntas, respuestas o avance de participantes anteriores. La regresión heredada cubre los demás módulos, incluidos accesos, candidatos, evaluaciones y reportes. No se usaron datos reales.

## Archivos y alcance

Se conservó la ruta del AEC y se reutilizaron `SiteHeader`, `SiteFooter`, el sistema de Proyectos, `ResearchField`, Micro ID administrativo, los helpers Supabase y la auditoría existente. La interfaz participante está separada del editor y del motor puro de aprendizaje.

Cambios principales:

- `components/aec/`: curso por pasos, actividades reutilizadas, casos con borrador, editor y estilos aislados.
- `lib/aec/`: motor formativo, sesiones de aprendizaje, validación, exportación y acceso seguro al servidor.
- `app/api/aec/participante/route.ts` y `app/api/aec/editor/route.ts`: APIs pública de aprendizaje y privada administrativa.
- `app/proyectos/[slug]/page.tsx`: sustituye solo la presentación AEC; los demás proyectos conservan su artículo.
- `components/micro-admin.tsx` y `app/microhub/admin/page.tsx`: pestaña «Curso AEC» para la administración principal.
- `content/aec/`: piloto real, procedencia, manifiesto documental e instantánea histórica.
- `public/fonts/dubai/`: Regular, Medium y Bold existentes, sin modificar sus archivos; fuentes con alias AecDubai para no cambiar la tipografía de otros módulos. Se conserva el aviso de copyright y la procedencia de uso público descrita por [Monotype](https://enterprise.monotype.com/resources/case-studies/dubai).
- `next.config.ts`: incluye el contenido privado del AEC en las funciones del servidor; no lo sirve como carpeta pública.
- `supabase/migrations/202612240002_aec_guest_learning.sql`: cuatro tablas aditivas, RLS, concurrencia, límites de solicitudes y funciones administrativas.
- `supabase/setup/aec/01_verificar.sql`, `tests/aec-guest.test.mjs`, `scripts/aec/verify-browser.mjs` y documentación actualizada.

No se modificaron los motores, reactivos, baterías, resultados ni PDF de MicroTalento. No se añadieron dependencias. La lista exacta de archivos de la corrección acompaña la entrega.

## Activación, límites y reversión

El curso local funciona con el contenido incluido, sin ejecutar SQL. Para edición y seguimiento remotos, aplicar las migraciones AEC pendientes en el entorno correcto y publicar el piloto desde MicroAdmin, siguiendo `02-administracion-y-contenidos.md`. No se ejecutó esta activación en tu Supabase ni en producción.

El almacenamiento local no permite seguimiento central desde otros dispositivos y puede perderse al borrar datos del navegador. No existe fusión automática con registros remotos. La cookie remota dura 90 días; la conservación de registros requiere un procedimiento institucional y no se implementaron borrados automáticos. Las exportaciones formativas no son certificados.

WebKit local no equivale a una prueba en un iPhone físico. No se realizaron certificación WCAG, auditoría con lectores de pantalla reales ni pruebas de carga de cohortes grandes. La revisión definitiva de fuentes y procedimientos corresponde al equipo educativo.

La reversión conserva datos: volver al puntero de una versión revisada anterior o revertir solo el commit de esta corrección. No borrar tablas ni revertir el Laboratorio. Mantener las instantáneas locales publicadas para que sus registros antiguos puedan continuar con las claves originales.
