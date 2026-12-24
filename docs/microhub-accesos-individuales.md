# Asignación individual de módulos y Laboratorio

Implementación local del 17 de diciembre de 2026. No ejecutada en Supabase de producción.

## Diagnóstico y cambio mínimo de datos

El sistema existente habilitaba los módulos contratados a todos los profesionales de una organización. No existía una asignación individual independiente. Laboratorio se limitaba al superadministrador y sus prototipos no tenían ámbito institucional.

La migración `supabase/migrations/202612170001_user_module_access.sql` agrega una tabla `micro_user_access` por usuario y espacio de trabajo, con listas de módulos y herramientas. También agrega `workspace_id` nullable a `micro_lab_prototypes` y `micro_lab_resources`. Es necesario para delegar Laboratorio sin mezclar sus bibliotecas. Los registros globales anteriores mantienen `workspace_id = null` y continúan reservados a superadministración.

No agrega servicios de identidad ni duplica organizaciones, contratos, usuarios o resultados. No cambia columnas de baterías, sesiones, respuestas, resultados ni PDF. No elimina registros. Reutiliza las funciones y políticas de autorización existentes.

## Compatibilidad y autorización

- La migración conserva una sola vez las asignaciones institucionales previas según sus contratos, incluso cuando un contrato esté temporalmente suspendido. No concede Laboratorio automáticamente.
- Una membresía creada después de esta migración comienza sin módulos. Debe recibir una asignación explícita.
- Cada solicitud sigue verificando identidad/sesión activa, membresía, espacio, estado del módulo y vigencia comercial, además de la nueva asignación. Una asignación no reactiva un servicio vencido o suspendido.
- `modules = ['microtalento']` habilita las operaciones existentes de Talento. No concede Laboratorio.
- `tools = ['microtalento.laboratory']` habilita solo Laboratorio, sin acceso a las operaciones ni resultados de evaluaciones.
- Un usuario puede tener asignaciones distintas en varios espacios; cambiar de espacio cambia las herramientas visibles y sus datos.
- Los administradores institucionales pueden asignar módulos contratados a otros miembros de su ámbito. No pueden autoasignarse, modificar otras instituciones ni conceder o retirar Laboratorio. Su delegación corresponde al superadministrador porque permite revisar bancos e información técnica interna.
- Superadministración conserva MicroAdmin, Laboratorio global y Fiabilidad interna. No se amplía su acceso a resultados confidenciales: siguen aplicándose las reglas clínicas previas.

Las tarjetas, navbar, pestañas y accesos secundarios se filtran desde el mismo contexto de autorización. El servidor verifica permisos antes de cargar herramientas y en cada API. Supabase mantiene RLS y RPC protegidas; ocultar controles no constituye el mecanismo de seguridad.

Laboratorio utiliza `X-Microhub-Workspace` como ámbito solicitado. La cabecera no concede permisos: JWT, servicio, asignación y RLS se comprueban en cada petición. Un usuario no root sin cabecera no obtiene datos globales. Con varias instituciones, una API sin ámbito explícito se rechaza. La revocación se aplica inmediatamente en API/RLS; la interfaz renueva el contexto al enfocar la ventana y periódicamente.

## Aplicar después de revisión y autorización

1. Confirmar primero que están instaladas las migraciones anteriores, hasta `202612160004`. Conservar el respaldo privado autorizado y comprobar el proyecto/ambiente de destino.
2. Ensayar en staging. Ejecutar **una sola vez** el contenido completo de `202612170001_user_module_access.sql` en SQL Editor. Contiene una transacción; no ejecutar fragmentos ni sustituir RLS por políticas abiertas.
3. Ejecutar la comprobación de solo lectura `supabase/setup/09_verificar_accesos_individuales.sql`.
4. Publicar el código compatible únicamente cuando se autorice. No desplegar el código antes de la migración: depende de las nuevas funciones RPC.
5. En **MicroAdmin → Usuarios → Asignar módulos y herramientas por usuario**, elegir espacio y usuario, seleccionar módulos/herramientas y guardar. Dejar todas las casillas vacías revoca sus herramientas. La membresía y el contrato se administran en los controles anteriores.
6. Verificar con cuentas ficticias: usuario sin asignaciones; Talento sin Laboratorio; Laboratorio sin Talento; revocación; dos instituciones; administrador general. Nunca usar respuestas reales como datos de QA.

No se necesitan nuevas variables de entorno ni claves administrativas en el navegador. El cambio del catálogo de tarjetas no requiere SQL adicional.

## Verificación automatizada

`tests/user-access.test.mjs` ejecuta las migraciones reales y RLS en PostgreSQL/PGlite. Comprueba compatibilidad de sesiones anteriores, asignaciones explícitas, acceso REST directo, URL/API, bibliotecas por espacio, revocación con JWT existente, restricciones de administradores y conservación de facultades de root.

`scripts/verify-user-access.mjs` recorre la interfaz en Chrome y WebKit con datos sintéticos. Utiliza la misma compilación local y variables ficticias descritas en `microtalento-catalogo.md`. Debe ejecutarse sin otros scripts que ocupen 4881/4892.

```bash
node --test tests/user-access.test.mjs
E2E_PLAYWRIGHT_MODULE=/ruta/a/playwright/index.mjs \
E2E_WEBKIT=/ruta/a/webkit/pw_run.sh \
EVALUATION_PRESENTATION_SECRET=qa-stable-key-not-real \
node scripts/verify-user-access.mjs
npm test
npm run lint
```

## Reversión

Ante un fallo de la transacción, PostgreSQL revierte la migración completa. Después de una aplicación exitosa, conservar la tabla de asignaciones y las columnas de ámbito; no borrarlas ni convertir registros institucionales en globales. Se puede volver al frontend anterior manteniendo las restricciones de servidor/RLS, lo que conserva una autorización restrictiva aunque el frontend anterior muestre enlaces no autorizados. La retirada de la migración completa requiere una migración compensatoria revisada que restaure las funciones/políticas anteriores desde control de versiones, conservando previamente todas las asignaciones y ámbitos. No se proporciona un borrado automático.
