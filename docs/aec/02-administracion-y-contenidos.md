# AEC: administración y activación controlada

Estas instrucciones son para un entorno experimental separado. **No se ejecutaron en Supabase ni Vercel.** La rama no se subió a producción.

## Requisitos

Micro ID y las funciones existentes `micro_identity_active()`, `micro_is_root()` y `micro_audit()` deben estar instaladas. Se definen en las migraciones existentes `202611250001_micro_id.sql` y `202611250002_ecosystem_organizations.sql`; no volver a ejecutarlas indiscriminadamente en una base que ya las tenga.

La app reutiliza `SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_URL`, la clave pública existente y el mecanismo servidor de Supabase. No poner claves privadas en variables `NEXT_PUBLIC_*`. Los comandos de escritura llevan el JWT del usuario, de modo que PostgreSQL verifica su identidad y permisos.

## SQL nuevo

1. Revisar `supabase/migrations/202612240001_aec_induction.sql` y aplicarlo **una sola vez** en la base de pruebas correcta, con respaldo y mediante el mecanismo habitual de migraciones. Es transaccional y aditivo; no modifica tablas ni motores históricos de MicroTalento.
2. Ejecutar `supabase/setup/aec/01_verificar.sql`, de solo lectura. Debe indicar siete tablas y RLS completo; las dos opciones deben ser falsas inicialmente y la consulta de permisos directos de escritura debe devolver cero filas.
3. La migración deja desactivado el curso y no crea inscripciones, fuentes ni preguntas de muestra.

Para revisar dependencias sin consultar datos personales:

```sql
select to_regprocedure('public.micro_identity_active()') is not null as identidad,
       to_regprocedure('public.micro_is_root()') is not null as administrador,
       to_regprocedure('public.micro_audit(text,uuid,text,jsonb)') is not null as auditoria;
```

Verificar la firma de `micro_audit` contra las migraciones existentes si la última columna no coincide con el entorno. No alterar funciones existentes para hacer pasar una comprobación.

## Incorporar la fuente original

Se necesita `AEC_Induccion_Escultismo_Critico_Prototipo.html`. Guardar el original en un lugar privado y conservarlo sin cambios. No publicar el HTML ni ejecutarlo como aplicación. La herramienta siguiente solo lee datos literales, sin iframe, `eval` ni ejecución de sus scripts:

```sh
node scripts/aec/import-prototype.mjs /ruta/al/prototipo.html /ruta/privada/curso-extraido.json
```

El importador acepta un objeto literal/JSON con el esquema del curso. **No se pudo comprobar la estructura del HTML ausente**: si su formato es diferente, falla explícitamente y será necesario adaptar sus campos, manteniendo los textos, respuestas, referencias y casos originales. No crea preguntas para rellenar faltantes. Tampoco sobrescribe un archivo de salida existente. Calcula SHA-256 sobre los bytes del original.

La estructura se define en `lib/aec/schema.ts` y `lib/aec/program.ts`:

- `schemaVersion: 1`, versión semántica, título, nombre de fuente y SHA-256.
- Revisión explícita `reviewStatus: reviewed` y nota institucional de al menos 30 caracteres.
- Fuentes con `id`, título, autoría, localizador verificable y régimen de distribución.
- Módulos en el orden `historia`, `pedagogia`, `comunalidad`, `organizacion`, `proteccion`, `servicio`, y después `ronda-identidad`, `ronda-progresion`, `manada-identidad`, `manada-progresion`, `tropa-identidad`, `tropa-progresion`, `clan-identidad`, `clan-progresion`.
- Cada módulo tiene objetivo, contenidos clasificados con citas y actividades. Cada actividad tiene ID estable, tipo, opciones, clave, retroalimentaciones de comprensión/revisión y citas.
- Cuatro casos con comunidad, enunciado, criterios de autoevaluación y citas. Edades orientativas configurables.

Confrontar manualmente cada uno de los 50 reactivos, las retroalimentaciones, cuatro casos y referencias con el original. Revisar los procedimientos de protección con el CDE, los rangos de edad y las autorizaciones de distribución. El banco de `tests/aec-fixtures.mjs` es ficticio y **nunca debe importarse en un entorno real**.

