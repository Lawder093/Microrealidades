# Supabase pendiente — Microrealidades / Publicaciones

Trabajar en el proyecto de Supabase de **Microrealidades**. No ejecutar estos archivos en Escultista.

El commit anterior (`b200a95`, demo pública e imagen de Inicio) no agregó SQL. Seguían pendientes las migraciones de MicroID, instituciones, MicroAdmin y gestor editorial del sprint anterior. Este paquete reúne esas migraciones y la ampliación del archivo editorial de este cambio.

## Lo que debes hacer, en orden

1. En Supabase abre **SQL Editor → New query**. Abre `01_INSTALAR_PENDIENTES.sql`, copia **todo su contenido** y ejecútalo. No pegues el nombre ni la ruta del archivo. Instala los permisos, instituciones, módulos, panel administrativo, blog y almacenamiento privado. Requiere las tablas históricas de Microtalento; si faltan se detiene antes de hacer cambios.
2. Registra y confirma tu cuenta desde `/registro`, si aún no existe. Abre `02_ASIGNAR_MI_CUENTA.sql` y reemplaza **solo** `TU_CORREO_AQUI` por el correo de esa cuenta. Pega y ejecuta el archivo completo. Te asigna el panel del propietario; no asigna ese rol a nuevos registros.
3. Abre y ejecuta completo `03_IMPORTAR_312_PUBLICACIONES.sql`. Publica las **312 entradas públicas** de Escultista con sus autorías, fechas, categorías, etiquetas, contenido y portadas. No modifica Escultista. Repetirlo no duplica entradas ni sobrescribe ediciones o publicaciones retiradas en Microrealidades. Si encuentra una ruta ya ocupada por otra entrada, revierte la importación y muestra el conflicto para revisarlo.
4. Ejecuta `04_COMPROBAR.sql`. Debes ver 312 entradas importadas, tu correo como propietario, RLS activo y los dos buckets con `public = false`. Conserva los conteos de baterías y aplicaciones para compararlos con los anteriores.

No necesitas ejecutar otra vez cada migración individual: el archivo 01 ya las reúne, en orden, dentro de una transacción. Se verificó que admite repetición. Antes de intervenir la base que uses con personas reales, conserva su respaldo habitual.

## Ajustes fuera de SQL

- Vercel → proyecto Microrealidades → Settings → Environment Variables: `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` deben pertenecer al mismo proyecto de Supabase. `SUPABASE_SECRET_KEY` (o `SUPABASE_SERVICE_ROLE_KEY`) es privada y solo va en servidor. No copies llaves de Escultista. `NEXT_PUBLIC_SITE_URL` debe ser `https://microrealidades-4iw3.vercel.app` o tu dominio definitivo.
- Supabase → Authentication → URL Configuration: Site URL = el dominio de Microrealidades. Agrega `https://microrealidades-4iw3.vercel.app/auth/confirm**` y las rutas de retorno de ese dominio a Redirect URLs (si usas otro dominio, reemplázalo). El flujo de recuperación actual vuelve a `/micro-id/recuperar`; las invitaciones a `/micro-id/invitacion`.
- Si cambias variables en Vercel, vuelve a desplegar. Si solo ejecutas SQL, actualiza la página; el archivo ya notifica la recarga del esquema.
- No hay llaves nuevas para este cambio. No hagas públicos los buckets `evaluaciones-pdf` ni `microrealidades-editorial`.

## Pruebas para la noche

- Sin sesión: Inicio → Publicaciones; buscar por título o autor, filtrar categoría/etiqueta, ordenar y cargar más entradas. Abrir un artículo, revisar imágenes, tablas, enlaces y volver al archivo.
- En teléfono (aprox. 390 px): abrir menú, entrar a Publicaciones y repetir la lectura sin desbordamiento horizontal.
- Con tu cuenta: `/publicaciones/gestor`; crear un borrador, previsualizarlo, publicarlo, destacarlo, editarlo y retirarlo. Verificar cada cambio en una ventana sin sesión.
- Con una cuenta normal: intentar entrar al gestor. No debe obtener acceso editorial por registrarse ni por modificar su perfil.
- MicroHub/Microtalento: ingresar, generar una batería y un enlace ficticio, completar una aplicación de prueba y revisar su PDF. Las migraciones no eliminan baterías, sesiones ni reportes históricos.

## Alcance de la copia

Las entradas son una copia independiente y editable en Microrealidades; no es una sincronización automática con Escultista. Las 277 portadas y las imágenes internas conservan sus URLs públicas del almacenamiento de Escultista. Las nuevas portadas que subas desde Microrealidades usan su propio bucket privado. Los enlaces entre entradas que se identificaron en el archivo se adaptaron a `/publicaciones/...`. Ocho imágenes internas ya eran inaccesibles en la fuente (403); en su lugar se muestra una nota de archivo para evitar imágenes rotas. Las rutas y artículos afectados están en `content/escultista/recursos-pendientes.json`, por si deseas recuperar esos originales después. Las 277 referencias de portada están disponibles.

La implementación conserva un solo botón Publicaciones en el navbar y las rutas `/publicaciones`, `/publicaciones/[slug]`, `/publicaciones/gestor` y perfiles de autor. `/blog` y `/blog/[slug]` mantienen sus redirecciones existentes.

Para regenerar los SQL tras modificar el archivo fuente: `npm run blog:sql`.
