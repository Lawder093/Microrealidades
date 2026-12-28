# Continuidad de aplicaciones y confirmación de recepción

Rama experimental · 28 de diciembre de 2026. Esta intervención no cambia reactivos, rúbricas, puntuaciones, tiempo autorizado, propiedad, autenticación o reglas de inmutabilidad.

## Cambios

- Distingue una prueba respondida, un borrador respaldado y una batería entregada. Muestra avance global y por prueba, confirma las pausas y solicita una revisión final antes de enviar.
- Serializa el autoguardado y conserva la revisión del servidor. Si solo se perdió el acuse, repetir el mismo checkpoint devuelve su revisión sin volver a escribirla. Un borrador local no reemplaza respuestas ya confirmadas. Permite guardar de nuevo y reintenta al recuperar conexión. La salida de la página sigue siendo un envío de mejor esfuerzo, sin garantías que el navegador no pueda ofrecer.
- Advierte antes de abandonar una batería sin entregar, aun cuando haya un borrador guardado. No elimina el avance local hasta recibir un acuse válido.
- `/api/evaluaciones/avance` primero autoriza módulo, espacio y fila con el JWT/RLS; después lee el borrador con credencial de servidor. Devuelve cantidades, fechas y estado, sin respuestas, claves o secretos. Los formatos de borrador y entrega canónica se validan por separado.
- La pantalla de agradecimiento consulta un acuse protegido. Entrar a `/gracias` por sí solo no confirma recepción; el acuse exige el acceso privado y la cookie de reanudación del navegador autorizado.
- Si se perdió la respuesta HTTP después de guardar una entrega, el reintento devuelve el mismo acuse sin modificar resultados ni permitir una nueva identidad.
- Un fallo al generar o subir el PDF no impide conservar una entrega válida. Quedan respuestas y resultados canónicos, sin ruta/hash ficticios; la descarga autorizada existente puede reconstruir el PDF sin alterar ni recalificar el registro final.
- Incluye la [guía de aplicación](./GUIA-DE-APLICACION.md). No incorpora reinicio de reloj, desbloqueo excepcional, reasignación ni recuperación inventada de respuestas nunca guardadas.

## Verificación reproducible

Pruebas unitarias/de API: `node --test tests/candidate-continuity.test.mjs tests/leadership-api.test.mjs tests/talent-regularization*.test.mjs`. Regresión completa: `npm test`, `npm run lint`, `npx tsc --noEmit` y compilación Next de producción.

`scripts/verify-candidate-continuity.mjs` utiliza únicamente PostgreSQL/PGlite y Auth/Storage ficticios, puertos de loopback 4881/4892/4893 y un certificado TLS local. Requiere Playwright y sus navegadores instalados fuera de las dependencias de producción. `E2E_QA_ROOT` permite una copia aislada del código y dependencias; `E2E_OUTPUT` indica el directorio de artefactos. Colocar `key.pem` y `cert.pem` de QA en dicho directorio. Nunca apuntar este recorrido a producción: crea y completa aplicaciones sintéticas.

El recorrido incluye Chrome de escritorio, Chrome móvil emulado y WebKit móvil emulado; ocho pruebas/234 respuestas, siete pausas, pérdida de conexión, restauración sin borrador local, pérdida de acuse después del commit, reintento, descarga del acuse y seguimiento móvil autorizado. Los rechazos 403 deliberados y los fallos de red inyectados se registran separados de errores inesperados.

El servidor E2E se ejecuta en desarrollo porque la rúbrica privada verificada no está en el checkout. Se usa la fixture sintética existente; no se desactiva el verificador de producción ni se afirma que estas respuestas validan psicométricamente los instrumentos. La compilación de producción se verifica separadamente. El proxy TLS conserva WebSocket, necesario para el arranque de Next en desarrollo.

Los resultados ejecutados y sus limitaciones deben consultarse en los artefactos de QA de la entrega. No dar por aprobados Safari físico, Edge o Firefox sin ejecutarlos. La simulación móvil no sustituye una prueba en teléfonos reales.

## Resultado de esta entrega

- `npm test`: 250 comprobaciones, 249 aprobadas, cero fallos y una omitida por ausencia de la rúbrica privada verificada en el checkout. Incluye regresión de Micro ID, permisos, RLS, Storage, Microtalento, Laboratorio, AEC, Cerebro, Genograma y Cartografía.
- Matriz E2E aprobada: Chrome de escritorio (17 verificaciones), Chrome móvil emulado (16) y WebKit móvil emulado (16). Las tres completaron las ocho pruebas y conservaron 234 respuestas, con reanudación, pausas y pérdida deliberada del acuse después de guardar. Cero errores de JavaScript inesperados; los fallos de red provocados y las cancelaciones de navegación constan por separado.
- La huella de los seis archivos de ejecución comprobados coincide con la copia del código de entrega. Se revisaron visualmente el seguimiento móvil y el acuse en WebKit, sin desbordamiento horizontal.
- `npm run lint`: cero errores y dos avisos previos de navegación con `window.location.assign`. ESLint de los archivos nuevos/modificados de auditoría y API, sin incidencias.
- `next build --webpack` y `tsc --noEmit`: correctos. Webpack se usa por el enlace local de dependencias del equipo; no cambia el comando de despliegue ni incorpora dependencias de producción.
- Supabase real: inspección y respaldo de lectura, sin escrituras de QA. La regularización y el despliegue siguen sujetos a aprobar el inventario y verificar una ventana sin actividad. Durante la revisión se detectó una evaluación activa; después se bloqueó la Mac y quedó pendiente repetir esa comprobación.

Los artefactos completos se conservan fuera de Git. Estos resultados son verificaciones de software, no evidencias de validez psicométrica ni confirmación de un despliegue ya efectuado.
