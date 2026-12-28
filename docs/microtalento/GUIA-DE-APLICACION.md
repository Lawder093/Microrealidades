# Aplicación y seguimiento de baterías

Guía operativa experimental · 28 de diciembre de 2026. No sustituye la revisión profesional, las instrucciones del instrumento ni un protocolo institucional. No contiene datos de candidaturas reales.

## Antes de enviar una liga

1. Confirma puesto, propósito, población y pertinencia de cada prueba. Evita agregar pruebas por cantidad. Los bancos exploratorios no deben presentarse como instrumentos validados o diagnósticos.
2. Revisa la batería completa: número de pruebas, versiones y tiempo **global**. El reloj actual incluye descansos y comienza al iniciar la aplicación. No prometas pausas que suspendan o amplíen ese plazo.
3. Haz un recorrido ficticio, separado de las candidaturas reales, con el mismo dominio y dispositivo previsto. Comprueba acceso, finalización, acuse, seguimiento y PDF. No introduzcas respuestas ficticias en una liga real.
4. Acuerda condiciones de aplicación y apoyos de accesibilidad: dispositivo disponible, conectividad, espacio, interrupciones previsibles y canal de soporte. Registra las incidencias para revisión contextual; una interrupción no permite inferir falta de aptitud o interés.
5. Genera una liga individual y registra su folio, batería y destinatario en tu control privado. No reutilices una liga iniciada, no cambies su identidad ni asumas que los folios consecutivos son entregas completadas.
6. Mantén el dominio estable durante las aplicaciones. Un dominio nuevo tiene cookies y almacenamiento distintos; no cambies enlaces a mitad de una evaluación. Conserva el proyecto de Supabase, las claves de presentación y las variables del entorno; no traslades aplicaciones a otro entorno por conveniencia.

## Mensaje sugerido

> Esta batería contiene **[número] pruebas** y dispone de **[tiempo global] minutos**, incluidos los descansos. Usa esta liga individual desde el mismo navegador. Terminar una prueba no termina la batería: continúa por las secciones y, al final, revisa y confirma el envío. Espera el acuse con tu folio y fecha antes de cerrar. Si aparece un error, conserva la pestaña, evita cambiar de dispositivo o dominio y contacta a **[responsable/canal acordado]**.

Completa los campos con la configuración real. No solicites contraseñas, capturas de las respuestas ni credenciales de la liga por canales públicos. El acuse puede contener un folio identificable: compartirlo únicamente con el responsable.

## Durante la aplicación

- Explica la diferencia entre **prueba respondida**, **avance respaldado** y **entrega confirmada**. Por ejemplo, 24/234 respuestas de la primera sección no equivalen a una batería de ocho pruebas entregada.
- El candidato debe observar el mensaje de respaldo del servidor. La acción «Guardar avance ahora» no finaliza la batería ni detiene el reloj.
- Si falla la conexión, mantener la pestaña y reintentar guardar. El sistema reintenta al recuperar conectividad y hace un envío de mejor esfuerzo al ocultar/salir, pero el navegador o el sistema operativo pueden impedirlo. Solo el acuse del servidor confirma una escritura.
- No pedir que se borren cookies, historial o datos del sitio. No recomendar cambiar de dominio, navegador o dispositivo durante una sesión activa.
- En Seguimiento, «Consultar avance guardado» muestra respuestas recibidas por prueba, último guardado y entrega/PDF. No expone contenidos ni claves. No interpretar tiempos o interrupciones como indicadores automáticos de calidad psicológica.

## Al finalizar

1. El candidato revisa todas las secciones y pulsa «Confirmar y enviar batería».
2. Espera un acuse verificado con folio y fecha. Abrir manualmente `/gracias` no confirma una entrega. Un error o una respuesta de WhatsApp tampoco sustituyen el estado del servidor.
3. El responsable actualiza Seguimiento y verifica `completado`, número de respuestas y, cuando corresponda, omisiones por tiempo. Después consulta Resultados y PDF.
4. Si Storage falla, una entrega válida conserva respuestas y resultados finales. El PDF puede reconstruirse bajo autorización desde esos resultados, sin recalificar o editar el histórico. Revisar el documento antes de compartirlo.
5. Contrasta los resultados con otras evidencias pertinentes y las condiciones de aplicación. No tomar decisiones laborales automáticamente ni interpretar una batería parcial como equivalente a una completa.

## Si quedó inconclusa

1. Identificar el folio correcto y su registro. Buscar por nombre solo para comprobar si existe otra entrega; no confundir una ficha de contacto con la evaluación.
2. Consultar estado, respuestas del borrador, último guardado, batería/versiones, resultados finales y PDF. Resguardar datos mediante los procedimientos privados autorizados.
3. Si solo existe avance, conservarlo. No marcar `completado` mediante SQL, no fabricar respuestas, no forzar puntuaciones ni generar un reporte final que aparente una batería completa.
4. La continuación normal utiliza el navegador/dominio original y el acceso válido, recuperando el avance confirmado. El código no debe asignarse a otra persona.
5. Si expiró el acceso, cambió el dominio, se perdió la cookie o transcurrió el plazo global, escalar al responsable. Este cambio **no incorpora un desbloqueo automático ni un reinicio del reloj**. Hace falta un procedimiento aprobado de identidad, autorización, continuidad y auditoría antes de habilitar una recuperación excepcional.
6. Documentar hechos: folio, fechas, dispositivo/dominio, mensajes de error, cantidad guardada y decisión adoptada. No registrar juicios de aptitud derivados de la incidencia. Cualquier nueva aplicación debe quedar separada y justificada, preservando la anterior.

## Cambios de dominio y despliegues

Programar cambios fuera de aplicaciones activas. Verificar que los dominios pertenezcan al mismo proyecto de Vercel, consulten la misma base Supabase y mantengan rutas/variables de autenticación y presentación. Revisar las URLs autorizadas de confirmación y recuperación de cuentas. Mantener las ligas emitidas operativas durante la transición; una redirección no traslada una cookie de reanudación entre dominios.

Para probar esta entrega se usa exclusivamente `feature/microlab` y datos sintéticos. No ejecutar SQL o QA de escritura sobre producción mientras existan candidaturas en curso.
