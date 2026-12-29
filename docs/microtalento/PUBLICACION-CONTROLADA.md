# Publicación controlada y conservación

La publicación requiere comprobar inmediatamente antes de integrar `main` los registros de solicitudes de producción en Vercel y los guardados, entregas, sesiones y escrituras de Supabase. Si existe actividad de evaluación, escrituras recientes o no es posible verificarlas, detener la publicación. Un estado antiguo `en_progreso` no prueba que una persona esté conectada; tampoco autoriza convertirlo en completado o eliminarlo.

## Copia y regularización

Conservar fuera de Git, con acceso restringido, los registros completos de aplicaciones, baterías, borradores, permisos, funciones y políticas afectadas. Verificar los PDF originales contra sus huellas. Registrar el identificador del despliegue anterior y comparar los registros completos antes y después. Un respaldo del histórico de MicroTalento no equivale a un respaldo global de Auth y todos los servicios.

La cuenta histórica conserva su Micro ID original. La regularización autorizada retira únicamente la delegación identificada y crea un espacio separado para futuras aplicaciones. Los expedientes antiguos permanecen en su espacio original: no cambiar propietarios ni ámbitos, desactivar disparadores o recalificar para trasladarlos. Ambas cuentas deben conservar exclusivamente sus resultados propios, incluso en Storage y mediante API. El administrador general conserva sus facultades administrativas.

La limpieza de datos de QA requiere un inventario y aprobación independiente. Un nombre parecido a QA no basta para eliminar una aplicación; las entregas terminadas permanecen inmutables.

## Migraciones de esta publicación

Revisar objetos instalados antes de ejecutar SQL; los entornos configurados manualmente pueden carecer del registro de Supabase CLI. No reinstalar indiscriminadamente los SQL antiguos.

1. `202612170001_user_module_access.sql`: accesos individuales, conservando las asignaciones existentes.
2. `202612230001` a `202612230004`: Laboratorio Psicométrico nuevo, inicialmente desactivado y sin datos reales.
3. `202612240001` y `202612240002`: AEC y sesiones de aprendizaje sin cuenta.
4. `202612290001_research_aec_execute_permissions.sql`: permisos explícitos de funciones, incluyendo la revocación de privilegios predeterminados de Supabase.

Verificar RLS en todas las tablas nuevas, ausencia de escritura directa para `anon` y `authenticated`, buckets privados y denegación de RPC de participación directa a clientes. La nueva regresión reproduce concesiones predeterminadas permisivas de Supabase. No rotar los secretos de presentación ni la rúbrica privada de las evaluaciones vigentes. Laboratorio requiere su propia configuración y activación posterior; AEC mantiene la alternativa local mientras no exista una versión remota publicada.

## Verificación y reversión

La prueba de aislamiento debe comprobar las aplicaciones, baterías y PDF de cada cuenta con su contexto autenticado, además de las denegaciones a registros ajenos. Utilizar aplicaciones sintéticas independientes para probar creación de baterías, enlaces nuevos y antiguos, guardado, reanudación, entrega idempotente, calificación, acuse y PDF. Nunca consumir una liga de una candidatura real como prueba.

Tras publicar, revisar Micro ID, accesos asignados, históricos, proyectos públicos y errores del despliegue. Los resultados de pruebas locales no se deben describir como pruebas de producción.

Ante un fallo crítico, restaurar el despliegue anterior o retirar la activación experimental afectada. Conservar las tablas aditivas y cualquier respuesta nueva. No restaurar una copia global encima de nuevas escrituras, borrar aplicaciones ni reabrir automáticamente una delegación revocada. El informe operativo privado debe registrar horarios, comprobaciones, migraciones, cambios de permisos, evidencia de conservación y resultados reales del despliegue.
