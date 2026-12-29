# Activación y operación del Laboratorio Psicométrico

Implementación local en `feature/psychometric-research-lab`. No se han ejecutado estos SQL en producción ni se ha desplegado el módulo. El laboratorio empieza desactivado y admite únicamente datos sintéticos.

## Instalación controlada

1. Utilizar primero una copia de pruebas de Supabase. Verificar los respaldos y la recuperación del entorno correspondiente; esta implementación no configura ni certifica los respaldos de un proyecto remoto.
2. Ejecutar [00_preflight.sql](../../supabase/setup/research/00_preflight.sql), que solo consulta metadatos. Deben existir las funciones de Micro ID, administración y editorial indicadas. Si ya existen tablas `micro_research_*`, revisar la versión instalada antes de continuar: las migraciones no son scripts para reinstalar ni reiniciar datos.
3. Aplicar, en este orden, los cuatro archivos nuevos:
   - [202612230001_research_core.sql](../../supabase/migrations/202612230001_research_core.sql).
   - [202612230002_research_workflows.sql](../../supabase/migrations/202612230002_research_workflows.sql).
   - [202612230003_research_participation.sql](../../supabase/migrations/202612230003_research_participation.sql).
   - [202612230004_research_integrity.sql](../../supabase/migrations/202612230004_research_integrity.sql).
Los archivos son transaccionales. El cuarto reemplaza políticas de las tablas nuevas del laboratorio; no borra tablas ni filas de candidatos. Un aviso genérico del editor SQL no sustituye la revisión del archivo: no desactivar RLS para omitirlo. Las comprobaciones posteriores muestran el estado efectivo de RLS y privilegios.

En la publicación conjunta con AEC, aplicar después de sus dos migraciones `202612290001_research_aec_execute_permissions.sql`. Revoca también las concesiones directas que Supabase puede heredar de sus privilegios predeterminados y vuelve a conceder únicamente las RPC administrativas autorizadas. La participación y las sesiones de visitantes quedan reservadas a `service_role`. No activar los módulos sin comprobar estos permisos efectivos; retirar `PUBLIC` y `anon` por sí solo no elimina una concesión independiente a `authenticated`.

