# AEC — Curso piloto interactivo 1.1.0

La corrección está en `feature/psychometric-research-lab`, junto al Laboratorio. Sin despliegue ni SQL remoto.

El participante escribe solamente su nombre y entra a la primera lección. No utiliza Micro ID. El recorrido contiene 18 actividades comunes, cuatro especializaciones de ocho actividades y cuatro casos. Se muestra una lección o actividad a la vez, con retroalimentación, navegación, progreso, reanudación y registro descargable.

El responsable autorizó crear una **adaptación nueva de los documentos disponibles** al no localizarse el HTML original. El contenido real está en `content/aec/course.json`: no es el banco ficticio de QA ni se presenta como una extracción del HTML. La procedencia y limitaciones están en `content/aec/AEC_Piloto_Adaptacion_Documental.md`.

El curso funciona con almacenamiento local si todavía no está preparado Supabase. La interfaz indica dónde se guarda el avance. El editor y seguimiento remotos están en **MicroAdmin → Curso AEC**, restringidos por Micro ID y permisos AEC.

- [Administración, SQL y edición](02-administracion-y-contenidos.md).
- [Informe de la corrección](04-correccion-curso-piloto.md).
- Los documentos 00, 01 y 03 describen la etapa inicial; el informe 04 y estas instrucciones reflejan el funcionamiento actual.

Verificaciones: `npm test`, `npm run lint`, `npx tsc --noEmit`, `npx next build`. El recorrido de navegador se reproduce con `scripts/aec/verify-browser.mjs`; usa el contenido real del piloto y participantes ficticios, sin tocar producción.
