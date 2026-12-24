# Administración del curso AEC — Corrección 1.1

## Participar

Entrar desde Proyectos → Acompañamiento Educativo Crítico, escribir el nombre y seleccionar «Comenzar curso». No se solicitan correo, contraseña, teléfono ni invitación. Cada registro usa un UUID independiente del nombre; pueden existir nombres duplicados.

Se cursan seis lecciones comunes con 18 actividades, después una comunidad con ocho actividades y un caso. Las cinco actividades de protección deben comprenderse antes de continuar. Se permiten reintentos sin penalización y otras comunidades sin repetir el tronco. La finalización ofrece el registro HTML imprimible —incluye «Imprimir o guardar como PDF»— y JSON con respuestas, módulos y fechas. No certifica ni autoriza trabajo con menores.

## Dónde se guarda el avance

**Alternativa local, disponible ahora:** nombre, respuestas, posición y casos se guardan en `localStorage` de este navegador; los borradores de casos se conservan por separado. No aparecen automáticamente en MicroAdmin. Borrar el almacenamiento, cambiar de dispositivo o usar otro navegador impide recuperar esa copia; descargar el registro antes de hacerlo. Evitar equipos compartidos. El modo local no equivale a una aplicación sin conexión: comprobar respuestas requiere contactar al servidor, y un fallo permite reintentar conservando el envío pendiente.

**Supabase preparado:** el servidor guarda el registro y emite una cookie aleatoria HttpOnly, SameSite=Lax y Secure bajo HTTPS, válida durante 90 días. La base almacena su hash, no el token. El nombre no autentica. Los participantes no pueden consultar registros ajenos; el administrador autorizado sí consulta el seguimiento. No se fusionan automáticamente registros locales con registros remotos. Una expiración o eliminación de la cookie no elimina la información de la base.

Los envíos usan idempotencia y revisión esperada. Si otra pestaña modificó el registro, se informa el conflicto. «Conservar copia y actualizar» descarga el envío pendiente antes de abrir el último avance confirmado. No se asume que algo quedó recibido antes de la confirmación.

## SQL pendiente: solo en el entorno elegido y revisado

No se ejecutó SQL remoto durante esta corrección. Micro ID y las funciones existentes `micro_identity_active`, `micro_is_root` y `micro_audit` son requisitos administrativos; no deben reinstalarse indiscriminadamente.

1. Si aún no existe, aplicar una sola vez `supabase/migrations/202612240001_aec_induction.sql` (estructura inicial AEC).
2. Aplicar una sola vez `supabase/migrations/202612240002_aec_guest_learning.sql` (cuatro tablas nuevas, RLS, sesiones de aprendizaje y editor).
3. Ejecutar `supabase/setup/aec/01_verificar.sql`. Esperado: once tablas AEC con RLS y cero permisos directos de escritura para anon/authenticated.

Son migraciones aditivas y transaccionales. No modifican candidatos, respuestas, baterías, calificación ni PDF de MicroTalento. Las tablas iniciales de AEC se conservan. La bandera antigua `AEC_COURSE_ENABLED` corresponde al flujo anterior y ya no bloquea el acceso de participantes a este piloto.

Se reutilizan la URL y la clave privada Supabase del servidor. Nunca poner una clave `service_role` en una variable `NEXT_PUBLIC_*`. No se requiere un nuevo proveedor, una cuenta del participante ni una contraseña adicional.

## Editar preguntas desde MicroAdmin

1. Ingresar con el Micro ID del administrador y abrir **MicroAdmin → Curso AEC → Lecciones y preguntas**. También funciona `/microhub/admin?tab=aec`.
2. Elegir la lección y la pregunta. Editar enunciado, opciones, respuesta pertinente, retroalimentación y localizador de la referencia. Se pueden editar los contenidos y ejemplos de la lección.
3. Asignar una versión nueva cuando ya exista una publicada y documentar la revisión en «Nota de revisión y limitaciones».
4. Seleccionar **Guardar borrador**. El servidor valida los 50 IDs, distribución, referencias y claves. Un conflicto de edición se rechaza para no sobrescribir cambios de otra sesión.
5. El administrador confirma la revisión educativa y autorización de uso y selecciona **Publicar nueva versión piloto**. Esto publica contenido en la base elegida; no despliega código. Los participantes que ya comenzaron conservan su versión exacta.

Sin versión remota, el editor abre el piloto incluido en el repositorio. Después del primer guardado/publicación se habilita la persistencia remota automáticamente para nuevos participantes. La coordinación AEC puede editar borradores; solo la administración principal publica. Revisión AEC no permite modificar el banco ni otorgarse permisos.

## Consultar y revisar avances

En **Participantes y avance**, el listado se actualiza al abrirlo y mediante «Actualizar avance». Muestra nombre, versión, actividades, módulos, comunidades y fechas. Al desplegar un registro se consultan respuestas y casos; los comentarios se guardan como revisión educativa, sin certificación. Los datos locales de otros dispositivos no son visibles desde este panel.

## Contenido, versión y reversión

El piloto 1.1.0 es una adaptación autorizada de las siete fuentes y el manuscrito AEC disponibles. El HTML original no fue localizado ni se afirma haberlo importado. Las referencias usan páginas del PDF; requieren revisión de vigencia institucional, especialmente protección y edades. Las diferencias de edades del Clan están documentadas. No se distribuyen los PDF íntegros.

Las versiones remotas son inmutables. El modo local identifica el contenido por la huella del banco completo y dispone de una instantánea histórica en `content/aec/versions/`. Antes de sustituir el archivo local, conservar su instantánea; no recalificar avances antiguos con claves nuevas. La huella de procedencia documental es independiente de la huella del banco.

Para forzar temporalmente almacenamiento local: `AEC_FORCE_LOCAL=true`. No borrar registros remotos. Para volver a un contenido publicado anterior, cambiar el puntero `micro_aec_settings.release_id` a una versión previamente revisada, conservando todas las filas. Para retirar la corrección de interfaz, revertir únicamente su commit; no revertir el Laboratorio ni eliminar tablas para hacer rollback.

La conservación y eventual eliminación de registros personales requiere un procedimiento institucional; no se implementaron borrados automáticos. La copia local no es una certificación ni una evidencia verificada por el servidor.
