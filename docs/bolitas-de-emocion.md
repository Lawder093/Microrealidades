# Bolitas de emoción · v1.0

Ruta pública: `/proyectos/bolitas-de-emocion`, desde la tarjeta de Proyectos. No requiere MicroID, Supabase, SQL ni dependencias nuevas. El navbar y footer institucionales se reutilizan.

## Archivos

- `app/proyectos/bolitas-de-emocion/page.tsx`: ruta y metadatos.
- `components/emotions/emotion-game.tsx`: bienvenida, ocho rondas y cierre.
- `components/emotions/emotion-picture-options.tsx`: tres botones ilustrados, con descripciones accesibles sin nombres de respuesta.
- `components/emotions/educator-guide.tsx`: guía accesible en un diálogo nativo.
- `components/emotions/emotion-artwork.tsx` y su CSS: recuadro cuadrado reutilizable, con bordes redondeados y fondo negro sin margen interior. Las ilustraciones llenan el cuadro con `object-fit: cover` y `object-position: center`; los originales cuadrados conservan su silueta. Se utiliza en bienvenida, opciones, actividad, cierre y vista previa.
- `components/emotions/emotion-game.module.css`: estilos exclusivos del juego; papel `#FFF9F2`, tinta `#342B35`, responsive, foco y movimiento reducido.
- `components/emotions/emotion-project-preview.tsx` y su CSS: vista estática de la tarjeta.
- `lib/emotions/data.ts`: ocho emociones, nombres, colores, rutas de ilustraciones, descripciones accesibles, explicaciones, invitaciones y preguntas.
- `lib/emotions/game.ts`: barajado y transiciones de estado.
- `public/images/bolitas-de-emocion/*.svg`: ilustraciones vectoriales provisionales conservadas.
- `public/images/bolitas-de-emocion/dot.alegria.jpg`: imagen de Alegría proporcionada por el usuario, utilizada sin modificaciones y con su fondo negro original. Se muestra en el juego y en la vista previa mediante la ruta centralizada.
- `public/images/bolitas-de-emocion/dot.enojo.jpg`: imagen de Enojo proporcionada por el usuario, utilizada sin modificaciones y con su fondo negro original. La descripción accesible corresponde a su contorno con puntas, cejas y boca abierta.
- `public/images/bolitas-de-emocion/dot.asco.jpg`: imagen de Asco proporcionada por el usuario, utilizada sin modificaciones y con su fondo negro original. Su descripción accesible identifica la textura, los ojos y la boca fruncida.
- `public/images/bolitas-de-emocion/dot.tristeza.jpg`: imagen de Tristeza proporcionada por el usuario, utilizada sin modificaciones y con su fondo negro original. Su descripción accesible corresponde al contorno redondeado, las cejas y los ojos con lágrimas.
- `public/images/bolitas-de-emocion/dot.miedo.jpg`: imagen de Miedo proporcionada por el usuario, utilizada sin modificaciones y con su fondo negro original. La descripción accesible identifica su forma alargada, los ojos grandes y la boca ondulada.
- `public/images/bolitas-de-emocion/dot.sorpresa.jpg`: imagen de Sorpresa proporcionada por el usuario, utilizada sin modificaciones y con su fondo negro original. Se muestra con el recuadro compartido en el juego y la vista previa de Proyectos.
- `public/images/bolitas-de-emocion/dot.confianza.jpg`: imagen de Confianza proporcionada por el usuario, utilizada sin modificaciones y con su fondo negro original. Se utiliza con el recuadro compartido en el juego y la vista previa de Proyectos; su descripción accesible incluye los ojos cerrados, la sonrisa y la mariposa.
- `public/images/bolitas-de-emocion/dot.anticipacion.jpg`: imagen de Anticipación proporcionada por el usuario, utilizada sin modificaciones y con su fondo negro original. Completa las ocho ilustraciones del juego; su descripción accesible incluye el sombrero, la mirada lateral y las manos juntas.
- `lib/projects.ts` y `components/project-card.tsx`: alta en el catálogo y opciones de presentación reutilizables. Las tarjetas anteriores conservan su comportamiento.
- `tests/emotion-game.test.mjs`: cobertura del mazo, rondas, reintento, continuación, reinicio y recursos.

## Decisiones

