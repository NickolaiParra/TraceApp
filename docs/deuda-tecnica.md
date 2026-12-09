# Deuda técnica del MVP

Lo que quedó pendiente al cerrar el MVP, comparado con los requisitos no funcionales del Hito 1 y con los hallazgos de las pruebas con usuarios del Hito 2. Para cada punto anotamos qué falta y qué tanto afecta hoy.

## Requisitos no funcionales que no se cumplen del todo

| Punto | Qué pide el Hito 1 | Cómo está hoy | Qué falta |
|---|---|---|---|
| Registros estructurados (RNF-10) | Logs en JSON con `trace_id`, `usuario_id`, `tarea_id`, nodo de origen y destino, fecha y duración | La API escribe mensajes de texto con `console.log`. Las transiciones de estado sí quedan en `evento_tarea`, pero no hay un log por petición. | Agregar Pino o Winston con un `trace_id` por petición. |
| Cronómetro sin conexión (RNF-09) | Guardar el estado del cronómetro en el navegador si se cae la red | El SLA se calcula solo en el servidor, con las fechas de `evento_tarea` y las pausas de la tarea. El navegador no guarda nada. | Decidir si hace falta. Como el cálculo oficial está en el servidor, una caída de red no altera el SLA; solo deja de verse el contador mientras no hay conexión. |
| Tiempos de respuesta (RNF-04) | Tablero en menos de 1,5 s y API en menos de 400 ms en el percentil 95 | Hay índices en `tarea (estado, prioridad)`, `tarea (responsable_id)`, `tarea (solicitante_id)` y `evento_tarea (tarea_id, created_at)`, pero nunca medimos los tiempos con datos de volumen real. | Cargar unos cientos de tareas de prueba y medir `/tareas` y `/tareas/:id/historial`. |
| Tamaño de archivos (RNF-05) | Entregas de hasta 250 MB | El límite lo pone `STORAGE_MAX_MB` y por defecto es 500 MB. | Fijar el valor según el almacenamiento que se contrate. |
| TLS 1.3 (RNF-07) | Tráfico 100 % bajo TLS 1.3 | El certificado y el TLS los pone Railway. No verificamos qué versión negocia. | Revisar el dominio con una herramienta como SSL Labs y guardar el resultado. |
| Respaldos (RNF-06) | `pg_dump` cada 4 horas para un RPO de menos de 4 horas | El repositorio no trae ninguna rutina de respaldo. Dependemos de lo que ofrezca el plan de Neon o de Railway. | Programar `pg_dump` fuera de la plataforma y probar una restauración. |

## Detalles de implementación

- **Límite de intentos en memoria.** Los contadores de intentos fallidos viven en la memoria del proceso. Si la API se reinicia, se pierden, y si algún día corre en más de una instancia, cada una lleva su propia cuenta. Para una sola instancia es suficiente.
- **Firma de URLs con la clave del JWT.** Con almacenamiento local, las URLs de subida y descarga se firman con `STORAGE_SECRET` y, si no está definida, con `JWT_SECRET`. Conviene definir una clave aparte para que cambiar una no afecte a la otra.
- **Archivos eliminados.** Borrar un archivo desde la API solo lo marca con `eliminado_at`. El contenido sigue ocupando espacio en el volumen o en el bucket hasta que alguien lo borre a mano.
- **Pruebas.** Solo hay pruebas automáticas de lo que recibe cada rol (`npm run test:roles`). El flujo de la tarea (aceptar, entregar, ajustar, aprobar) y el cálculo del SLA no tienen pruebas automáticas, y no hay integración continua que corra las pruebas en cada PR.
- **Sin preproducción.** No hay un entorno intermedio entre el equipo de cada uno y producción. Las pruebas se hacen con una base local o con la base compartida, cuyos datos son comunes a todos.

## Funcionalidad pendiente

- **Vista de proyectos (Could).** La API ya tiene los cuatro endpoints de `/proyectos`, pero el frontend no tiene la vista Proyectos × Trabajo con el avance porcentual.
- **Cronograma semanal por persona.** Pedido en la sesión E1 de las pruebas con usuarios (hallazgo H-11): una vista de lunes a viernes para repartir la carga.
- **Plazo según la prioridad.** Pedido en la sesión E2 (hallazgo H-13): que la fecha de entrega se sugiera según la prioridad. Antes de hacerlo hay que confirmarlo con el ANS de TBWA.
- **Accesibilidad en código.** De los 54 criterios WCAG revisados en el Hito 2, 37 solo se pueden comprobar sobre código: foco en modales y pestañas con teclado, zoom al 200 %, etiquetas para lectores de pantalla. Los dos contrastes que no cumplían 3:1 (borde de los campos y prioridad media) ya se corrigieron.
