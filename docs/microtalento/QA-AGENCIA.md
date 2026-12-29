# MicroTalento — informe de implementación y QA

Entrega experimental del 29 de diciembre de 2026. Rama `feature/microlab`. No desplegada, sin SQL nuevo aplicado en Supabase y sin uso de datos reales. Alcance, activación, reversión y tareas restantes: [seguimiento técnico](ATS-SEGUIMIENTO.md).

## Resultado y alcance comprobado

La agencia está integrada en la vista existente de MicroTalento. Permite operar clientes, vacantes, levantamientos versionados, baterías reutilizables, postulaciones independientes, etapas, entrevistas, evidencias, referencias, presentaciones, documentos privados, contrataciones parciales y tareas. Incluye captación empresarial y una bolsa pública basada en condiciones expresamente autorizadas. Las herramientas anteriores siguen disponibles para sus profesionales.

Este checkpoint no completa todas las funciones del prompt maestro. La verificación externa de contacto, la importación revisada de candidatos, la vinculación explícita de identidades entre procesos, las jornadas de entrevistas, el flujo integral de reposición, el cotizador calculado y la analítica avanzada siguen pendientes. No se simularon esas capacidades.

## Pruebas ejecutadas

| Comprobación                                                       | Resultado                                                                            |
| ------------------------------------------------------------------ | ------------------------------------------------------------------------------------ |
| Suite completa `node --test --test-concurrency=4 tests/*.test.mjs` | 281 pruebas: 280 aprobadas, 0 fallidas, 1 omitida                                    |
| Casos ATS incluidos en esa suite                                   | 30 aprobados                                                                         |
| Chrome 1440 × 1000                                                 | Recorrido completo aprobado                                                          |
| Chrome móvil 390 × 844, táctil emulado                             | Recorrido completo aprobado                                                          |
| WebKit móvil 390 × 844, táctil emulado                             | Recorrido completo aprobado                                                          |
| Cuenta profesional sin rol ATS                                     | Herramientas anteriores conservadas; agencia oculta y URL restringida                |
| Cliente con rol limitado                                           | Áreas privadas y herramientas antiguas no asignadas ocultas; URL antigua restringida |
| Teclado                                                            | Apertura del tablero con foco y Enter en los tres recorridos                         |
| Desbordamiento y JavaScript                                        | Ningún desbordamiento del documento ni excepción JavaScript en los recorridos        |

La prueba omitida carga la rúbrica privada verificada. No se obtuvo esa rúbrica de producción para el QA. Las evaluaciones sintéticas utilizaron la infraestructura y fixture de desarrollo existentes; no se afirma haber certificado la configuración privada de Vercel ni la validez psicométrica de los instrumentos.

El registro de los navegadores, sin credenciales ni respuestas personales, está en [navegadores.json](qa-agencia/navegadores.json). Las imágenes muestran exclusivamente datos ficticios: [ATS en escritorio](qa-agencia/ats-escritorio.png), [ATS en WebKit móvil](qa-agencia/ats-movil-webkit.png) y [landing](qa-agencia/landing-escritorio.png).

## Escenarios de aceptación

**Levantamiento.** Cliente y vacante; datos de las nueve secciones validados y persistidos en SQL; borrador, idempotencia y conflicto de revisión; confirmación con referencia de evidencia ficticia; PDF descargado en navegador; una nueva revisión conserva las versiones y aplicaciones anteriores. El editor muestra una sección a la vez, diferencias y recuperación desde servidor. No se inventa una firma del cliente.

**Evaluaciones reutilizables.** Una plantilla de ocho pruebas se asignó a una vacante. Veinte candidatos ficticios utilizaron la misma liga, incluidos dos homónimos, con UUID, recuperación, sesión y reporte independientes. Los veinte completaron las ocho pruebas, con 234 respuestas cada uno. Un intento se interrumpió tras doce respuestas y continuó mediante recuperación privada, conservando el avance y sin reiniciar el tiempo. Se verificaron veinte resultados y rutas de PDF distintos.

**Aislamiento entre clientes.** Dos clientes del mismo espacio usan vacantes con el mismo título y la misma plantilla compartida. Sus candidatos, ligas, postulaciones y sesiones permanecen separados. Modificar identificadores, consultar directamente mediante JWT/RLS, usar la API de documentos o solicitar el PDF ajeno no concede acceso. La plantilla compartida contiene configuración, no expedientes.

