# Laboratorio Psicométrico — informe de implementación

24 de diciembre de 2026. Rama `feature/psychometric-research-lab`. Base inspeccionada: `f92c968abf0c7131b86cdccd0f77d9fa08d1bb70`.

La implementación funcional está en el worktree independiente `/Users/lawder/.codex/worktrees/psychometric-research-lab/MicroWeb`. No se hizo commit, push, despliegue ni ejecución de estas migraciones en una base de producción. Las respuestas de candidatos reales no se utilizaron para las pruebas.

## Funcionalidades implementadas

| Área | Implementación |
|---|---|
| Acceso e integración | Entrada privada en MicroHub; permisos de Micro ID verificados en servidor/RLS; doble feature flag desactivado por defecto; autorización de colaboradores por el administrador |
| Panel de investigación | Contadores de invitaciones, aperturas, pseudónimos, aplicaciones, estados, completitud y duración; filtros por periodo, instrumento, versión, campaña, área y etapa; renovación de recepción cada 30 segundos al mantener la vista visible |
| Constructor visual | Identificación, autoría, fundamento, dimensiones/subdimensiones, bloques, indicadores, doce tipos de reactivo, navegación, aleatorización, ponderación, inversión, calificación y faltantes |
| Banco institucional | Reactivos con autoría, referencias, estados, revisiones inmutables y trazabilidad de uso por campaña/versión; incorporación de copias a instrumentos |
| Versiones | Borrador con control de concurrencia, duplicación, sellado, hash, historial, previsualización y recuperación como nuevo borrador; aplicaciones anteriores intactas |
| Campañas | Una o varias versiones congeladas, consentimiento exacto, fechas, población, meta, retención, variables opcionales y modalidades abierta, privada o por invitación |
| Invitaciones | Enlaces individuales no reasignables, enlaces compartidos autorizados, QR SVG generado en servidor y textos para compartir manualmente; retiro de invitaciones sin uso |
| Participación | Consentimiento y mayoría de edad separados; una pregunta por pantalla; progreso; navegación; omisión de opcionales; guardado confirmado; recuperación mediante código privado; abandono voluntario; finalización explícita |
| Calificación | Validación y cálculo en servidor, operaciones declarativas permitidas, claves protegidas, resultados separados de respuestas y versión exacta aplicada |
| Investigación | Descriptivos, distribuciones, faltantes, suelo/techo, dificultad objetiva, distractores, discriminación, ítem-resto, alfa, alfa al retirar, KR-20 y matriz de Pearson con N efectivo |
| Revisión especializada | Invitación dirigida a Micro ID y versión concreta; ocho criterios por reactivo; borradores y envíos completos; observaciones; V de Aiken y acuerdo exacto cuando hay datos suficientes |
| Ciclo científico | Etapas documentadas, evidencia y decisiones versionadas, limitaciones y publicación controlada de fichas experimentales |
| Editorial | Asociación explícita con publicaciones existentes; permiso editorial independiente; invitaciones públicas únicamente para campañas abiertas, activas y vigentes |
| Exportación | CSV original/recodificado, JSON con procedencia, diccionario, historial e informe técnico Markdown; cualitativas con autorización separada; lotes y límites explícitos |
| Privacidad | Pseudónimos por campaña, ningún nombre/correo/teléfono de participante, imágenes privadas, retiro y copia de respuestas, revisión de conservación; no rastreadores de respuestas ni servicios externos de QR |
| MicroTalento | Adaptadores de copia de todas las definiciones disponibles; los motores, algoritmos operativos, candidatos, baterías y PDF existentes se conservan |

El estado científico del instrumento no cambia automáticamente por activar una campaña o alcanzar un número de aplicaciones. Una ficha publicada sigue identificándose como experimental. Una cifra de consistencia interna no declara validez ni utilidad diagnóstica.

## Arquitectura y rutas

Las pantallas de `components/research` utilizan esquemas comunes de `lib/research`, una API privada administrativa y una API de participación. Supabase sigue siendo la infraestructura de persistencia y autenticación. Se reutilizan el sistema editorial, auditoría administrativa, componentes de navegación y diseño existentes.

- `/microhub/laboratorio`: espacio de investigación autorizado.
- `/microhub/laboratorio/invitacion`: aceptación de revisión especializada.
- `/investigacion/participar/[slug]`: campaña abierta o recuperación.
- `/investigacion/participar/[slug]/invitacion/[token]`: invitación individual.
- `/investigacion/participar/[slug]/privado/[token]`: enlace compartido privado.
- `/investigacion/instrumentos/[slug]`: ficha experimental publicada por el administrador.
- `/investigacion/privacidad`: recuperación, copia y retiro, también cuando se desactiva el laboratorio para nuevas campañas.
- `/api/investigacion/acceso`, `/admin`, `/participar` y `/media`: endpoints del módulo.

