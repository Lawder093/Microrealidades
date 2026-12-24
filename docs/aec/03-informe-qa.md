> Etapa histórica inicial. La corrección actual está documentada en [04-correccion-curso-piloto.md](04-correccion-curso-piloto.md) y [02-administracion-y-contenidos.md](02-administracion-y-contenidos.md). El piloto actual permite participar sin cuenta y utiliza la adaptación documental autorizada.

# Informe técnico y QA — AEC

24 de diciembre de 2026 · `feature/psychometric-research-lab`. Alcance: extensión del proyecto institucional 01. No hay push, despliegue ni migraciones remotas. El Laboratorio previo quedó guardado por separado en `f0fce7b`.

## Resultado y funcionalidades

Se conservó la ruta `/proyectos/acompanamiento-educativo-critico`, su presentación, navegación, logotipo, estado e integración con Proyectos. Se añadió bienvenida, propósito, duración, temario y fuentes, con aviso de preparación documental. No se creó otra página AEC.

Se implementó el motor formativo para seis módulos comunes y cuatro especializaciones de dos módulos, progreso confirmado, retroalimentación con citas, reintentos, reanudación, bloqueo de prerrequisitos, reflexión y autoevaluación por comunidad. El participante puede continuar otras especializaciones sin repetir los contenidos comunes de su versión. No hay cronómetros, clasificaciones, diagnósticos ni certificación CCEP.

Micro ID autentica a participantes y responsables. Supabase conserva versiones, inscripciones, intentos, comprensión y revisiones de casos. Los controles SQL impiden saltar la protección de NNA, modificar el propio avance, acceder a registros ajenos o elevar permisos. Los reintentos son idempotentes; las escrituras bloquean la inscripción y las entregas de casos usan revisión esperada para detectar conflictos.

La coordinación consulta participantes, comunidad, avances y fechas, asigna comunidad y revisa casos. La revisión solo tiene facultades educativas. El administrador existente conserva el control de activación y permisos. Todo aparece dentro del proyecto, sin panel administrativo global nuevo.

## Qué se comprobó

| Verificación                       | Resultado                                                                                                            |
| ---------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| Estado inicial heredado            | 177 pruebas aprobadas antes de intervenir AEC                                                                        |
| `npm test`                         | Build Vinext completado; 185 pruebas aprobadas, cero fallos, cero omitidas                                           |
| Pruebas específicas finales de AEC | 8 aprobadas, incluidos importador seguro, RLS, versiones, casos y bloqueo antes de la quinta actividad de protección |
| `npx next build`                   | Compilación para producción completada                                                                               |
| `npx tsc --noEmit`                 | Sin errores                                                                                                          |
| `npm run lint`                     | Cero errores; dos advertencias preexistentes en MicroHub/MicroTalento sobre `window.location.assign`                 |
| Chrome 159, Playwright local       | Flujo completo aprobado con banco ficticio                                                                           |
| WebKit 26, Playwright local        | Mismo flujo completo aprobado con banco ficticio                                                                     |
| Responsive                         | 320, 768 y 1440 px, sin desbordamiento horizontal; controles de módulos sin superposición                            |
| Importación                        | No ejecuta scripts del HTML, conserva SHA-256 de bytes, rechaza formato incompatible y no sobrescribe la salida      |
| Git                                | Diferencia existente limitada a tres líneas aditivas en la página del proyecto; archivos nuevos aislados en AEC      |

Tras las últimas mejoras de auditoría y recuperación se repitieron las ocho pruebas de AEC, la compilación Next, tipos, lint y ambos recorridos de navegador. La regresión completa de 185 también cubre candidatos, baterías, calificación, enlaces, reportes, accesos y Laboratorio mediante las suites existentes; no usa registros de producción.

### Recorrido de navegador

1. Abre el proyecto AEC existente; sin contenido aprobado no permite inscribirse.
2. Un administrador ficticio registra y activa una versión enteramente sintética en la base local aislada.
3. Un usuario normal ficticio comienza, recibe retroalimentación amable al equivocarse y completa 18 actividades.
4. Interrumpe la conexión después de guardar y antes de refrescar el registro; el reintento recupera el avance sin duplicar el intento.
5. Recarga la página y abre el siguiente módulo pendiente con el avance conservado.
6. Completa Ronda, Manada, Tropa y Clan: 50 actividades únicas y cuatro casos, sin repetir el tronco común.
7. Comprueba que cancelar la salida de una reflexión sin enviar conserva su texto.
8. Exporta el registro y verifica comprensión, casos, versión y naturaleza no certificatoria.
9. Revisa un caso desde el seguimiento autorizado del responsable.
10. Comprueba tamaños responsivos, nombres accesibles de los controles, ausencia de excepciones JavaScript y que otro proyecto no recibe la extensión AEC.

Las pruebas de API/PostgreSQL también rechazan escritura directa de comprensión, consulta de inscripciones ajenas, consulta de claves por participantes, acceso al panel por usuarios normales, activación sin fuente, revisión sin permiso, saltos de protección y modificación de versiones históricas. Una versión nueva conserva la comprensión y versión anteriores del participante. La exportación propia sigue disponible con la bandera del servidor apagada.

## Límites de la verificación

**No se validó el curso educativo original:** el archivo HTML requerido no está disponible. Los 50 reactivos y cuatro casos de QA son ficticios; prueban el funcionamiento del motor, no la corrección pedagógica de contenidos reales ni una competencia profesional.

