# Publicación conjunta — 29 de diciembre de 2026

## Alcance autorizado

Publicar el contenido completo de `feature/microlab`: Cerebro 2.0, AEC, Laboratorio, Genograma, Cartografía y ampliación ATS de MicroTalento. La autorización de publicación no convierte los prototipos en instrumentos validados ni habilita investigación con datos reales sin su protocolo independiente.

## Comprobaciones realizadas

- Producción inicial: `main`, `f92c968abf0c7131b86cdccd0f77d9fa08d1bb70`. Despliegue de reversión en Vercel: `4ZVWXwK2rxUsZjrEah7BMDzgPYUp`.
- Supabase correcto y Vercel de MicrorealidadesX identificados mediante sus sesiones autorizadas de Chrome.
- Primera puerta de actividad: 29-12-2026 21:04 UTC, sin usuarios recientes, guardados, entregas, aplicaciones nuevas ni evaluaciones pendientes dentro de su tiempo de aplicación. Vercel mostró solo una visita a la portada, sin solicitudes de evaluaciones. Es obligatorio repetir la comprobación inmediatamente antes de integrar/publicar.
- Respaldo privado nuevo: 21:11 UTC, fuera de Git, directorio `700` y archivos `600`. Incluye los datos de 70 tablas pertinentes, funciones, políticas, columnas, restricciones y metadatos de almacenamiento. No contiene `auth.users` ni contraseñas. Los nueve PDF originales tienen copias verificadas en el respaldo anterior; no se afirma una nueva descarga de sus bytes.
- Se compararon con el respaldo previo las filas completas: 42 aplicaciones, 17 baterías, cinco borradores y nueve objetos PDF sin cambios.
- Seis migraciones ATS `202612300001`–`202612300006` instaladas en **una transacción**, a las 21:17 UTC. La transacción comprobó RLS en las 16 tablas nuevas, ausencia de escrituras directas de `anon`/`authenticated`, bucket privado y conservación de las huellas históricas. Se hizo explícita la activación RLS para que Supabase Studio pueda reconocerla; no se omitieron sus protecciones.
- Las migraciones anteriores de permisos individuales, Laboratorio, AEC y concesiones RPC ya existían y no se reinstalaron.
- Vercel: nuevas banderas y secretos independientes guardados como variables privadas de producción. Se conservaron las claves Supabase y la configuración anterior de presentación de evaluaciones. Los valores no están en Git ni en este informe.
- Regresión después del ajuste RLS: **281 pruebas, 280 aprobadas, cero fallos, una omitida** por falta de acceso a la rúbrica privada verificada. El primer intento restringido no pudo abrir servidores locales; la ejecución autorizada con bases sintéticas terminó correctamente.

## Estado de publicación

La instalación de SQL y la configuración de variables **no equivalen a un despliegue**. Al preparar este registro, `main` seguía sin actualizarse. La sesión de Chrome quedó bloqueada por el bloqueo automático del Mac; no continuar la publicación sin recuperar la sesión y repetir la puerta de actividad.

Preparado, aún no ejecutado: activación del laboratorio solo para datos sintéticos, activación administrativa ATS sin captación pública no configurada y publicación remota del curso AEC 1.1.0. El curso incluido sigue identificado como adaptación piloto autorizada, pendiente de revisión institucional definitiva. El SQL de activación comprueba que no haya una publicación remota previa para evitar sobrescribirla.

## Operación y límites

La ampliación ATS conserva sus límites documentados en `ATS-SEGUIMIENTO.md` y `QA-AGENCIA.md`: verificación externa de contacto/identidad e importación CSV aún pendientes. Los avisos, condiciones de publicación y asignaciones de colaboradores deben revisarse antes de habilitar captación real. No declarar verificado un contacto por introducirlo en un formulario.

No se borraron datos QA, respuestas reales, baterías ni documentos. No se trasladaron históricos entre titulares ni se reactivaron delegaciones antiguas. La cuenta histórica conserva sus identificadores y su espacio independiente futuro.

## Verificaciones posteriores obligatorias

Confirmar nuevo SHA y estado Ready en el dominio de producción; probar rutas públicas, AEC sin cuenta y persistencia, Micro ID y permisos, rechazo de API anónima y acceso cruzado, conservación de históricos y PDF. Crear únicamente registros sintéticos para pruebas de escritura y mantener su inventario. No consumir enlaces reales de candidatos ni recalificar resultados históricos.

## Reversión

Volver al despliegue anterior de Vercel o publicar una reversión del código, conservando las tablas aditivas y todos los datos posteriores al respaldo. Desactivar entradas nuevas si hay un incidente. No restaurar una copia antigua sobre escrituras nuevas ni retirar las restricciones de acceso ya corregidas. Los secretos nuevos deben mantenerse estables para permitir recuperar enlaces emitidos.
