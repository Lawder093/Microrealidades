# MicroTalento — seguimiento de agencia y ATS

## Control de entrega

Desarrollo local en `feature/microlab`, iniciado desde `de591ff56be6d56ac6d4bafef85b32b3fff65b21`. La publicación anterior sigue fijada a ese commit; esta ampliación **no está incluida en aquella autorización de producción**. Main permanece en `f92c968abf0c7131b86cdccd0f77d9fa08d1bb70`. No se ha aplicado el SQL nuevo en Supabase, modificado candidatos reales, ejecutado limpieza ni desplegado esta ampliación.

Fecha de revisión: 29 de diciembre de 2026. Este documento separa el funcionamiento comprobado de las ampliaciones pendientes. No declara finalizado todo el prompt maestro.

## Auditoría y decisiones

Se revisaron README, documentos del ecosistema, navegación, permisos individuales, conservación de candidaturas, Supabase REST, sesiones, calificación, generación de reportes y pruebas existentes. No había AGENTS.md inicialmente; Next.js lo generó durante la ejecución local. Se leyeron sus instrucciones y la documentación instalada de Route Handlers, Request y headers.

El repositorio utiliza Next.js 16.5.3, React 19, TypeScript estricto, Zod y Supabase. Conserva además el starter Vinext y sus scripts. Vercel usa Next mediante `vercel.json`; no se sustituyó el stack ni se agregaron dependencias. La compilación local usa webpack porque node_modules es un enlace al runtime compartido y Turbopack rechaza ese enlace en este entorno.

Micro ID, organizaciones, espacios, asignación de módulos y herramientas, autenticación y componentes globales siguen siendo la base. La agencia es una sección adicional de MicroTalento, protegida por una bandera y roles explícitos. Los usuarios con licencia anterior y sin rol ATS conservan sus herramientas anteriores y no reciben acceso a la agencia automáticamente.

Las entidades de cliente, vacante, perfil, persona y postulación están separadas. Ningún nombre es una clave única. Dos registros homónimos permanecen independientes. Una misma persona puede postularse en distintos procesos sin mezclar resultados; por ahora no se fusionan automáticamente identidades ni se presume que coincidir en nombre/contacto acredita que son la misma persona.

Las tablas históricas de evaluaciones permanecen en su lugar. El ATS crea baterías congeladas para nuevos procesos e integra el motor vigente mediante adaptadores. No se alteraron reactivos, algoritmos, pesos, interpretaciones, respuestas, identificadores ni reportes históricos. Los informes experimentales no son decisiones automáticas de contratación ni diagnósticos.

## Estado por fase

### Fase 0: diagnóstico y protección

- [x] Auditoría, identificación de dependencias y delimitación respecto de la publicación anterior.
- [x] Bandera apagada por defecto, desarrollo sintético y ausencia de mutaciones remotas.
- [x] Separación entre permisos del módulo, del rol ATS y del cliente.
- [x] Conservación verificada de filas históricas en pruebas locales de regresión.

### Fase 1: núcleo operativo

- [x] CRM de clientes/prospectos, estados comerciales, búsqueda, varios contactos y edición del expediente.
- [x] Vacantes con varias posiciones, prioridad, modalidad, ubicación, fecha objetivo y estados.
- [x] Etapas del proceso configurables, conservando etapas que ya contienen postulaciones.
- [x] Levantamiento en nueve secciones, condiciones, listas ordenables y campos condicionales.
- [x] Autoguardado serializado, guardado manual, reintentos idempotentes y conflictos de revisión sin sobrescritura.
- [x] Confirmación recibida con canal/fecha/referencia, diferencias y versiones inmutables.
- [x] PDF operativo, impresión, recuperación del borrador del servidor y descarga de versiones en JSON.
- [x] Plantillas privadas de perfiles y baterías; duplicación, orden, pruebas opcionales, archivo y nuevas revisiones.
- [x] Batería fija por vacante sin cambiar aplicaciones ya creadas.
- [x] Liga reutilizable opaca, activación/desactivación, regeneración, vencimiento y recuperación de la liga autorizada.
- [x] Veinte candidatos sintéticos por la misma liga, incluidos homónimos, con sesiones/resultados/PDF independientes.
- [x] Recuperación privada de la postulación y enlace con la cookie de continuidad del motor existente.
- [x] Restricciones de servidor, SQL transaccional, RLS y almacenamiento privado.
- [ ] Verificación externa de contacto/identidad: requiere proveedor y configuración aprobados. El contacto actual es **declarado, no verificado**.
- [ ] Importación CSV autorizada con revisión previa de duplicidades y consentimiento por lote.
- [ ] Vinculación explícita de una persona ya registrada con otra postulación, con revisión de finalidad y autorización.

