# Modelo, métodos y límites científicos

## Separación técnica

`lib/research/schema.ts` valida una configuración declarativa y los identificadores de dimensiones, jerarquías, bloques, reactivos, opciones y reglas. `scoring.ts` es el motor puro de calificación; `statistics.ts`, la capa estadística independiente. `server.ts` implementa autorización, transporte, límites y capacidades privadas. `exports.ts` mantiene la procedencia. Los componentes consumen estas estructuras mediante las APIs de investigación y nunca calculan una puntuación oficial en el navegador.

No se introduce otro servicio de autenticación, motor de base de datos, ORM o sistema editorial. Se reutilizan Micro ID, Supabase REST/Auth/Storage, `micro_admin_events`, la autorización editorial y las funciones estadísticas compatibles del laboratorio existente.

## Entidades nuevas

Todas llevan el prefijo `micro_research_` y RLS. No son nuevas tablas de candidatos de MicroTalento.

| Entidades | Función |
|---|---|
| `settings`, `access`, `collaborators` | Activación, autorización general y alcance por instrumento |
| `instruments`, `versions`, `version_items` | Borrador concurrente, snapshot inmutable y vínculos de reactivos por versión |
| `bank_items`, `item_versions` | Banco reutilizable con revisiones independientes y estados |
| `consent_versions`, `consents` | Documentos inmutables y registro expreso de la versión aceptada |
| `campaigns`, `campaign_versions`, `invitations` | Cohortes independientes, configuraciones congeladas y enlaces no reasignables |
| `participants`, `runs`, `sessions` | Pseudónimos por campaña, consentimiento/participación y aplicaciones individuales |
| `responses`, `scores` | Valores originales separados de resultados derivados y su algoritmo |
| `analyses`, `exclusions` | Snapshots reproducibles y decisiones humanas con historial |
| `evidence`, `reviews`, `review_invitations` | Fundamentación, revisión versionada y autorizaciones dirigidas |
| `publications` | Relación explícita con artículos existentes |
| `privacy_requests`, `openings`, `rate_buckets`, `media` | Retiro/revisión, aperturas técnicas, límites e imágenes privadas |

Los constructos, dimensiones, opciones y reglas son estructuras validadas del snapshot JSONB, no tablas duplicadas para cada versión. Esta decisión evita modificar las tablas operativas existentes y conserva exactamente el instrumento aplicado. Los valores de respuesta JSONB representan números, identificadores, listas, texto o `null`; se validan en servidor. Los vínculos de versión/reactivo y aplicación/versiones también tienen restricciones relacionales.

## Inmutabilidad y concurrencia

- Sellar una versión copia la definición y registra una huella SHA-256 de la representación JSONB de PostgreSQL. Las revisiones se numeran bajo bloqueo del instrumento. No se recalifica retroactivamente.
- Ediciones de borrador y banco comparan una revisión esperada. Un conflicto produce HTTP 409; no se sobrescribe silenciosamente.
- Cada aplicación conserva la versión exacta y el orden aleatorizado original. La aleatorización de opciones no invierte escalas Likert o diferenciales semánticos.
- Los guardados de respuestas utilizan revisión, referencia de reintento y huella del contenido. Los reintentos equivalentes devuelven la confirmación ya existente.
- Finalizar toma las respuestas confirmadas del servidor, valida los obligatorios y guarda una única puntuación. El navegador no envía una calificación oficial.
- Versiones, revisiones de banco, consentimientos, resultados, análisis, evidencia y decisiones históricas tienen protección contra sobrescritura/borrado ordinario.

## Motor declarativo

Algoritmo `micro-research-declarative/1.0.0`.

Tipos admitidos: Likert, opción única, dicotómica, selección múltiple, diferencial semántico, numérico, ordenamiento, caso, juicio situacional, respuesta abierta, viñeta e imagen con opciones. El editor permite definir dimensión, bloque, indicador, obligatoriedad, ponderación, autoría, referencias y notas.

