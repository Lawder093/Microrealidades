# AEC — Inducción experimental

Proyecto institucional **01**, en la ruta existente `/proyectos/acompanamiento-educativo-critico`. Trabajo del 24 de diciembre de 2026 en `feature/psychometric-research-lab`, la misma rama del Laboratorio. No se ha desplegado ni ejecutado SQL remoto.

## Estado de entrega

La extensión del proyecto, el motor formativo, los permisos, la persistencia, las especializaciones, los casos y la revisión educativa están implementados y probados con contenido **enteramente ficticio** en un entorno aislado. El banco ficticio está exclusivamente en `tests/aec-fixtures.mjs`; no se carga desde la aplicación.

**El curso educativo real no está habilitado.** No se encontró `AEC_Induccion_Escultismo_Critico_Prototipo.html`. Se solicitó su ubicación. Sus 50 reactivos, cuatro casos, claves, retroalimentaciones y referencias deben extraerse y cotejarse antes de activar el curso. Los siete documentos institucionales tampoco se presentan como originales verificados. No se inventaron ni sustituyeron por preguntas nuevas.

La presentación institucional original se conserva; la página añade bienvenida, temario y estado documental aun con el motor desactivado. Ningún documento ni resultado afirma que exista una certificación oficial o una medición validada de competencia.

## Documentación

- [Auditoría y arquitectura inicial](00-auditoria-y-arquitectura.md).
- [Expediente institucional y decisiones](01-expediente.md).
- [Administración, contenido y activación](02-administracion-y-contenidos.md).
- [Informe técnico y QA](03-informe-qa.md).
- Migración aditiva: `supabase/migrations/202612240001_aec_induction.sql`.
- Verificación de solo lectura: `supabase/setup/aec/01_verificar.sql`.

## Desarrollo y verificación

Usar el runtime Node del proyecto (22.13 o posterior) y las dependencias ya instaladas. No se añadieron dependencias para AEC.

```sh
npm run lint
npm test
npx tsc --noEmit
npx next build
```

`npm test` incluye la compilación Vinext y toda la regresión. Los nuevos tests usan PostgreSQL/PGlite, las migraciones y RLS reales, con una pasarela local de autenticación simulada; no consumen datos de candidatos.

Para el recorrido Playwright reproducible, seguir las instrucciones del informe QA: requiere una compilación con las URL y claves ficticias indicadas. Las capturas identifican explícitamente el contenido como ficticio. No deben usarse como fuentes educativas ni importarse en producción.