### Fase 2: operación de reclutamiento

- [x] Tabla y Kanban, movimientos humanos, bitácora, búsqueda por nombre/UUID y movimientos masivos revisados.
- [x] Expediente por postulación, contacto, estado y reporte de evaluación recibido.
- [x] Cédula de entrevista con STAR, contexto de transiciones, evidencia, valoración descriptiva y recomendación humana.
- [x] Generación de cédula base a partir de requisitos/competencias confirmados.
- [x] Matriz de requisitos mediante registros de evidencia, sin índice automático de idoneidad.
- [x] Referencias laborales con constancia de autorización obligatoria.
- [x] Presentaciones individuales/grupales con instantánea de candidaturas del mismo cliente/proceso; PDF y entrega explícita al cliente.
- [x] Edición y duplicación de registros; una edición retira su entrega al cliente y conserva la revisión anterior en la bitácora.
- [x] Documentos privados, carga limitada, comprobación de tipo/contenido y URL firmada durante 60 segundos.
- [x] Consulta de documentos expresamente compartidos con el cliente autorizado.
- [x] Contrataciones parciales, posiciones pendientes, condiciones de garantía y estados de seguimiento.
- [x] Actividades con responsable, evidencia y calendario/lista; becarios limitados a sus tareas.
- [ ] Jornadas masivas de entrevista/asistencia y edición avanzada de etapas/responsables por tipo de proceso.
- [ ] Plantillas visuales de entrevistas independientes del perfil y comparación estructurada de evidencias entre candidatos.
- [ ] Flujo completo de reposición con nueva requisición, aprobaciones y seguimiento enlazado. El modelo admite `replacement_for`, pero no se considera terminado ese flujo.

### Fase 3: vistas públicas

- [x] Landing en la ruta existente, servicios, seis etapas, Te orientamos y condiciones del servicio con sus límites.
- [x] Formulario breve que crea un prospecto real solo después del acuse de base de datos.
- [x] Bolsa con búsqueda/filtros y páginas de vacantes vigentes y autorizadas.
- [x] Proyección positiva de datos públicos: el sueldo, empresa, dirección y condiciones opcionales solo salen del servidor si están autorizados.
- [x] Postulación sin Micro ID, minimización de datos, declaración de mayoría de edad y aviso versionado.
- [x] Evaluaciones opcionales: el reclutamiento puede avanzar sin psicometría.
- [x] Metadatos básicos de páginas de vacantes; no se inventan anuncios JobPosting, contactos ni vacantes reales.
- [ ] Textos editables específicos para cada red/bolsa y mayor profundidad SEO; la publicación externa permanece manual.

### Fase 4: gestión comercial y crecimiento

- [x] Registros estructurados editables de cotización, referencias manuales de pago y condiciones aprobadas, con PDF.
- [x] Planeación de contenido por canal/formato/responsable, texto, fecha, enlace y métricas observadas; calendario interno.
- [x] Resumen con conteos reales de clientes, procesos, posiciones, postulaciones, entrevistas, evaluaciones, tareas y garantías visibles.
- [ ] Cotizador con cálculos/configuraciones de honorarios, descuentos e impuestos aprobados; los importes actuales son manuales.
- [ ] Analítica de primera presentación, cobertura, fuentes, cohortes, vencimientos y filtros avanzados de periodo/reclutador.
- [ ] Agenda de recordatorios internos programados y seguimiento comercial ampliado. No se envían mensajes a terceros.

## Rutas y componentes

- `/microtalento`: landing para visitantes; herramientas existentes y sección `?seccion=agencia` para cuentas autorizadas.
- `/microtalento/vacantes`: bolsa pública.
- `/microtalento/vacantes/[slug]`: datos autorizados y postulación.
- `/microtalento/postular/[token]`: entrada reutilizable del proceso.
- `/api/microtalento/ats`: operaciones privadas; `?access=1` solo devuelve disponibilidad del acceso.
- `/api/microtalento/publico`: proyección pública, prospectos, postulación y recuperación del acceso propio.
- `/api/microtalento/documentos`: expedientes, archivos autorizados y adaptación a los reportes guardados.

Se reutilizan SiteHeader, SiteFooter, logotipo institucional, MicrohubAccess, MicrohubAuthProvider, EcosystemProvider, workspaceAccess, MicroAdmin y el catálogo real de ocho pruebas. Los estilos nuevos están encapsulados y usan los tokens existentes. Dubai se carga desde los recursos ya incluidos; no hay una identidad o logotipo nuevos.