Operaciones autorizadas: suma, promedio, promedio ponderado o porcentaje del rango configurado. Este porcentaje es una transformación numérica, no recuperación psicológica, eficacia o probabilidad diagnóstica.

Inversión: `mínimo + máximo − valor`, usando el rango real configurado. Objetivos: coincidencia de clave; selección múltiple exacta o crédito proporcional explícito con penalización de alternativas erróneas y mínimo cero. Rúbricas: puntuación autorizada por opción. Textos abiertos y ordenamientos permanecen sin calificación automática. No se ejecutan expresiones arbitrarias ni `eval`.

Los faltantes se conservan como `null`. Por dimensión puede exigirse completitud o usar únicamente observados con un porcentaje mínimo configurado; no se imputan respuestas. Las puntuaciones derivadas y las respuestas originales permanecen separadas.

Las claves, rúbricas, inversiones, ponderaciones y reglas no se incluyen en el DTO público de aplicación. Un investigador autorizado sí las necesita en el editor; un participante o revisor no las recibe.

## Estadística implementada

Algoritmo `micro-research-classical/1.0.0`. Cada análisis identifica campaña, versión, huella de definición, sesiones incluidas, exclusiones, método y tamaño efectivo. Se ejecuta bajo demanda y conserva el resultado. No recalcula toda la cohorte al abrir una pantalla.

| Método | Criterio y límite |
|---|---|
| Frecuencias y porcentajes | Respuestas originales; denominador observado informado. Selección múltiple puede sumar más de 100 % |
| Media, mediana, mínimo y máximo | Solo valores numéricos válidos; son resúmenes exploratorios en escalas ordinales |
| Varianza y desviación estándar | Muestrales, divisor `N−1`; no estimables con menos de dos observaciones |
| Asimetría | Fisher-Pearson corregida para N≥3 y varianza positiva |
| Curtosis | Exceso de Fisher corregido para N≥4 y varianza positiva |
| Suelo/techo | Porcentaje en extremos del rango ajustado, sin puntos de corte clínicos |
| Dificultad | Proporción de acierto/crédito configurado en reactivos objetivos |
| Distractores | Frecuencia original de cada alternativa y señalamiento de la clave solo en el panel privado |
| Correlación ítem-resto | Pearson con la suma de los demás reactivos, casos completos por dimensión, N≥3 y varianzas positivas |
| Discriminación objetiva | Diferencia de medias entre grupos extremos del 27 %, ordenados por la suma del resto; mínimo tres por grupo. Si hay empates en límites se abstiene |
| Alfa | Matriz de puntuaciones ajustadas, sin ponderaciones, casos completos por dimensión, mínimo dos reactivos y tres casos. No acredita unidimensionalidad ni validez |
| Alfa al retirar | Conserva la misma muestra completa; no ordena eliminar el reactivo |
| KR-20 | Solo reactivos objetivos 0/1; varianza total poblacional compatible con `p(1−p)`. Coincide con alfa de la misma matriz dicotómica |
| Matriz de Pearson | Pares disponibles con N por celda; no se presenta como policórica ni necesariamente definida positiva |
| V de Aiken | Valoraciones comunes de 1 a 5, mínimo tres especialistas; solo última revisión enviada por revisor y misma versión; `Σ(valor−1)/(4N)` |
| Acuerdo exacto | Proporción de pares de valoraciones coincidentes; sin corrección por azar ni intervalo |

El mínimo de tres casos es una condición de ejecución, **no una recomendación de tamaño muestral suficiente**. La precisión y estabilidad requieren un diseño específico. La consistencia interna no prueba validez, ausencia de sesgos, invariancia ni adecuación de una decisión laboral o clínica.

Las puntuaciones descriptivas por dimensión utilizan las mismas reglas de agregación/faltantes que la calificación. Las estimaciones clásicas de consistencia e ítem-resto usan las puntuaciones ajustadas sin ponderaciones y no mezclan familias de calificación diferentes. Un alfa negativo se conserva como señal para revisión, no se convierte artificialmente en cero.

