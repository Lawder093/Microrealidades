# Ajuste visual del esquema del organismo

27 de diciembre de 2026. Rama `feature/microlab`; ruta existente `/proyectos/cerebro`, pestaña **Cerebro y organismo**. Sin cambios en main, producción, permisos, base de datos o modelos GLB.

## Qué cambia

Ilustración SVG propia con silueta más proporcionada, órganos con un lenguaje gráfico uniforme, encéfalo con pliegues esquemáticos, tronco y médula diferenciados, y vías simplificadas de mejor legibilidad. Se sustituye el corazón con forma de icono por una representación orgánica estilizada. Siete etiquetas numeradas se conectan con líneas guía; en pantallas estrechas pasan a una leyenda HTML legible, conservando el dibujo centrado y sin recortar sus marcadores.

El sistema seleccionado conserva su acento cromático. Las vías nerviosas utilizan trazos continuos y la hormonal trazos discontinuos; no dependen solo del color. El pie muestra el proceso, el paso seleccionado y su explicación. No hay reproducción automática ni nuevos efectos costosos.

Se mantienen los cinco procesos, sus tres pasos, los textos científicos, las referencias y la navegación existentes. La selección del tronco funciona con ratón, toque y teclado; también tiene un acceso textual con altura mínima de 44 px. Los puntos de paso son localizadores ilustrativos, no mediciones.

## Archivos

- `components/brain/atlas/atlas-body.tsx`: presentación, lectura del paso y leyenda adaptable; conserva `BODY_SYSTEMS`, `BODY_TEXT` y la interfaz pública.
- `components/brain/atlas/atlas-body-illustration.tsx`: dibujo SVG y localizadores separados de la presentación.
- `components/brain/atlas/brain-atlas.module.css`: estilos encapsulados y adaptación según la anchura real del visor.
- `components/brain/brain-experience.tsx`: clase específica del visor corporal para ajustar su altura sin afectar al 3D.
- `scripts/check-brain-body.mjs`: QA local reproducible.

## Verificación

QA en Chrome escritorio (1512 px), tableta (820 px), móvil (390 px) y WebKit móvil: cinco procesos y quince pasos por variante, cambios de localizador, texto de paso sincronizado, vías hormonales diferenciadas, etiquetas adaptables, marcadores dentro del visor, teclado y regreso al atlas. Sin errores JavaScript o desbordamiento horizontal en esos recorridos.

`npm test`: 228 pruebas, 227 aprobadas, ninguna fallida y una omitida por la rúbrica privada ausente en este checkout. Next/Webpack y TypeScript correctos. Lint sin errores; permanecen dos avisos previos en archivos ajenos al esquema. Capturas inspeccionadas en escritorio y móvil. No se han utilizado dispositivos físicos ni lectores de pantalla reales.

Reproducción: iniciar la compilación local y ejecutar `ATLAS_BASE_URL=http://127.0.0.1:4908 node scripts/check-brain-body.mjs`, configurando Playwright/Chrome/WebKit de QA según el equipo. `ATLAS_REPORT_DIR` permite guardar las capturas e informe fuera de Git.

## Alcance

No se incorporan nuevas fuentes anatómicas, imágenes externas o dependencias. Son geometrías educativas originales que reorganizan el esquema anterior: no anatomía periférica a escala, reconstrucción quirúrgica, tractografía o simulación de constantes fisiológicas. Las correspondencias finas siguen sujetas a revisión especializada. La reversión de este ajuste no requiere SQL ni modifica los datos de otros módulos.