El recorrido es Nombrar → Reconocer → Representar → Contextualizar. Primero aparece la emoción escrita en grande y se elige entre tres bolitas ilustradas, sin etiquetas que revelen sus emociones. Las primeras dos acciones comparten pantalla. Una coincidencia con el personaje abre una explicación; las otras elecciones reciben retroalimentación amable sin penalización. La representación es opcional y ambas opciones de continuación llevan a la misma conversación. No se evalúa si el niño representó la emoción.

Se barajan las ocho emociones objetivo y, para cada una, tres ilustraciones distintas que incluyen la bolita correspondiente. El mazo se genera al pulsar Comenzar o Volver a jugar, evitando diferencias entre servidor e hidratación. El reducer acepta solo transiciones de la ronda y fase actuales para evitar saltos por clics repetidos.

Solo se mantienen en memoria el mazo, la posición y la fase actual, con un indicador temporal de reintento. No hay historial de respuestas, puntuaciones, temporizadores, clasificaciones, formularios personales, almacenamiento, llamadas API, cámaras, micrófonos ni analítica del juego. Al recargar se vuelve a la bienvenida. La autenticación global ya existente del sitio permanece independiente del juego.

Botones nativos para teclado/táctil; foco en el título al cambiar de fase, manteniendo el personaje a la vista en teléfono; feedback con región viva; descripciones de forma, rostro y postura sin revelar el nombre durante la elección. El diálogo nativo permite Escape, contiene el foco y lo devuelve al botón que lo abrió. Los colores no son la única pista. Las animaciones y transiciones se desactivan con `prefers-reduced-motion`.

El marco conceptual se presenta como referencia, no como diagnóstico ni taxonomía exhaustiva. Las expresiones de las ilustraciones no se atribuyen universalmente a personas reales. Los colores son una elección gráfica del proyecto.

Referencia: Plutchik, R. (1980). *Emotion: A Psychoevolutionary Synthesis*. Harper & Row. [Registro bibliográfico](https://catalog.library.tamu.edu/Record/in00000120708/Details).

## Sustituir las ilustraciones

1. Reemplaza el SVG de la emoción en `public/images/bolitas-de-emocion/`, conservando el nombre de archivo, o cambia `image` en `lib/emotions/data.ts`.
2. Mantén un lienzo cuadrado (`viewBox="0 0 360 360"` recomendado), suficiente margen para las extremidades y el fondo transparente. También se admite PNG/WebP cambiando la ruta; conserva proporciones y resolución adecuadas.
3. Actualiza `imageDescription` para describir las pistas de la nueva ilustración sin decir el nombre de la emoción. El texto alternativo nunca depende solo del color.
4. Revisa la explicación y las opciones visuales con educadores: ningún gesto debe presentarse como una lectura universal de otra persona.
5. Comprueba bienvenida, tarjeta, fase de elección y cierre a 390 px, con teclado y movimiento reducido.

Los SVG son código vectorial original de este proyecto; no contienen imágenes externas, scripts ni recursos licenciados de terceros. Sus filtros estáticos simulan bordes y pigmento de acuarela. En la tarjeta se utilizan únicamente imágenes estáticas; el juego no se carga allí.

## Verificación

Ejecutar `npm run lint`, `npm test`, `npx tsc --noEmit` y `npx next build` (la compilación de producción usada por Vercel). Verificar el flujo completo en Chrome y WebKit, ocho rondas, opción de no representar, reinicio, regreso a Proyectos, teclado, guía y tamaños 320/390/768 px y orientación horizontal. Las pruebas del navegador usan una instancia local y datos en memoria, sin Supabase real. En Safari para macOS se verifica Opción+Tab cuando la preferencia de navegación no incluye todos los controles; véase la [guía de teclado de Apple](https://support.apple.com/guide/safari/keyboard-shortcuts-and-gestures-cpsh003/mac).

El desarrollo se guarda en MicroWeb del escritorio. El juego no requiere migraciones. El commit, push y despliegue se realizan únicamente por indicación del propietario.

## Recorrido lúdico

La bienvenida, las ocho rondas, las invitaciones a representar y conversar y el cierre comparten tarjetas orgánicas, manchas de color suaves y lenguaje cercano. El caminito de ocho bolitas indica solamente el avance; el progreso accesible se conserva mediante `progress`. Las opciones mantienen sus nombres accesibles y acciones, con imágenes centradas sobre negro. No se incorporan puntuaciones, cronómetros, almacenamiento ni dependencias. Las transiciones y efectos de interacción respetan movimiento reducido y colores forzados.