Los indicadores de rapidez y patrones repetidos son descriptivos y no producen exclusión automática. El tiempo es duración transcurrida de servidor y puede incluir pausas. Los histogramas representan observaciones reales; no se dibuja una curva normal como evidencia de validez.

## Exportación y trazabilidad

CSV original y recodificado incluyen campaña, versión, huella, sesión y pseudónimo. JSON incluye el alcance, definición, paginación y respuestas originales. El diccionario describe tipos, opciones, rangos, inversión, ponderación y procedencia del banco. El informe técnico se entrega en Markdown; no modifica ni sustituye los PDF de MicroTalento.

Las cadenas que una hoja de cálculo interpretaría como fórmula reciben un apóstrofo preventivo en CSV. JSON conserva las cadenas originales. Los campos abiertos se omiten por defecto; exportarlos requiere una confirmación separada y fundamento registrado en auditoría. No se promete anonimización automática de texto libre. Las categorías demográficas, aunque opcionales, pueden permitir identificación indirecta en muestras pequeñas.

Límites interactivos: hasta 150 reactivos por instrumento, ocho instrumentos por campaña y 2,000 protocolos por análisis. Una consulta de datos que excede 2.5 MB de respuestas se rechaza antes de transferirla; reducir periodo o lote. Los archivos de descarga se limitan a 3 MB. Las exportaciones admiten lotes de 1–500 y el seguimiento muestra hasta 500 protocolos, indicando si se truncó la lista visual. No se producen resultados parciales silenciosos.

## Pendientes y límites de infraestructura

- Omega requiere un modelo factorial adecuado: no implementado.
- AFE, AFC, análisis paralelo, policóricas/tetracóricas, TRI, Rasch, DIF, invarianza y normas: extensiones identificadas, sin cálculos ni valores simulados.
- Estabilidad test-retest: necesita un diseño y vínculo legítimo específico; no se vinculan personas automáticamente entre campañas.
- No hay diagnóstico automático, baremación ni declaración automática de validación.
- No se comprueba la identidad civil ni la unicidad humana en enlaces compartidos. Diferentes navegadores pueden generar diferentes pseudónimos. No se utiliza fingerprinting invasivo.
- La retención es una configuración y una cola de revisión humana. No hay un proceso de borrado físico automático ni un acuerdo jurídico definitivo de investigación.
- No se verificaron regiones, contratos, backups, límites de plan ni seguridad de una instancia Supabase remota mediante esta suite local.
- La tipografía Dubai se declara con fallback; el repositorio no contiene un archivo licenciado de Dubai. No se descargó ni redistribuyó una fuente sin licencia.
- QR se genera en servidor con `qrcode`, sin servicios externos. El procesamiento de imágenes utiliza el `sharp` ya incluido en la infraestructura y requiere runtime Node de Vercel. No se declara compatible ese procesamiento nativo con Workers de Cloudflare.
- Seudonimización no equivale a anonimización. Revisar consentimiento, retención, exportaciones, celdas pequeñas y control de acceso antes del primer pilotaje real.

## Referencias verificables

- NIST: [Skewness and kurtosis](https://www.itl.nist.gov/div898/handbook/eda/section3/eda35b.htm).
- SciPy: [skew](https://docs.scipy.org/doc/scipy/reference/generated/scipy.stats.skew.html) y [kurtosis](https://docs.scipy.org/doc/scipy/reference/generated/scipy.stats.kurtosis.html).
- [Límites de las estimaciones de confiabilidad](https://pmc.ncbi.nlm.nih.gov/articles/PMC3324779/).
- [Aiken, 1985, DOI 10.1177/0013164485451012](https://journals.sagepub.com/doi/10.1177/0013164485451012).

Estas referencias fundamentan métodos y precauciones; no aportan evidencia empírica de validez a los instrumentos creados por un usuario.
