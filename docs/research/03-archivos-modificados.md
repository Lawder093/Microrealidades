# Archivos de esta implementación

Los cambios anteriores del catálogo y de asignaciones individuales se conservaron. Esta lista separa la implementación nueva de esas modificaciones previas.

## Archivos existentes modificados

- `app/microhub/page.tsx`
- `app/publicaciones/[slug]/page.tsx`
- `components/microhub-workbench.tsx`
- `next-env.d.ts`
- `package-lock.json`
- `package.json`
- `tests/load-typescript.mjs`

`next-env.d.ts` incorpora la declaración generada por la versión actualizada de Next. El cargador de pruebas ahora transmite el nombre real del archivo al compilador TypeScript; no interpreta archivos `.ts` como JSX.

## Archivos nuevos

- `app/api/investigacion/acceso/route.ts`
- `app/api/investigacion/admin/route.ts`
- `app/api/investigacion/media/route.ts`
- `app/api/investigacion/participar/route.ts`
- `app/investigacion/instrumentos/[slug]/page.tsx`
- `app/investigacion/participar/[slug]/invitacion/[token]/page.tsx`
- `app/investigacion/participar/[slug]/page.tsx`
- `app/investigacion/participar/[slug]/privado/[token]/page.tsx`
- `app/investigacion/privacidad/page.tsx`
- `app/microhub/laboratorio/invitacion/page.tsx`
- `app/microhub/laboratorio/page.tsx`
- `components/research/analysis.tsx`
- `components/research/bank.tsx`
- `components/research/builder.tsx`
- `components/research/campaigns.tsx`
- `components/research/client-utils.ts`
- `components/research/entry.tsx`
- `components/research/evidence.tsx`
- `components/research/field.tsx`
- `components/research/item-editor.tsx`
- `components/research/overview.tsx`
- `components/research/participant.tsx`
- `components/research/preview.tsx`
- `components/research/privacy.tsx`
- `components/research/publication-invitations.tsx`
- `components/research/question.tsx`
- `components/research/research.module.css`
- `components/research/reviewer-invitation.tsx`
- `components/research/workbench.tsx`
- `docs/research/00-auditoria-y-arquitectura.md`
- `docs/research/01-activacion-y-operacion.md`
- `docs/research/02-modelo-metodos-y-limites.md`
- `docs/research/03-archivos-modificados.md`
- `docs/research/04-informe-final.md`
- `docs/research/README.md`
- `lib/research/adapters.ts`
- `lib/research/client-types.ts`
- `lib/research/exports.ts`
- `lib/research/schema.ts`
- `lib/research/scoring.ts`
- `lib/research/server.ts`
- `lib/research/statistics.ts`
- `scripts/research/verify-browser.mjs`
- `supabase/migrations/202612230001_research_core.sql`
- `supabase/migrations/202612230002_research_workflows.sql`
- `supabase/migrations/202612230003_research_participation.sql`
- `supabase/migrations/202612230004_research_integrity.sql`
- `supabase/setup/research/00_preflight.sql`
- `supabase/setup/research/01_verificar.sql`
- `tests/research-adapters.test.mjs`
- `tests/research-api.test.mjs`
- `tests/research-core.test.mjs`
- `tests/research-fixtures.mjs`
- `tests/research-media.test.mjs`
- `tests/research-statistics.test.mjs`

## Conservación

De 326 archivos registrados al inicio, 322 conservan exactamente su SHA-256. Los cuatro cambios de integración están enumerados arriba. Los motores de evaluación, reactivos, respuestas históricas, generación de resultados y PDF no fueron modificados. No se consultó ni alteró información de candidatos reales.
