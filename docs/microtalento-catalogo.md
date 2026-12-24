# Catálogo informativo de Microtalento

Actualización local: 17 de diciembre de 2026. No implica despliegue.

## Alcance

Ocho tarjetas con nombres y descripciones de presentación, captura de una pregunta real, conteo del banco actual, límite de aplicación configurado, vista previa y el control existente de selección. Distribución de tres, dos y una columnas según el ancho. No se atribuye validación psicométrica ni capacidad diagnóstica.

Los nombres se centralizan en `lib/talent-catalog.ts`. El componente `components/talent-test-catalog.tsx` une esos metadatos mediante los identificadores originales con `currentBatteryTestCatalog`. No sustituye los nombres históricos, las instrucciones del candidato ni las versiones internas. `super-battery-01.tsx` conserva el estado, el orden de selección, los presets y el procedimiento de creación de baterías.

El límite configurado no se presenta como duración estimada validada. Se obtiene de la configuración ya utilizada al crear la batería.

## Capturas y accesibilidad

`public/images/microtalento/catalogo/` contiene ocho WebP de 1100 × 500 y un manifiesto con correspondencia, tamaño y SHA-256. Proceden de `.super-battery-dimension article`, renderizado por la aplicación real. Solo se convierten a WebP y se encuadran con un fondo uniforme; no se dibuja una interfaz ficticia. Las preguntas no tienen respuestas seleccionadas y el recorte excluye los datos, folios, enlaces privados, tiempos y resultados.

Cada captura utiliza una sesión sintética aislada en PostgreSQL/PGlite local. No se consultan ni modifican candidatos reales. No se guarda ninguna respuesta durante la captura. Las imágenes de las tarjetas usan carga diferida.

La vista previa usa un diálogo nativo con título y descripción accesibles, foco contenido, cierre mediante Escape y devolución del foco al botón de origen. Solo carga una imagen estática: no inicia evaluaciones ni envía respuestas o estadísticas.

## Reproducir la captura y el QA

Usar Node 24 y las dependencias del repositorio. `sharp` ya está disponible a través de Next; no se agrega una dependencia al producto. Instalar Playwright en un entorno de QA y especificar su ruta. No sustituir estas variables por claves de producción.

```bash
NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:4881 \
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=qa-public-key \
SUPABASE_SECRET_KEY=qa-service-key-never-production \
EVALUATION_PRESENTATION_SECRET=qa-stable-key-not-real \
node node_modules/next/dist/bin/next build

E2E_PLAYWRIGHT_MODULE=/ruta/a/playwright/index.mjs \
EVALUATION_PRESENTATION_SECRET=qa-stable-key-not-real \
node scripts/capture-talent-catalog.mjs --capture

E2E_PLAYWRIGHT_MODULE=/ruta/a/playwright/index.mjs \
E2E_WEBKIT=/ruta/a/webkit/pw_run.sh \
EVALUATION_PRESENTATION_SECRET=qa-stable-key-not-real \
node scripts/capture-talent-catalog.mjs --verify

npm test
npm run lint
```

El script usa Chrome instalado en macOS, gateway 4881 y servidor 4892. No ejecutar dos scripts de navegador simultáneamente ni reconstruir `.next` mientras el servidor está activo. `E2E_OUTPUT` permite cambiar la carpeta de evidencias; el valor predeterminado está fuera de Git, en `/private/tmp/microtalento-catalog-qa`.

El QA recorre las ocho tarjetas y diálogos en Chrome y WebKit, comprueba imágenes, textos, conteos, retorno del foco, ausencia de escrituras durante las vistas previas, anchos 320/390/900/1720 y creación de una batería con las ocho pruebas. Las pruebas existentes cubren motores, asignación, ligas, recuperación, entrega y PDF.

## Límites y reversión

Esta actualización del catálogo no requiere SQL, cambios de permisos ni migraciones. El ajuste independiente de accesos de MicroHub está documentado en `microhub-accesos-individuales.md` y debe revisarse por separado.

No se alteran reactivos, opciones, ponderaciones, calificación, interpretaciones, PDF, baterías guardadas ni resultados históricos. Para revertir únicamente la presentación, restaurar la lista anterior en `super-battery-01.tsx` y retirar los archivos del catálogo; no cambiar datos de Supabase.

La emulación y WebKit de escritorio no sustituyen una prueba en un teléfono físico. Las capturas muestran un ejemplo de pregunta de cada instrumento, no todos sus reactivos ni el orden de opciones de cada futura aplicación.