`lib/ats` separa esquemas, metadatos del levantamiento, registros operativos, seguridad/transporte y PDF operativo. `components/ats` separa el modelo del espacio, paneles, editor de perfil, agenda, documentos y vistas públicas. No hay ejecución de fórmulas arbitrarias ni servicios de IA.

## Modelo de datos y migraciones pendientes

**Cambio estructural aditivo, preparado localmente; requiere revisión y aplicación separada.** No recrea la base ni mueve registros históricos. Se crean 16 tablas con prefijo `micro_ats_`: settings, workspace_roles, clients, members, templates, template_versions, vacancies, profile_versions, candidates, applications, records, hires, documents, events, rate y lead_requests.

Ejecutar una sola vez y en este orden mediante el procedimiento de migraciones del proyecto, después de verificar proyecto, respaldo y versiones anteriores:

1. `202612300001_microtalento_ats_core.sql`: tablas, integridad, índices, roles, RLS y bucket privado.
2. `202612300002_microtalento_ats_workflows.sql`: comandos privados y consultas del espacio.
3. `202612300003_microtalento_ats_participation.sql`: entradas públicas, aviso, idempotencia y continuidad; valida también que el responsable conserve módulo/rol/ámbito.
4. `202612300004_microtalento_ats_documents.sql`: registro/entrega de archivos y prohibición de acceso directo al bucket.
5. `202612300005_microtalento_ats_inspection.sql`: resultados autorizados, tareas limitadas, capacidades y documentos por espacio.
6. `202612300006_microtalento_ats_legacy_scope.sql`: restricciones adicionales para filas nuevas del ATS en sesiones, baterías y PDF antiguos; no modifica filas históricas; también limita las herramientas antiguas a los roles que pueden utilizarlas.

Cada archivo usa transacción. Son migraciones de instalación, no un instalador repetible: no volver a ejecutar scripts ya registrados. No se ha generado un paquete manual combinado con las migraciones históricas para evitar reinstalarlas o confundir proyectos.

Las versiones confirmadas y plantillas son inmutables. Las aplicaciones fijan perfil, sesión y batería. Las restricciones compuestas impiden mezclar cliente, espacio, postulación y vacante. Los movimientos, cambios anteriores de registros, autorizaciones y cargas generan auditoría privada. No hay borrado definitivo ni limpieza automática.

## Seguridad y privacidad

Un permiso efectivo combina Micro ID activo + módulo/espacio autorizado + rol ATS del espacio + propiedad o delegación explícita del cliente. El administrador conserva sus facultades de gestión de accesos; no se abre una delegación histórica automática de candidatos de otra cuenta.

Roles configurables: administrador, reclutador, evaluador, responsable comercial, supervisor, becario y cliente autorizado. Los roles del espacio son acumulativos; el alcance por cliente es independiente. Los roles de cliente, becario y comercial no habilitan las herramientas antiguas de evaluación: interfaz, RLS, código de folio y PDF verifican ese límite. La revocación de un rol limitado tampoco concede esas herramientas; habilitarlas requiere un rol profesional explícito. Los usuarios anteriores sin esa limitación conservan sus derechos originales. No dependen de nombres personales. Las URL firmadas ya emitidas pueden seguir vigentes hasta completar sus 60 segundos; revocar impide emitir nuevos accesos. Los clientes solo reciben presentaciones/archivos expresamente compartidos; los becarios solo sus actividades. La interfaz reduce áreas y acciones según estas capacidades y el servidor vuelve a verificarlas.

Todas las tablas nuevas tienen RLS, sin escritura directa de anon/authenticated. Las funciones revocan privilegios implícitos, incluidos los defaults permisivos de Supabase. Las funciones públicas de participación solo son ejecutables por service_role desde el servidor. Las rutas antiguas y Storage tampoco pueden eludir una revocación ATS.

La liga del proceso utiliza 256 bits aleatorios y se consulta mediante SHA-256. Su copia autorizada se conserva cifrada con AES-GCM. Las recuperaciones individuales son capacidades independientes, almacenadas como hash y cookies HttpOnly/SameSite; solo se muestran a su titular. El secreto de recuperación es independiente del mecanismo de aleatorización de evaluaciones. Se aplica comprobación de origen compatible con el proxy de Next/Vercel y control de frecuencia pseudonimizado para captación.

El aviso de postulación y el de captación empresarial deben estar revisados y versionados. No se inventó un aviso jurídico definitivo. La fecha de revisión de conservación a 90 días es un recordatorio operativo, no una política legal ni una orden de borrado. La investigación psicométrica y el reclutamiento siguen separados; no se importan respuestas al laboratorio.

