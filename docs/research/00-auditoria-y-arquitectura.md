# Laboratorio Psicométrico — auditoría y arquitectura

23 de diciembre de 2026. Trabajo local en `feature/psychometric-research-lab`.

## Estado inicial y protección

Base publicada: `f92c968abf0c7131b86cdccd0f77d9fa08d1bb70`. Se conservaron los cambios locales anteriores del catálogo y asignación de módulos. La metadata Git del checkout anterior dependía de `/private/tmp`, ya eliminado. Se recuperó el historial en un almacén persistente dentro del workspace y se creó un worktree independiente. No se alteró `main`, no se hizo commit ni push.

La huella SHA-256 de los archivos iniciales está en el entregable privado `estado-inicial.json`, fuera de Git. Excluye credenciales y datos personales. La suite inicial ejecutó la compilación Vinext y **149 pruebas, todas aprobadas**. No se consultaron candidatos ni bases de producción.

## Arquitectura encontrada

| Área | Implementación actual | Reutilización / protección |
|---|---|---|
| Frontend | Next 16, React 19, TypeScript, App Router; Vinext/Vite para comprobaciones | Rutas aditivas, componentes y CSS modular |
| Backend | Route Handlers y cliente REST de Supabase | Mismo despliegue Vercel, sin microservicios |
| Persistencia | Migraciones SQL, PostgreSQL, RLS, RPC | Migraciones nuevas y transaccionales |
| Micro ID | Supabase Auth, JWT, perfiles y sesiones activas | `identityUser`, `identityRpc`, sin duplicar usuarios |
| MicroHub | Contratos, organizaciones, espacios, asignaciones | Entrada privada con feature flag; no altera los paquetes existentes |
| Microtalento | Bancos actuales/históricos, ligas individuales, reanudación, calificación y PDF | Adaptador de copia de definiciones; nunca de respuestas |
| Laboratorio existente | Prototipos, revisiones inmutables, muestras y recursos | Se conserva; se reutilizan conceptos y funciones estadísticas compatibles |
| Publicaciones | `blog_posts`, revisión editorial, portadas privadas, lectura mediante RLS | Asociación explícita con campañas; no cambia la autorización editorial |
| Datos clínicos | Reglas propias de titularidad y delegación | No se utilizan como muestras de investigación |
| Diseño | Variables institucionales, navegación y footer; fuente declarada Arial | El nuevo módulo usa `Dubai, Arial, sans-serif`, sin redistribuir una fuente ausente |
| Verificación | Node test runner, PGlite, gateway Auth/Storage ficticio, scripts Playwright | Extender las pruebas reales de SQL, RLS, API y UI |

Las rutas existentes `/micro-id`, `/microhub`, `/microtalento`, `/evaluacion/...`, `/publicaciones/...`, `/proyectos/...` se mantienen. El repositorio inspeccionado no contiene una infraestructura operativa MicroLab de campañas que pueda reutilizarse. No se inventa su existencia a partir del historial de la conversación.

Las definiciones Drizzle están vacías; no son el origen del esquema de Supabase. No se introduce un segundo ORM o base de datos. Las dependencias instaladas incluyen Zod, Recharts y componentes accesibles. Las variables existentes se auditaron por nombre; no se imprimieron valores de secretos.

## Integración propuesta antes de implementar

- Ruta privada `/microhub/laboratorio`: dashboard, instrumentos, banco, versiones, campañas, análisis, evidencia y revisión.
- Rutas públicas de participación bajo `/investigacion/participar/`, sin Micro ID del participante. Los enlaces de invitación usan tokens en el path, con cookies HttpOnly posteriores y política de no referer.
- Esquemas declarativos en `lib/research/schema.ts`; calificación pura y análisis reproducible en módulos independientes. Ningún `eval` ni fórmula ejecutable introducida por usuarios.
- Snapshot inmutable por versión y por aplicación. Reactivos reutilizables tienen versiones propias; editar un banco no modifica una aplicación anterior.
- Respuestas originales, resultados derivados, consentimientos y análisis se almacenan separadamente. No se mezclan campañas/versiones de forma automática.
- RLS y funciones SQL limitan los datos por instrumento. Revisores ven la presentación del instrumento asignado, sin claves ni respuestas. Investigadores trabajan con sus propios instrumentos o aquellos autorizados. Superadministración autoriza colaboradores mediante Micro ID.
- Operaciones públicas privilegiadas se ejecutan exclusivamente desde el servidor; ningún cliente recibe una clave administrativa. Tokens aleatorios se almacenan como hashes, con límites persistentes de solicitudes.
- Estadísticas bajo demanda, con límite explícito de procesamiento y metadatos de muestra, método, exclusiones y algoritmo. Análisis guardados son snapshots, no recálculos al abrir el dashboard.
- Publicaciones solo muestran invitaciones explícitamente asociadas a campañas abiertas y activas. La lectura pública no requiere cuenta.

## Activación y reversión

Dos controles independientes: `RESEARCH_LAB_ENABLED` en servidor y configuración de base de datos. Ambos se crean desactivados. La aceptación de datos reales se mantiene bloqueada por configuración independiente; la demostración usa exclusivamente datos sintéticos.

Reversión operativa: desactivar flags y retirar la entrada sin borrar tablas, versiones ni respuestas. No se ejecutarán migraciones en producción ni borrados irreversibles durante esta implementación. Los scripts de instalación y comprobación se entregarán para revisión.

## Secuencia técnica

1. Esquemas, tablas, RLS, permisos y pruebas de infraestructura.
2. Constructor visual, banco, versiones, calificación y previsualización.
3. Campañas, consentimientos, invitaciones, aplicación, reanudación y concurrencia.
4. Análisis descriptivo, reactivos, consistencia interna, exportaciones y dashboards.
5. Revisión experta, evidencias, publicaciones y adaptador de Microtalento.
6. Recorrido sintético integral, seguridad, regresión, responsive y compilación final.

## Criterios metodológicos

Se implementarán primero descriptivos, omisiones, distribuciones, dificultad de reactivos objetivos, correlación ítem-resto, distractores, alfa, KR-20 y sensibilidad al retirar reactivos, siempre con N efectivo y criterios explícitos. Las puntuaciones no constituyen diagnósticos ni decisiones de selección. La revisión humana documenta exclusiones y cambios.

Omega, modelos factoriales, correlaciones policóricas, TRI, Rasch, DIF, invarianza y baremos requieren modelos/métodos específicos. No se mostrarán valores simulados ni botones que aparenten ejecutarlos. El registro de métodos permitirá incorporarlos sin reconstruir el flujo de aplicaciones. La validez no se deriva automáticamente del N ni de alfa.

Fuentes verificadas para la implementación:

- [NIST: asimetría y curtosis](https://www.itl.nist.gov/div898/handbook/eda/section3/eda35b.htm).
- [SciPy: asimetría corregida](https://docs.scipy.org/doc/scipy/reference/generated/scipy.stats.skew.html) y [curtosis de Fisher corregida](https://docs.scipy.org/doc/scipy/reference/generated/scipy.stats.kurtosis.html).
- [Límites de las estimaciones de confiabilidad](https://pmc.ncbi.nlm.nih.gov/articles/PMC3324779/).
- [Aiken (1985), DOI 10.1177/0013164485451012](https://journals.sagepub.com/doi/10.1177/0013164485451012).
- [Vercel: cabeceras de solicitudes](https://vercel.com/docs/headers/request-headers), para no confiar en direcciones IP suministradas libremente por el cliente.