Se usó PostgreSQL/PGlite con las migraciones y RLS reales y una pasarela local de Auth/Storage simulada. La app Next se ejecutó compilada para producción, pero no se probó contra Supabase remoto ni Vercel. El funcionamiento del proveedor de autenticación real, configuración del entorno y políticas en la base elegida requieren una prueba posterior autorizada.

WebKit local no equivale a Safari en un iPhone físico. No se ejecutó AEC en Firefox ni Edge, ni una auditoría con lectores de pantalla reales o certificación WCAG. Los controles usan etiquetas, fieldsets, foco visible, botones de ordenamiento y estados textuales; no se promete accesibilidad certificada. No hay animaciones del curso y se respeta movimiento reducido.

No se guardan borradores de reflexión en almacenamiento local. Un cierre forzado puede perder texto no enviado; las advertencias no garantizan evitarlo. El registro confirmado reside en base de datos. La pantalla y exportación formativa incluyen los 250 intentos más recientes, toda la comprensión y todos los casos del registro; el historial completo permanece en las tablas.

## Archivos creados y modificados

Modificado:

- `app/proyectos/[slug]/page.tsx`: dos imports y montaje condicional, preservando el artículo existente y demás proyectos.

Creados:

- `components/aec/course.tsx`: presentación, aprendizaje, casos, seguimiento y responsables.
- `components/aec/activity.tsx`: cuatro formatos de actividad sin claves del curso.
- `components/aec/aec.module.css`: estilos aislados, responsive, foco y paleta existente.
- `lib/aec/program.ts`: programa solicitado, comunidades, distribución y fuentes pendientes.
- `lib/aec/schema.ts`: validación estricta, versiones y DTO sin claves.
- `lib/aec/server.ts`: banderas, identidad, RPC autenticadas, validación de tamaño y cabeceras privadas.
- `lib/aec/types.ts`: contratos de estados privados y seguimiento.
- `app/api/aec/route.ts`: disponibilidad, estado, exportación, seguimiento y comandos autorizados.
- `supabase/migrations/202612240001_aec_induction.sql`: siete tablas, RLS, funciones, idempotencia, inmutabilidad y auditoría.
- `supabase/setup/aec/01_verificar.sql`: comprobaciones de solo lectura.
- `scripts/aec/import-prototype.mjs`: extracción literal segura y huella del original.
- `scripts/aec/publish-course.mjs`: publicación manual con autorización y revisión, sin activación automática.
- `scripts/aec/verify-browser.mjs`: recorrido sintético reproducible en navegador.
- `tests/aec-fixtures.mjs`: banco enteramente ficticio, exclusivo de pruebas.
- `tests/aec-api.test.mjs`: integración SQL/API, permisos y conservación de registros.
- `tests/aec-import.test.mjs`: seguridad y trazabilidad de la importación.
- `docs/aec/README.md`, `00-auditoria-y-arquitectura.md`, `01-expediente.md`, `02-administracion-y-contenidos.md` y este informe.

Componentes reutilizados sin modificación: `SiteHeader`, `SiteFooter`, `useMicrohubAuth`, `authFetch`, `identityUser`, `supabaseRest`, `ResearchField` (componente puro de etiqueta accesible), `micro_audit` y tokens de color. AEC no importa motores de calificación ni datos de candidatos del Laboratorio o MicroTalento.

## Reproducción del QA de navegador

Requiere Playwright y los navegadores disponibles en el equipo. No añade dependencias al proyecto. El script permite configurar `E2E_PLAYWRIGHT_MODULE`, `PLAYWRIGHT_BROWSERS_PATH`, `E2E_BROWSER` y `E2E_OUTPUT`; en este equipo toma Playwright de la instalación de ChatGPT y Chrome del sistema. WebKit se instaló previamente para QA del Laboratorio.

Compilar primero con **valores ficticios** que coincidan con la pasarela TLS local:

```sh
NEXT_PUBLIC_SUPABASE_URL=https://127.0.0.1:4881 \
SUPABASE_URL=https://127.0.0.1:4881 \
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=qa-public-key \
SUPABASE_SECRET_KEY=qa-service-key-never-production \
AEC_COURSE_ENABLED=true npx next build
```

Después ejecutar secuencialmente, ya que comparten puertos locales:

```sh
E2E_BROWSER=chromium E2E_OUTPUT=/private/tmp/aec-chrome node scripts/aec/verify-browser.mjs
PLAYWRIGHT_BROWSERS_PATH=/private/tmp/microrealidades-research-browsers \
E2E_BROWSER=webkit E2E_OUTPUT=/private/tmp/aec-webkit node scripts/aec/verify-browser.mjs
```

La prueba crea su PostgreSQL local, pasarela y certificados temporales de localhost, usa datos ficticios y cierra servidores al terminar. Guarda capturas, resultado JSON y log de Next. No distribuir las claves privadas de los certificados temporales; no se incluyeron en la carpeta de entrega. No usar esta compilación de QA para desplegar.

## Revisión institucional y activación pendientes

Antes del primer grupo real se necesita el prototipo original, cotejo documental, aprobación educativa y de protección, derechos de distribución, edades y procedimiento de conservación/rectificación/eliminación de registros. Incorporar Dubai solo con recursos autorizados. Luego probar la migración y la autenticación contra un Supabase experimental separado, realizar una revisión en teléfonos físicos y con tecnologías de asistencia, y autorizar un pilotaje educativo supervisado.

La activación y reversión están documentadas en `02-administracion-y-contenidos.md`. Revertir desactivando ambas banderas, conservando registros; no borrar tablas ni revertir el Laboratorio. El curso real permanece bloqueado por defecto.