El modelo añade 28 tablas con RLS, snapshots JSONB validados, restricciones relacionales, índices, protección de registros inmutables y control de concurrencia. No añade otra base de datos ni duplica cuentas Micro ID. Los detalles están en [Modelo y métodos](02-modelo-metodos-y-limites.md).

## Seguridad aplicada

Las tablas nuevas no aceptan escrituras directas de `anon` ni `authenticated`. Las funciones administrativas verifican identidad activa, rol y alcance. La función privilegiada de participación solo se concede a `service_role` y se invoca desde el servidor. El participante recibe un DTO positivo sin claves, rúbricas, pesos ni inversiones. El revisor solo recibe las versiones autorizadas y sus observaciones.

Los tokens se guardan como hashes, las invitaciones utilizadas no se reciclan y el código de recuperación es una credencial privada. Se utiliza una cookie HttpOnly/SameSite y Secure en producción. Los endpoints sensibles tienen límites persistentes de solicitudes, validación y límites de tamaño; la participación verifica el mismo origen. Las exportaciones no se cachean y los CSV neutralizan fórmulas de hojas de cálculo. No se registran respuestas en la bitácora administrativa.

El procesamiento de imágenes verifica contenido real, tamaño y píxeles, genera WebP y utiliza un bucket privado. El acceso requiere propietario, revisión de una versión autorizada o capacidad privada de participante. Los derechos sobre respuestas se mantienen operativos aunque se desactive la recopilación.

La conservación y eliminación física continúan sujetas a un procedimiento humano. Resolver una solicitud no afirma que los datos ya fueron borrados. Tampoco se declara certificación normativa, pentest concluido, cifrado en reposo verificado o seguridad comprobada de una instancia remota de Supabase.

## Dependencias

Se agregó `qrcode` 1.5.4 y su paquete de tipos para generar QR en servidor, sin rastreadores ni una dependencia de QR en el cliente. Se reutilizan Zod, Recharts y `sharp` existentes. No se introduce un motor estadístico externo ni ejecución de fórmulas de usuario.