**Reclutamiento masivo.** Otra vacante con veinte posiciones recibió veinte postulaciones sin psicometría. Avanzó mediante una decisión humana de presentación y una contratación parcial; quedan diecinueve posiciones. No se crearon sesiones de evaluación para ese proceso ni se exigieron puntuaciones. La presentación de una dupla incluye solo las dos postulaciones seleccionadas, aunque existan veinte.

**Operación especializada.** Se probaron la cédula STAR, evidencia de requisitos, referencias autorizadas, síntesis profesional editable, presentación grupal, auditoría y documentos operativos. Las pruebas no sustituyen una entrevista profesional ni acreditan la pertinencia de aplicar los ocho instrumentos juntos a cualquier puesto.

**Captación pública.** El formulario crea un prospecto una sola vez al reintentar. La confirmación solo aparece después del acuse. La bolsa y los slugs ocultan sueldo, dirección, identidad de empresa y contactos internos cuando no están autorizados, también en las respuestas de API. La postulación no exige Micro ID y puede operar sin evaluaciones.

**Permisos y documentos.** Se ensayaron defaults de privilegios permisivos de Supabase, las 16 tablas con RLS y ausencia de escritura directa de clientes. Se probaron roles de cliente y becario, rechazo de autoasignación, revocación de accesos, archivos con MIME inválido, acceso cruzado, entrega explícita, firma breve y vencimiento. Auth y el servicio externo de Storage se simulan; las reglas SQL son las migraciones reales del repositorio. Las URL previamente firmadas pueden seguir vigentes hasta terminar su plazo de 60 segundos.

**Conservación y regresión.** Se compararon filas completas de sesiones antes y después de cambios de perfil y permisos. No se recalificó el histórico. Al revocar un rol ATS se cierran también los accesos alternativos mediante tablas, rutas antiguas y PDF. Los usuarios profesionales anteriores sin rol limitado conservan sus registros originales. La suite incluye Micro ID, permisos individuales, publicaciones, AEC, investigación, Cerebro, Genograma, Cartografía, catálogo, evaluaciones y fichas de contacto.

## Correcciones resultantes de la revisión

- Comprobación de origen con la dirección pública del proxy, sin heredar el puerto interno de Next.
- Identificadores y nombres separados; reintentos de postulación no duplican sesiones.
- Permisos cruzados entre API nueva, tablas, rutas antiguas y almacenamiento de reportes.
- Clientes, becarios y comerciales limitados sin acceso indirecto a herramientas antiguas de evaluación; retirar el rol limitado tampoco las habilita automáticamente.
- Revocar el módulo/rol del responsable cierra la captación nueva sin borrar postulaciones existentes.
- Etiquetas de formulario distinguibles para tecnologías de asistencia y controles de publicación separados de los campos privados.
- Revisión de plantilla y perfil congeladas por proceso; errores de concurrencia conservan el borrador.
- El tablero enfoca una etapa con postulaciones, permite desplazamiento interno y conserva alternativas al arrastre.

## Compilación y verificaciones estáticas

La compilación de producción se verifica con Next y webpack, con la bandera ATS activada y configuración sintética. Las pruebas de regresión también verifican la conservación de las herramientas anteriores. La comprobación TypeScript se ejecuta después de compilar para evitar carreras sobre los tipos generados. Lint del repositorio no presenta errores; conserva dos advertencias anteriores en `microhub-access.tsx` y `super-battery-01.tsx` por navegación mediante location.assign. No se modificaron esos flujos para ocultar advertencias.

Durante el QA, iCloud retiró archivos del disco y creó un duplicado de tipos dentro de la caché `.next`. Se materializaron los archivos y se regeneró únicamente esa caché. El problema no se resolvió desactivando tipos ni modificando código de producción.

Comandos reproducibles desde el repositorio, con Node y las dependencias ya instaladas:

```sh
node --test --test-concurrency=4 tests/*.test.mjs
node node_modules/next/dist/bin/next build --webpack
node node_modules/typescript/bin/tsc --noEmit
node node_modules/eslint/bin/eslint.js . --ignore-pattern dist --ignore-pattern .next --ignore-pattern public/draco
node scripts/verify-ats-e2e.mjs
```

El último comando crea su propia base, gateway y servidor locales en los puertos 4913/4914 y los cierra al terminar. Requiere Playwright y Chrome/WebKit instalados. En este equipo se usó el runtime Playwright de ChatGPT y `PLAYWRIGHT_BROWSERS_PATH=/private/tmp/microrealidades-research-browsers`. `E2E_PLAYWRIGHT_MODULE` permite señalar otro módulo compatible y `E2E_OUTPUT` cambiar la carpeta de evidencia. No ejecutar dos procesos de Next sobre la misma caché al mismo tiempo.