## Publicar y activar en pruebas

1. Establecer `AEC_COURSE_ENABLED=true` en el servidor experimental y recompilar; la página de proyecto se prerenderiza. No es una variable pública de credenciales.
2. Con Micro ID de administrador principal, obtener temporalmente su token de sesión mediante el flujo autorizado. Tratarlo como contraseña; no guardarlo en Git, capturas, logs ni historial del terminal. Cargarlo de manera privada en `AEC_ADMIN_ACCESS_TOKEN`.
3. Registrar únicamente el JSON cotejado y autorizado:

```sh
node scripts/aec/publish-course.mjs /ruta/privada/curso-revisado.json https://entorno-experimental --confirm-rights
```

El script usa el token de la variable de entorno, valida el tamaño y envía el comando `release.publish` a `/api/aec`. El backend valida el esquema completo y PostgreSQL exige administrador. Esto registra una versión; no activa automáticamente el curso.

4. Habilitar expresamente la disponibilidad de la base mediante `POST /api/aec` con `{ "action": "activate", "enabled": true }` y el JWT del administrador. La operación falla si no hay versión incorporada. Borrar la variable temporal del token al terminar. No hay activación automática en los builds ni en las pruebas.
5. Verificar `/api/aec?view=status`: disponibilidad y fuente listas. Entrar al proyecto con una cuenta ficticia normal; completar tronco, protección, una especialización, caso y exportación. El usuario normal no puede consultar `?view=admin`.

## Instructivo del participante

Ingresar con Micro ID desde el proyecto y comenzar. Leer cada módulo, responder y consultar la explicación. Una respuesta incorrecta permite revisar y reintentar; no hay puntuaciones competitivas. Solo el avance confirmado se conserva. Al regresar, se abre el siguiente módulo disponible con actividades pendientes.

Tras comprender los 18 reactivos, seleccionar la comunidad asignada. Si el responsable la asignó, debe completarse primero. Responder ocho actividades y enviar una reflexión con autoevaluación. El caso permanece pendiente de revisión educativa. Es posible añadir otra especialización conservando lo comprendido en el tronco común.

Antes de cerrar, enviar la reflexión y esperar confirmación. El navegador advierte sobre texto sin enviar; no existe guardado de borradores locales ni garantía de recuperación tras un cierre forzado. Exportar el registro formativo en JSON; no es un certificado CCEP.

## Responsable educativo

Dentro del mismo proyecto aparece «Seguimiento del responsable AEC» para usuarios autorizados. No se crea un panel global adicional.

| Rol                               | Facultades AEC                                                                             |
| --------------------------------- | ------------------------------------------------------------------------------------------ |
| Administrador principal existente | Publicar/activar versiones, otorgar/revocar roles AEC, asignar comunidades y revisar casos |
| Coordinación AEC                  | Consultar seguimiento, asignar comunidades y revisar casos                                 |
| Revisión AEC                      | Consultar seguimiento y revisar casos; no asignar, activar ni otorgar permisos             |
| Participante                      | Consultar y exportar su registro; responder y enviar sus casos                             |
| Visitante                         | Consultar presentación, temario y fuentes; no ver registros                                |

El administrador asigna permisos mediante UUID de Micro ID. La consulta administrativa muestra nombre de perfil adulto, comunidad, avance común/especializado y fechas. No da acceso a candidatos, respuestas clínicas ni administración global. Las observaciones deben ser educativas, sin diagnósticos ni datos identificables de menores. Cada nueva entrega del caso conserva la anterior.

## Reversión

Desactivar primero el setting con `{ "action": "activate", "enabled": false }` como administrador. Después retirar `AEC_COURSE_ENABLED` o fijarlo en `false` y recompilar. El setting de base es necesario para impedir también escrituras RPC directas. No borrar tablas, versiones ni registros para revertir una activación.

La exportación propia sigue disponible con sesión autorizada aunque la bandera del servidor esté apagada. La página conserva la presentación anterior del AEC y su ruta. Para retirar solo la extensión visual, revertir el commit de AEC, sin revertir el commit del Laboratorio ni modificar sus migraciones.