La auditoría inicial encontró dependencias vulnerables. Se actualizaron Next a 16.5.3, React/React DOM/React Server DOM a 19.2.9, Zod a 4.6.7 y herramientas compatibles de compilación, además de parches transitivos. La actualización de React Server DOM y Vite responde a avisos verificados: [React Server Components](https://github.com/advisories/GHSA-xqc2-xf4c-x3h3) y [Vite](https://github.com/advisories/GHSA-p4f5-76q4-ffq7). La configuración de Vercel sigue compilando con Next.

`npm audit --omit=dev` reportó **0 vulnerabilidades**. La auditoría completa conserva **8 hallazgos en herramientas de desarrollo: 6 moderados y 2 altos, ninguno crítico**, ligados a Vinext/Drizzle y sus dependencias. Las soluciones propuestas por npm incluyen cambios incompatibles; no se aplicó `audit fix --force` ni una sustitución mayor de esos sistemas. No debe interpretarse la auditoría de runtime como una certificación general de seguridad, ni publicarse el servidor de desarrollo como sustituto de Vercel.

## Verificación realizada

| Comprobación | Resultado |
|---|---|
| Estado inicial | Compilación Vinext y 149 pruebas aprobadas antes de implementar |
| Regresión final `npm test` | Compilación Vinext y **177 pruebas aprobadas; 0 fallas** |
| Pruebas nuevas | Esquemas, RLS, SQL de instalación/verificación, API, persistencia, concurrencia, retiro, imágenes privadas, adaptadores y métodos de referencia |
| TypeScript y producción | `next build` aprobado con comprobación TypeScript y generación de rutas |
| Lint completo | 0 errores; dos advertencias en navegación existente, fuera del laboratorio |
| Chrome 159 | Recorrido completo aprobado, sin excepciones de JavaScript |
| WebKit 26 | Mismo recorrido aprobado, sin excepciones de JavaScript |
| Responsive | 320, 390, 768 y 1440 px, sin desbordamiento horizontal del documento |
| Firefox automatizado | **Pendiente**: el proceso no logró iniciar su compositor en este macOS; `sandbox_extension_issue_file_to_process` y `RenderCompositorSWGL failed mapping default framebuffer`. No se alcanzó a probar la aplicación en ese motor |
| Dispositivos físicos | No disponibles; no se declara comprobación en iPhone/Android real |
| Supabase remoto | No se ejecutaron migraciones ni se inspeccionaron respuestas reales; falta la verificación del entorno de pruebas remoto |

El recorrido de navegador crea un instrumento ficticio desde la interfaz, define tres reactivos y una dimensión, previsualiza sin crear sesiones, sella la primera versión, crea el consentimiento y la campaña, genera invitación y QR, participa desde una pantalla móvil, responde, recarga y recupera en otro navegador, confirma el envío, consulta resultados reales, exporta y sella una segunda versión conservando la primera aplicación.

Además provoca una desconexión y una pérdida de confirmación después del guardado para comprobar reintentos idempotentes. Se verifica que la recepción del panel se actualice al regresar a Investigación y muestre la aplicación recién completada. Un usuario normal conserva su catálogo y recibe denegación al intentar entrar por URL. Los fallos de red provocados son parte del ensayo y se manejan; no se presentan como errores de calificación.

Las pruebas estadísticas utilizan valores de referencia para media, varianza N−1, asimetría y exceso de curtosis corregidos, Pearson, alfa/KR-20, inversión, faltantes y V de Aiken. La presencia de respuestas abiertas se cuenta sin incorporar su texto al análisis. Las pruebas editoriales comprueban permisos, ficha experimental sin claves, evidencia y desaparición de invitaciones al cerrar una campaña.

De los 326 archivos registrados inicialmente, 322 mantienen su SHA-256. Los cuatro cambios de integración son la página MicroHub, el artículo público, el contenedor de MicroHub y el cargador TypeScript de pruebas. Paquetes y declaración generada de Next se documentan por separado. No se modificaron motores de evaluación, reactivos operativos ni PDF. El inventario completo está en [Archivos modificados](03-archivos-modificados.md).

## Reproducción local de QA

```sh
npm ci
npm test
npm run lint
```

Para el navegador, compilar Next con las credenciales exclusivamente ficticias del gateway:

```sh
NEXT_PUBLIC_SUPABASE_URL=https://127.0.0.1:4881 \
SUPABASE_URL=https://127.0.0.1:4881 \
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=qa-public-key \
SUPABASE_SECRET_KEY=qa-service-key-never-production \
RESEARCH_LAB_ENABLED=true \
RESEARCH_TOKEN_SECRET=qa-only-research-key-not-for-production-0001 \
npx next build

E2E_BROWSER=chromium node scripts/research/verify-browser.mjs
E2E_BROWSER=webkit node scripts/research/verify-browser.mjs
```

El script levanta un PostgreSQL/PGlite temporal con todas las migraciones, Auth/Storage ficticios, TLS local y Next de producción. No apunta a una base remota. Requiere OpenSSL, puertos locales 4881/4892/4893 libres y Playwright disponible mediante `E2E_PLAYWRIGHT_MODULE`; en este equipo se reutilizó el runtime de herramientas. Chrome utiliza la instalación de macOS. Para WebKit/Firefox instalar los motores de Playwright y usar el mismo `PLAYWRIGHT_BROWSERS_PATH`. `E2E_OUTPUT` permite elegir la carpeta de resultados. No usar estas credenciales sintéticas en un despliegue real.

Firefox se puede repetir con `E2E_BROWSER=firefox` en un entorno donde el motor pueda iniciar. La sesión sintética y el JSON de exportación del recorrido se entregan como material de verificación, no como evidencia psicométrica ni respuestas de personas reales.

## Activación pendiente, reversión y primer pilotaje

Los cuatro SQL y sus consultas de preflight/verificación están preparados, **no ejecutados en Supabase de producción**. Seguir [Activación y operación](01-activacion-y-operacion.md): aplicar en pruebas, verificar RLS, configurar el secreto de investigación y ambos flags, autorizar colaboradores y repetir el flujo conectado al Supabase de pruebas real. Conservar `allow_real_data=false` hasta la revisión ética, de seguridad e institucional correspondiente.

La reversión operativa consiste en desactivar los flags y volver al despliegue anterior, conservando los datos y el endpoint de derechos. No requiere borrar tablas o restaurar una base sobre respuestas nuevas. Los permisos de MicroTalento y las variables de aleatorización/acceso existentes deben conservarse.

Antes del primer pilotaje real: definir constructo, interpretaciones y usos propuestos; revisar reactivos con especialistas; fijar instrumento, consentimiento, población y plan de análisis; justificar la muestra; determinar tratamiento de faltantes y exclusiones; comprobar derechos/recuperación con el equipo y verificar proveedores, respaldos y acceso. No utilizar puntuaciones experimentales como única base para decisiones clínicas o laborales de alto impacto.

## Pendientes científicos e institucionales

Omega, AFE/AFC, análisis paralelo, policóricas/tetracóricas, TRI/Rasch, DIF, invarianza, normas y test-retest con vínculo autorizado permanecen como extensiones documentadas: **no están implementados ni se muestran valores simulados**. También quedan pendientes Firefox, dispositivos físicos, revisión remota de Supabase, procedimientos definitivos de eliminación y condiciones para datos reales. Dubai se declara como fuente con fallback; falta un archivo licenciado en el repositorio.

Estas limitaciones no sustituyen funcionalidades esenciales por pantallas ficticias: el constructor, aplicación, persistencia, calificación, análisis clásico, revisión, exportación y controles descritos funcionan en el entorno de QA conectado al código real. Su activación sobre infraestructura remota requiere la revisión indicada.