## Límites y requisitos de activación

- Las seis migraciones son nuevas y siguen sin aplicar remotamente. Revisar orden/dependencias, respaldo y entorno antes de ejecutarlas. No se incluyeron en el instalador manual histórico.
- Deben configurarse un secreto ATS independiente, la bandera, el aviso/versiones y los roles. La activación requiere recompilar el entorno elegido.
- El contacto está declarado y marcado como no verificado. La recuperación acredita posesión del acceso; no se presenta como identificación civil ni como envío de correo/SMS realizado.
- Este QA comprueba funcionamiento del software, no fiabilidad psicométrica, validez predictiva, aptitud laboral ni cumplimiento jurídico integral. Los avisos, conservación y usos de instrumentos necesitan la revisión profesional correspondiente.
- No se usaron teléfonos físicos ni Edge instalado. Chrome y WebKit se ejecutaron en este equipo con emulación móvil y movimiento reducido. No se ejecutó una auditoría WCAG completa ni pruebas de carga distribuida.
- Los PDF operativos son independientes de los psicométricos, paginados y con caracteres españoles. Utilizan Helvetica/WinAnsi; no incluyen Dubai embebida ni soporte Unicode universal. La interfaz sí reutiliza Dubai. Los reportes psicométricos originales se conservan.
- Listas limitadas a 500 registros y métricas desde la base. Falta paginación por cursor para volúmenes mayores y analítica avanzada.
- No hay publicación social automática, facturación fiscal, cobros, scraping, correo masivo, IA ni decisiones automáticas de selección.

## Archivos de esta entrega

El siguiente inventario incluye el código, las seis migraciones, pruebas y evidencias. No incluye `.next`, secretos, bases ni respaldos personales.

- `AGENTS.md`
- `app/api/microtalento/ats/route.ts`
- `app/api/microtalento/documentos/route.ts`
- `app/api/microtalento/publico/route.ts`
- `app/microtalento/page.tsx`
- `app/microtalento/postular/[token]/page.tsx`
- `app/microtalento/vacantes/[slug]/page.tsx`
- `app/microtalento/vacantes/page.tsx`
- `components/ats/agenda.tsx`
- `components/ats/ats.module.css`
- `components/ats/client-editor.tsx`
- `components/ats/documents.tsx`
- `components/ats/fields.tsx`
- `components/ats/helpers.ts`
- `components/ats/panel-applications.tsx`
- `components/ats/panel-clients.tsx`
- `components/ats/panel-overview.tsx`
- `components/ats/panel-records.tsx`
- `components/ats/panel-team.tsx`
- `components/ats/panel-templates.tsx`
- `components/ats/panel-vacancies.tsx`
- `components/ats/profile-editor.tsx`
- `components/ats/public.tsx`
- `components/ats/use-workspace.ts`
- `components/ats/workspace.tsx`
- `components/microhub-workbench.tsx`
- `docs/microtalento/ATS-SEGUIMIENTO.md`
- `docs/microtalento/QA-AGENCIA.md`
- `docs/microtalento/qa-agencia/ats-escritorio.png`
- `docs/microtalento/qa-agencia/ats-movil-webkit.png`
- `docs/microtalento/qa-agencia/landing-escritorio.png`
- `docs/microtalento/qa-agencia/navegadores.json`
- `lib/ats/pdf.ts`
- `lib/ats/profile.ts`
- `lib/ats/records.ts`
- `lib/ats/schema.ts`
- `lib/ats/server.ts`
- `lib/microtalento-navigation.ts`
- `scripts/verify-ats-e2e.mjs`
- `supabase/migrations/202612300001_microtalento_ats_core.sql`
- `supabase/migrations/202612300002_microtalento_ats_workflows.sql`
- `supabase/migrations/202612300003_microtalento_ats_participation.sql`
- `supabase/migrations/202612300004_microtalento_ats_documents.sql`
- `supabase/migrations/202612300005_microtalento_ats_inspection.sql`
- `supabase/migrations/202612300006_microtalento_ats_legacy_scope.sql`
- `tests/ats-agency.test.mjs`
- `tests/ats-documents.test.mjs`
- `tests/ats-fixtures.mjs`
- `tests/ats-model.test.mjs`
- `tests/ats-security.test.mjs`
- `tests/ecosystem-gateway.mjs`
