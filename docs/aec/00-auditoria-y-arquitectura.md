> Etapa histórica inicial. La corrección actual está documentada en [04-correccion-curso-piloto.md](04-correccion-curso-piloto.md) y [02-administracion-y-contenidos.md](02-administracion-y-contenidos.md). El piloto actual permite participar sin cuenta y utiliza la adaptación documental autorizada.

# AEC: auditoría e integración experimental

24 de diciembre de 2026. Rama `feature/psychometric-research-lab`, compartida con el Laboratorio Psicométrico. Sin despliegue ni migraciones remotas.

## Estado encontrado

El AEC es el proyecto 01 en `lib/projects.ts`, servido mediante `/proyectos/acompanamiento-educativo-critico` por `app/proyectos/[slug]/page.tsx`. Contiene presentación, descripción y estado «En desarrollo». Se conservarán íntegros, junto con navegación, logo y footer. No existe una plataforma AEC ni una plantilla de expediente institucional en este checkout. El expediente nuevo seguirá las secciones solicitadas, sin presentarse como plantilla oficial aprobada.

Stack: Next App Router, React, TypeScript, Zod, Supabase Auth/REST/RLS y Vercel. Micro ID dispone de sesiones compartidas y `authFetch`; se reutilizará sin duplicar cuentas. El seguimiento formativo será independiente de los resultados psicológicos, los candidatos y el Laboratorio.

Los seis tokens de color coinciden con el manual. La fuente global actual es Arial; no se encontraron archivos ni licencia de Dubai. El AEC declarará Dubai con pesos 400/500/700 y fallback, únicamente en su CSS modular. No se alterarán los estilos globales.

La revisión inicial hereda 177 pruebas aprobadas y build Next/Vinext del Laboratorio. Se conservará ese estado en un commit separado antes del commit del AEC.

## Fuentes disponibles y bloqueo documental

No se encontró `AEC_Induccion_Escultismo_Critico_Prototipo.html` en el repositorio, Documentos, Descargas ni Escritorio. Se pidió su ubicación. No se inventarán sus 50 preguntas, claves, retroalimentaciones, referencias o cuatro casos.

Se localizó `Anteproyecto_AEC_Registro.docx` en Descargas, un anteproyecto de tesis de Lestath Rodríguez Leal. Se consultó como contexto para distinguir el AEC —propuesta metodológica situada, comunitaria y no clínica en desarrollo— de los documentos del Escultismo Crítico Popular. No se publicará integralmente ni se tomarán sus referencias como originales consultados.

También se localizaron materiales con títulos relativos a CCEP y Ronda. No se atribuyen automáticamente a los siete documentos requeridos ni sustituyen el prototipo. Las referencias normativas permanecerán pendientes de cotejo. No se publicarán procedimientos institucionales de protección sin las fuentes correspondientes.

## Implementación prevista

1. Extender exclusivamente la página existente con bienvenida, ruta, duraciones, fuentes y curso; conservar el número 01.
2. Separar programa solicitado, contenido documental aprobado, motor formativo y componentes de interfaz. Preparar una importación de datos estricta, sin iframe ni ejecución del JavaScript del HTML.
3. Reutilizar Micro ID para guardar avances en Supabase: versión exacta, reactivos comprendidos, intentos idempotentes, especializaciones, casos y revisión del responsable.
4. Comprobar prerequisitos en servidor y SQL. Las especializaciones requieren el tronco común; ningún acceso directo elude la protección de NNA. Permitir varias especializaciones sin repetir el tronco.
5. Mantener registros privados con RLS y roles acotados al AEC; integrar el seguimiento del responsable dentro del proyecto, sin un panel global nuevo. No generar certificaciones oficiales.
6. Mantener dos controles de activación y no publicar un curso incompleto. El recorrido se probará con un banco enteramente sintético disponible solo en QA; no se usará como contenido educativo real.

## Reversión

Desactivar `AEC_COURSE_ENABLED` y el setting de base de datos; conservar los registros y las versiones. La presentación institucional original del proyecto permanece disponible. Las migraciones son aditivas, no cambian MicroTalento, psicometría ni publicaciones.