4. Ejecutar [01_verificar.sql](../../supabase/setup/research/01_verificar.sql). Todas las tablas nuevas deben tener RLS y el bucket debe ser privado. `anon` y `authenticated` no deben poder ejecutar la función privilegiada de participación ni escribir directamente en las tablas.
5. Configurar las variables existentes de Supabase para ese entorno, con las claves administrativas exclusivamente en servidor. Las claves del gateway de QA no son credenciales válidas para un despliegue.

   | Variable | Uso |
   |---|---|
   | `NEXT_PUBLIC_SUPABASE_URL` | URL del proyecto correcto para Micro ID |
   | `SUPABASE_URL` | La misma infraestructura en servidor |
   | `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` o `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Clave pública; nunca una clave administrativa |
   | `SUPABASE_SECRET_KEY` o `SUPABASE_SERVICE_ROLE_KEY` | Exclusivamente servidor; mantener fuera del frontend y de Git |
   | `RESEARCH_LAB_ENABLED` | Activación del nuevo módulo en servidor |
   | `RESEARCH_TOKEN_SECRET` | Secreto independiente y estable de investigación |

   No sustituir ni rotar las claves actuales de acceso, aleatorización o calificación de MicroTalento al configurar el laboratorio.
6. Crear en el entorno del servidor un secreto nuevo `RESEARCH_TOKEN_SECRET` de al menos 32 caracteres aleatorios. Por ejemplo, generar localmente con `openssl rand -hex 32` y guardarlo en el gestor de secretos del entorno. No añadirlo a Git, a una variable `NEXT_PUBLIC_*`, a una captura ni a un documento compartido. Conservarlo de forma estable y con respaldo restringido.
7. Configurar `RESEARCH_LAB_ENABLED=true` y reconstruir la aplicación. En la base de pruebas, habilitar únicamente la demostración sintética:

```sql
update public.micro_research_settings
set enabled = true, allow_real_data = false
where id = true;
```

8. Ingresar con el Micro ID del administrador principal existente y abrir `/microhub/laboratorio`. En **Accesos y privacidad**, autorizar investigadores y revisores. No se conceden licencias de MicroTalento ni permisos editoriales por activar el laboratorio.
9. Repetir el flujo sintético y las comprobaciones de permisos en el Supabase de pruebas real. La suite local utiliza PostgreSQL/PGlite y un adaptador de transporte Auth/Storage; no sustituye esta revisión de la infraestructura remota.
10. Revisar el resultado y autorizar por separado cualquier despliegue y futura recopilación real. Mantener `allow_real_data=false` hasta completar esa revisión. No se ofrece un botón para saltarla.

Las migraciones nuevas no modifican las tablas, motores ni resultados de candidatos de MicroTalento. Los cambios locales anteriores de asignación individual y catálogo, incluida `202612170001_user_module_access.sql`, son un trabajo separado: verificar su estado de instalación antes de preparar el conjunto final de despliegue. No volver a ejecutar indiscriminadamente todos los SQL históricos del repositorio.

## Trabajo del investigador

1. Crear un instrumento desde el panel o copiar una definición autorizada de MicroTalento. Una copia es un instrumento independiente de investigación; no modifica la prueba operativa ni incorpora sus candidatos.
2. Completar identificación, constructo, fundamentos, población, instrucciones, limitaciones y referencias. Definir dimensiones, subdimensiones y bloques.
3. Añadir reactivos o adoptar una revisión del banco. Configurar respuestas, ponderación, inversión y clave, cuando proceda. Los textos abiertos y ordenamientos se registran, pero no reciben una puntuación automática.
4. Guardar el borrador y utilizar la previsualización local. No crea aplicaciones ni incrementa estadísticas.
5. Sellar una versión con un motivo documentado. La versión, sus reactivos y sus reglas quedan congelados. Editar el borrador o el banco después no altera esa versión.
6. Crear una versión de consentimiento. Sus campos deben provenir del equipo investigador; no utilizar textos ficticios en una investigación real. Una revisión conserva el documento anterior y genera otra versión.
7. Crear una campaña que seleccione entre una y ocho versiones, con máximo una versión de cada instrumento, fechas, población, consentimiento, retención y variables opcionales autorizadas. Una campaña no cambia sus versiones o consentimiento después de crearse.
8. Activar la campaña. Generar enlaces individuales, o el enlace compartido de una campaña abierta/privada, y descargar su QR. Compartirlos manualmente con autorización; el sistema no realiza envíos.
9. Supervisar recepción. Una apertura no cuenta como persona y una aplicación sin finalizar no aparece como completada. El abandono solo se registra cuando se confirma voluntariamente, sin inferirlo por un cierre de pestaña.
10. Analizar una campaña y una versión concretas. Revisar los N efectivos, datos faltantes, supuestos, exclusiones e indicadores descriptivos. Documentar decisiones humanas.
11. Exportar CSV original, recodificado, JSON con procedencia, diccionario, historial e informe técnico Markdown. Las exportaciones son por lotes configurables de 1–500 protocolos, inicialmente 100. JSON informa el total y si quedan páginas. Si un lote supera los límites, reducirlo; no se truncará silenciosamente.
12. Registrar evidencia, revisión especializada y cambios. Sellar una nueva versión para volver a aplicar. No mezclar automáticamente los resultados de versiones o campañas diferentes.

## Participante y recuperación

La participación pública es para personas adultas. No requiere Micro ID, nombres, correo ni teléfono. El consentimiento no tiene casillas preseleccionadas. Las variables demográficas son opcionales y se limitan a categorías aprobadas en la campaña.

Al consentir se genera un pseudónimo por campaña y un código privado. Guardar el código permite recuperar en otro navegador, descargar respuestas o retirar la participación. El enlace individual queda consumido y nunca se reasigna. Abrir un enlace, por sí solo, no lo consume.

Las respuestas se guardan en el servidor, con confirmación visible y revisión de concurrencia. Un reintento con la misma referencia no duplica la escritura. Una desconexión conserva las ediciones pendientes en memoria mientras siga abierta la pestaña. **No es posible garantizar la recuperación de una edición nunca recibida por el servidor si se cierra el navegador**: se muestra advertencia cuando hay cambios pendientes. No se guardan respuestas en `localStorage` ni `sessionStorage`; solo referencias opacas para reintentar el inicio y registrar una apertura de esa pestaña.

El código de recuperación es una credencial privada: quien lo tenga puede recuperar esa aplicación. La cookie posterior es HttpOnly, SameSite=Lax y Secure en producción. Enlaces individuales no equivalen a una verificación documental de identidad.

`/investigacion/privacidad` permite exportar o retirar usando el código incluso si se deshabilita el módulo para nuevas campañas. El retiro excluye los protocolos de nuevos análisis y registra una revisión de conservación. No declara una eliminación física automática. No compartir el código, las respuestas ni los archivos privados en redes.

## Colaboración y publicaciones

El administrador concede la autorización general de investigación. El propietario puede asignar edición de un instrumento concreto a una cuenta previamente autorizada como investigador. El resto de sus instrumentos permanece separado.

Un revisor recibe una invitación dirigida a un Micro ID confirmado, válida durante siete días y para una versión específica. Puede guardar revisiones parciales o enviar una valoración completa. No recibe claves, respuestas individuales, campañas ni exportaciones. Las ocho valoraciones de cada reactivo no tienen valores iniciales. El sistema separa borradores y versiones en los indicadores de contenido.

Solo el administrador principal puede publicar una ficha de instrumento, dejando motivo de revisión, fundamentos, límites y referencias. La ficha conserva el carácter experimental. Para asociar una campaña con un artículo se necesita además permiso editorial existente y un artículo público. Solo se muestran campañas abiertas, activas y vigentes; ningún artículo declara por ello validado al instrumento.

## Reversión

Desactivar `RESEARCH_LAB_ENABLED` y reconstruir/volver al despliegue anterior elimina la entrada y bloquea nuevas operaciones del laboratorio. Adicionalmente:

```sql
update public.micro_research_settings set enabled = false where id = true;
```

Conservar tablas, imágenes privadas, consentimientos y respuestas. No ejecutar `DROP TABLE`, borrar candidatos ni restaurar una base completa sobre datos nuevos para desactivar el módulo. Mantener el endpoint y la página de derechos mientras existan datos pendientes de conservación o retiro. Resolver incidentes y acceso a información según el consentimiento y el procedimiento institucional aplicable.

Si rota el secreto, los enlaces originales ya distribuidos siguen verificándose mediante su hash; copiar una invitación anterior con un secreto diferente se bloquea. Retirar únicamente las invitaciones todavía sin utilizar y emitir otras. Conservar el secreto durante reintentos de inicio pendientes: cambiarlo impide derivar nuevamente la misma recuperación a partir de una solicitud que perdió su confirmación.