No se solicitan RFC, CURP, estado civil ni datos de menores en el registro ATS. Las peticiones de edad, semanas cotizadas o estudio socioeconómico en el levantamiento solo son notas de revisión, desactivadas como filtros; no hay consultas IMSS, listas negras ni decisiones automáticas.

## Pruebas y evidencia

Consultar `QA-AGENCIA.md` para comandos, resultados finales, capturas y límites. Solo se usaron datos ficticios en PostgreSQL/PGlite con las migraciones y políticas reales del repositorio; Auth, REST externo y Storage se sustituyen por un transporte local de QA. Esto no equivale a haber ensayado la instalación en el Supabase remoto ni a haber validado la rúbrica privada de producción.

Las pruebas específicas cubren consentimiento, exposición pública, perfiles inmutables, conflictos, recuperación, veinte aplicaciones completas de los ocho instrumentos, resultados separados, fallos de Storage, permisos, clientes/becarios, documentos firmados y revocación tanto en API nueva como antigua. El QA de navegador usa Chrome escritorio, Chrome móvil y WebKit móvil emulado; no se afirma una prueba en un teléfono físico ni en Edge instalado.

## Activación de un entorno autorizado

1. Mantener la ampliación en la rama experimental. Revisar este inventario, las migraciones y los resultados de QA antes de integrar o desplegar.
2. Identificar inequívocamente Supabase y Vercel del entorno elegido; comprobar respaldo y migraciones previas. Para producción sigue vigente la condición de ausencia verificable de evaluaciones activas y escrituras recientes.
3. Aplicar las seis migraciones pendientes; conservar el registro de su ejecución. `micro_ats_settings.enabled` inicia en falso.
4. Configurar exclusivamente en el servidor `MICROTALENTO_ATS_TOKEN_SECRET` con un secreto aleatorio estable de al menos 32 caracteres, generado mediante un gestor de secretos. No reutilizar ni rotar el secreto de aleatorización anterior. No incluirlo en Git, capturas o documentación.
5. Compilar el entorno de revisión con `MICROTALENTO_ATS_ENABLED=true`. La bandera también afecta las páginas renderizadas durante la compilación: cambiarla requiere recompilar/desplegar ese entorno. Las variables Supabase vigentes se reutilizan; no se publican claves de servicio.
6. Entrar con el administrador general, seleccionar un espacio existente habilitado y abrir **Agencia y reclutamiento → Equipo**. Activar la agencia y configurar el aviso/versiones. La captación empresarial se entrega al espacio y administrador que registraron esa configuración; cualquier colaboración posterior se asigna explícitamente.
7. Asignar primero las membresías en MicroAdmin, después los roles ATS y colaboraciones de cada cliente, y al final habilitar el módulo para las cuentas nuevas limitadas. Así no reciben temporalmente herramientas profesionales más amplias mientras se termina su configuración. No trasladar históricos ni reactivar delegaciones antiguas para probar el ATS.
8. Crear un cliente y una vacante sintéticos, confirmar el perfil con evidencia marcada como QA, asignar una plantilla opcional, abrir la entrada y comprobar el flujo. Los procesos experimentales no son campañas reales.
9. Antes de primer uso real, configurar verificación de contacto/identidad y su recuperación con un proveedor aprobado, revisar avisos, conservación, condiciones comerciales y los permisos de quienes operarán el servicio. Acordar un piloto pequeño supervisado; no presentar este checkpoint como todas las fases terminadas.

La ausencia de configuración produce errores explícitos y no acuses ficticios. No se envían correos/SMS/WhatsApp automáticos ni se cobran honorarios desde estas pantallas.

## Reversión y continuidad

Desactivar la bandera y recompilar el entorno anterior autorizado. Desactivar entradas nuevas desde la configuración si debe pausarse la captación. Conservar las tablas aditivas, versiones, documentos y respuestas recibidas; no restaurar un respaldo antiguo sobre escrituras nuevas. No revertir las restricciones de acceso ni las delegaciones históricas. Las filas nuevas ATS quedan protegidas hasta reactivar un entorno autorizado; los históricos se conservan íntegros y siguen sujetos a los permisos profesionales vigentes.

Cualquier limpieza de QA remoto requiere inventario separado y aprobación. Este desarrollo no ejecutó ninguna. Para retomar: revisar primero este checklist y QA-AGENCIA, verificar estado de Git y configuración, continuar con verificación externa de contacto, importación revisada y las tareas restantes de fases 2/4.
