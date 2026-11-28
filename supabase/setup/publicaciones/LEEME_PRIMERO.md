# Supabase pendiente — Microrealidades / Publicaciones

El blog reutiliza el formato de Escultista: tarjetas, buscador, filtros, ordenación, carga progresiva y lectura de artículos. El contenido queda libre para publicaciones propias de Microrealidades. Este paquete no contiene entradas, imágenes ni información de Escultista.

## Pasos en Supabase

Trabajar en el proyecto de **Microrealidades**:

1. En **SQL Editor → New query**, pega y ejecuta el contenido completo de `01_INSTALAR_PENDIENTES.sql`. Reúne los pendientes de MicroID, instituciones, MicroAdmin, permisos, almacenamiento privado y estructura editorial. Requiere las tablas históricas de Microtalento. Conserva los datos existentes y no agrega artículos.
2. Registra y confirma tu cuenta desde `/registro`, si aún no existe. En `02_ASIGNAR_MI_CUENTA.sql` cambia únicamente `TU_CORREO_AQUI` por tu correo. Pega y ejecuta el archivo completo para habilitar tu panel de propietario.
3. Ejecuta `03_COMPROBAR.sql`. Revisa tu cuenta, RLS y los dos buckets con `public = false`. Un blog nuevo debe tener cero publicaciones; si ya tenías artículos propios, se conservan.

Copia el **contenido de los archivos**, no sus rutas. El commit de la demo pública anterior (`b200a95`) no necesitaba SQL; el archivo 01 reúne los pendientes del sprint del ecosistema y del formato editorial.

El antiguo `03_IMPORTAR_312_PUBLICACIONES.sql` fue retirado: no debes ejecutarlo. Si llegaste a ejecutarlo antes de esta corrección, `04_RETIRAR_COPIA_ANTERIOR.sql` elimina únicamente entradas identificadas como aquella copia de Escultista. Conserva las publicaciones propias y no cambia usuarios, evaluaciones ni reportes. No es necesario usarlo si no hiciste la importación.

## Configuración y pruebas

- Vercel: las variables `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` y la llave privada `SUPABASE_SECRET_KEY` (o `SUPABASE_SERVICE_ROLE_KEY`) deben corresponder al mismo proyecto de Microrealidades. No hay llaves nuevas.
- `NEXT_PUBLIC_SITE_URL`: `https://microrealidades-4iw3.vercel.app` o tu dominio definitivo. En Supabase Authentication configura ese Site URL y permite los retornos `/auth/confirm**`, `/micro-id/recuperar` y `/micro-id/invitacion` de ese dominio.
- Si cambias variables, vuelve a desplegar. Si solo ejecutas SQL, actualiza la página. Los buckets de PDFs y portadas deben permanecer privados.
- En `/publicaciones/gestor`, crea un borrador propio, previsualízalo y publícalo. Comprueba desde una ventana sin sesión que aparece en `/publicaciones`; prueba búsqueda, filtros, ordenación, edición, destacado y retirada.
- En móvil (390 px), comprueba menú, filtros y lectura sin desplazamiento horizontal. Una cuenta registrada normal no obtiene permisos editoriales automáticamente.
- Para la regresión de Microtalento, usa datos ficticios: crear batería, generar liga, completar evaluación y descargar su PDF.

Para regenerar los SQL de estructura: `npm run blog:sql`. Este comando no importa contenido ni se conecta a Supabase.
