# QA local: catálogo de Microtalento y accesos de MicroHub

Fecha: 17 de diciembre de 2026. Rama: `feature/microhub-user-access`.

## Resultado y alcance

Implementación local y sin commit, push, despliegue ni ejecución de SQL en producción. No se consultaron ni modificaron candidatos reales en estos recorridos.

El catálogo muestra ocho tarjetas con los nombres y descripciones solicitados. Los metadatos de presentación se mantienen separados de las instrucciones y versiones internas. Las capturas proceden de la interfaz real del candidato, recortadas al enunciado y sus opciones, con márgenes simétricos, sin selección ni datos personales. Ocho archivos WebP de 1100 × 500, con carga diferida y diálogo informativo. Los conteos reales son 24, 30, 30, 30, 30, 30, 30 y 30 reactivos.

El ajuste independiente de permisos agrega asignación por usuario/espacio y delegación de Laboratorio. Esos controles se verifican en API/RPC/RLS. Su migración está preparada y probada localmente; todavía requiere revisión y ejecución autorizada en el ambiente de destino. El catálogo por sí solo no requiere SQL.

## Verificaciones

| Comprobación | Resultado |
|---|---|
| `npm test` (compilación Vinext y pruebas automatizadas) | 149 aprobadas, 0 fallidas |
| Compilación Next para Vercel, con variables ficticias | Correcta |
| ESLint | Correcto |
| `git diff --check` | Correcto |
| Catálogo en Chrome y WebKit | 8 correspondencias, 8 modales por navegador; imágenes íntegras; foco contenido, Escape y retorno del foco |
| Responsive del catálogo | 1720 px: 3 columnas; 900 px: 2; 390/320 px: 1; sin desbordamiento horizontal |
| Vistas previas | Sin escrituras ni creación de sesiones; solo imagen estática |
| Creación de batería desde tarjetas | Ocho identificadores correctos persistidos en ambos navegadores |
| Flujo completo del candidato, Chrome de escritorio y WebKit móvil | Ocho pruebas, 234 respuestas en cada aplicación, siete pausas, recuperación tras recarga y reintento del envío |
| PDF de ambos candidatos sintéticos | Descarga autorizada; SHA-256 coincide con el guardado; 10 páginas y 8 interpretaciones |
| Accesos en Chrome y WebKit | Usuario vacío; Talento sin Laboratorio; asignación real desde MicroAdmin; Laboratorio sin evaluaciones; revocación; dos instituciones aisladas; facultades de root conservadas |
| Responsive de asignación/Laboratorio | 320/390/768/1440 px según pantalla, sin desbordamiento |
| SQL de comprobación de accesos | 10 comprobaciones verdaderas sobre migraciones reales en PostgreSQL/PGlite local |

Las pruebas de acceso incluyen restricciones directas de REST/RPC/API y una sesión anterior conservada. Las regresiones comprueban integridad de respuestas, protección de ligas y generación de PDF. Los archivos de los motores, los reactivos, las opciones, las interpretaciones, el generador PDF y el catálogo histórico de baterías no se modificaron. No se agregaron dependencias del producto.

## Ejecución reproducible

- `docs/microtalento-catalogo.md`: metadatos, capturas y comandos de QA visual.
- `docs/microhub-accesos-individuales.md`: arquitectura de autorización, migración, instrucciones y reversión.
- `scripts/capture-talent-catalog.mjs --capture`: genera las ocho imágenes desde sesiones sintéticas locales.
- `scripts/capture-talent-catalog.mjs --verify`: comprueba tarjetas, modales, selección y creación de batería.
- `scripts/verify-user-access.mjs`: prueba asignación real, visibilidad y revocación desde la interfaz.
- `scripts/verify-evaluation-browsers.mjs`: recorrido completo con `E2E_CANDIDATE_ONLY=1`, `E2E_PROFILES=Chrome-desktop,WebKit-mobile` y HTTPS local.

Las evidencias temporales están en `/private/tmp/microtalento-catalog-qa`, `/private/tmp/microhub-user-access-ui` y `/private/tmp/microtalento-catalog-candidate`. Usan datos ficticios. No se deben sustituir las claves de QA por credenciales reales.

## Límites

No se probó en un teléfono físico. WebKit móvil utiliza emulación y no equivale a una validación directa en Safari de iOS. No se afirma validez psicométrica a partir de estas pruebas de software. Las capturas representan un ejemplo de cada instrumento; el orden real de preguntas/opciones puede variar por aplicación. La comprobación SQL local no certifica la configuración de producción.

## Archivos creados o modificados

- `app/api/admin/laboratorio/route.ts`
- `app/api/ecosystem/access/route.ts`
- `app/api/ecosystem/admin/route.ts`
- `components/admin/laboratory-panel.tsx`
- `components/ecosystem-provider.tsx`
- `components/micro-admin.tsx`
- `components/microhub-workbench.tsx`
- `components/module-catalog.tsx`
- `components/site-header.tsx`
- `components/super-battery-01.tsx`
- `components/talent-test-catalog.module.css`
- `components/talent-test-catalog.tsx`
- `components/user-access-form.tsx`
- `docs/microhub-accesos-individuales.md`
- `docs/microtalento-catalogo.md`
- `docs/qa/2026-12-17-catalogo-y-accesos.md`
- `lib/ecosystem-server.ts`
- `lib/ecosystem.ts`
- `lib/laboratory-server.ts`
- `lib/module-access.ts`
- `lib/talent-catalog.ts`
- `public/images/microtalento/catalogo/acompanamiento-infantil.webp`
- `public/images/microtalento/catalogo/aria-autismo.webp`
- `public/images/microtalento/catalogo/capturas.json`
- `public/images/microtalento/catalogo/comportamiento-laboral.webp`
- `public/images/microtalento/catalogo/etica-profesionalismo.webp`
- `public/images/microtalento/catalogo/intervencion-profesional.webp`
- `public/images/microtalento/catalogo/liderazgo-equipos.webp`
- `public/images/microtalento/catalogo/rasgos-laborales.webp`
- `public/images/microtalento/catalogo/vinculo-terapeutico.webp`
- `scripts/capture-talent-catalog.mjs`
- `scripts/verify-ecosystem-e2e.mjs`
- `scripts/verify-evaluation-browsers.mjs`
- `scripts/verify-leadership-e2e.mjs`
- `scripts/verify-microhub-workbench.mjs`
- `scripts/verify-user-access.mjs`
- `supabase/migrations/202612170001_user_module_access.sql`
- `supabase/setup/09_verificar_accesos_individuales.sql`
- `tests/ecosystem-db.mjs`
- `tests/ecosystem-gateway.mjs`
- `tests/laboratory-api.test.mjs`
- `tests/leadership-api.test.mjs`
- `tests/site-header-access.test.mjs`
- `tests/talent-catalog.test.mjs`
- `tests/talent-contact.test.mjs`
- `tests/user-access.test.mjs`
