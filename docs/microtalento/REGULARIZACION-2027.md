# Regularización de Microtalento antes de integrar la rama experimental

28 de diciembre de 2026 · Estado: auditoría y ensayo sintético. La base de producción no ha sido modificada por este trabajo. Los inventarios identificables, respaldos y PDF permanecen fuera de Git.

## Hallazgos y alcance

La cuenta histórica y Micro ID comparten UUID. No procede cambiar su identidad, recrear usuarios ni reasignar sus evaluaciones. El archivo revisado contiene dos propietarios en un mismo espacio, con una delegación explícita de lectura desde el titular histórico hacia la otra cuenta. Ser administrador general no concede por sí solo lectura de resultados o PDF ajenos: esa facultad depende de la delegación y del acceso al espacio.

La instancia revisada todavía utiliza los permisos anteriores a `202612170001_user_module_access.sql`: falta `micro_user_access` y las funciones de asignación individual. Esa migración **crea una tabla**, activa RLS y conserva las asignaciones institucionales previas; no reescribe baterías, sesiones, resultados o PDF. Debe revisarse y aprobarse antes de ejecutarla y antes de integrar las pantallas de asignación de la rama experimental. No sustituir la base de datos ni ejecutar nuevamente todas las migraciones indiscriminadamente.

El espacio histórico compartido contiene aplicaciones legítimas de ambas cuentas. Retirar la membresía de la contraparte dejaría inaccesibles también sus propios registros. La propuesta mínima es revocar únicamente la delegación obsoleta, conservar las membresías necesarias para el archivo y utilizar espacios propios para las nuevas aplicaciones. La lectura del archivo permanece acotada al propietario mediante RLS. Una separación física adicional de las filas finalizadas requeriría otra decisión de arquitectura: los disparadores actuales prohíben cambiar propietario y ámbito. Esta entrega no los desactiva ni introduce excepciones para eludirlos.

No se declara terminado un aislamiento físico en dos espacios distintos mientras se conserve ese archivo compartido. La segregación por propietario y la asignación de módulos son controles diferentes y ambos deben validarse.

## Paquete de revisión

- `supabase/setup/microtalento-regularizacion/00_COMPROBAR_ANTES.sql`: contadores de actividad, alcance del inventario, privacidad del bucket y RLS, sin consultar identidades o respuestas.
- `scripts/audit-talent-snapshot.mjs`: análisis offline de un respaldo autorizado. Comprueba referencias, ámbito, códigos duplicados y evidencia final; produce inventario privado por aplicación, indicios de QA y huellas de filas completas. No conecta a servicios ni elimina datos.
- `supabase/setup/microtalento-regularizacion/01_REVOCAR_DELEGACION.template.sql`: propuesta transaccional con parámetros vacíos. Falla si no se completa el manifiesto, si cambian los recuentos, si hay actividad reciente o si falta la delegación exacta. Audita el cambio y compara todas las filas del espacio antes/después. No cambia identidades ni contenido de aplicaciones.
- `tests/talent-regularization.test.mjs`: réplica ficticia de dos titulares, migración de acceso individual, revocación, RLS, Storage, transacción fallida y conservación de registros.
- `tests/talent-regularization-inventory.test.mjs`: clasificación conservadora de QA y comparación de respaldos.

Ejecutar la auditoría local con Node:

```sh
node scripts/audit-talent-snapshot.mjs /ruta/privada/respaldo.json /ruta/privada/inventario
node --test tests/talent-regularization*.test.mjs
```

## Tratamiento del QA

Una batería llamada «Prueba» o «QA» puede contener aplicaciones reales. No deducir que todo su contenido es sintético, ni que una liga sin iniciar sea descartable. Cada propuesta necesita folio, propietario, procedencia, estado, relaciones y decisión aprobada. Las evaluaciones completadas, incluso las sintéticas, permanecen protegidas por la inmutabilidad vigente. Para ellas se propone conservar evidencia y documentar su exclusión analítica; no sortear los disparadores para borrarlas. Las ligas inequívocamente sintéticas y sin uso pueden proponerse para retiro reversible mediante el procedimiento existente, después de aprobar el inventario.

No se proporciona un script de borrado masivo. No se ha ejecutado limpieza en producción.

## Orden de una intervención aprobada

1. Aprobar el inventario privado y las acciones individualizadas. Separar la aprobación de permisos de cualquier limpieza.
2. Comprobar actividad real inmediatamente antes del corte: `micro_sessions.last_seen_at`, escrituras de borradores, inicios/finalizaciones, eventos y tráfico de Vercel. Un contador igual a cero no demuestra ausencia de personas navegando; no existe presencia continua en el sistema actual. Posponer si hay una evaluación activa o si no se puede confirmar una ventana de trabajo.
3. Repetir el respaldo durante la ventana acordada, verificar sus hashes y los PDF. El respaldo de auditoría es una fotografía temporal, no una réplica continua ni un respaldo de todos los servicios del proveedor.
4. Instalar únicamente la migración de permisos faltante que haya sido aprobada y verificar las asignaciones de ambas cuentas. Mantener las facultades generales de administración, sin otorgar lectura psicológica por ese solo rol.
5. Crear espacios propios para nuevas aplicaciones desde MicroAdmin usando sus procedimientos existentes. Mantener el acceso al archivo por propietario y verificar qué espacio está seleccionado antes de generar ligas.
6. Ejecutar la revocación exacta aprobada. No retirar membresías del archivo mientras existan registros propios que dependan de ellas.
7. Probar con sesiones autorizadas de ambas cuentas: catálogo, creación de baterías ficticias en entorno de QA, seguimiento, resultados, PDF, URLs directas y API. Verificar RLS de `baterias`, `sesiones_evaluacion`, contactos y Storage; comprobar que no existan otras políticas permisivas que amplíen acceso.
8. Comparar huellas de aplicaciones, baterías, borradores y documentos; verificar enlaces antiguos y privacidad del bucket. Si se requiere iniciar sesión como otra persona, esa persona debe participar: no cambiar su contraseña ni extraer su sesión.
9. Integrar código y desplegar solo cuando pasen las verificaciones y la condición de ausencia de actividad. Mantener inicialmente apagadas las funciones experimentales que requieran infraestructura aún no instalada.

## Reversión

Antes de `COMMIT`, cualquier error revierte la transacción completa. Después, el evento de auditoría conserva la delegación anterior, pero **no se reactiva automáticamente**: volver a conceder lectura de información sensible requiere autorización específica. Una reversión del código no debe eliminar la tabla aditiva de accesos ni restaurar datos sobre respuestas nuevas. Nunca restaurar un volcado completo encima de una plataforma que ha seguido recibiendo evaluaciones.

## Límites de comprobación

La inspección de producción se limita a lectura autorizada y respaldos privados. Las comprobaciones mutantes se ejecutan con PostgreSQL/PGlite, Auth y Storage ficticios. Eso no equivale a una prueba de inicio de sesión real de la cuenta histórica, de toda la infraestructura administrada de Supabase o de todos los dispositivos. Los resultados efectivos y los pendientes se registran en el informe privado de entrega y en el informe de continuidad.
