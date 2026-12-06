# TraceApp

Sistema de trazabilidad y gestión B2B para el control de la producción audiovisual, la medición de SLA y la centralización de requerimientos entre Allianz y su agencia de comunicaciones (TBWA).

Proyecto del curso 2025982 – Sistemas de Información, Facultad de Ingeniería, Universidad Nacional de Colombia.

## El problema

Allianz contrata a una agencia externa para producir su contenido audiovisual, pero hoy no existe un espacio compartido para seguir ese trabajo. Las solicitudes se registran en un Excel de tráfico y el seguimiento se hace por correo, Teams y una reunión semanal. Por eso no se puede responder con datos:

- ¿En qué está trabajando la agencia en este momento?
- ¿Qué está priorizando?
- ¿Cuántas tareas termina por semana?
- ¿Cuánto tarda en entregar una pieza y en responder a un ajuste?

Esto se traduce en tres dolores: ausencia de métricas de desempeño, dependencia del seguimiento manual y retrabajo (rondas de corrección) que nadie contabiliza.

## La solución

TraceApp es una plataforma web compartida entre Allianz y la agencia que registra el ciclo completo de cada solicitud y lo compara con los tiempos acordados (ANS / SLA, también llamado Way of Working):

- Registro de tareas con nombre, tipo de entregable, prioridad, fechas, responsable y brief adjunto.
- Línea de tiempo por tarea, representada como un grafo de nodos y ramas al estilo Git: creación, en proceso, en revisión, corrección y cierre (merge).
- Cronómetro de SLA que arranca cuando la agencia acepta la tarea, se detiene al cargar el entregable y puede pausarse con motivo.
- Rondas de ajuste consolidadas en un único paquete por ronda, con causa clasificada (error de la agencia, solicitud poco clara o cambio de alcance).
- Indicadores: tareas por semana, tiempo promedio de entrega, tiempo de respuesta a ajustes, % de cumplimiento del ANS, rondas promedio y % de tareas aprobadas en la primera entrega.
- Alertas cuando una tarea llega al 80 % del tiempo acordado o lo supera.

## Roles

| Rol | Qué hace |
|---|---|
| Administrador Allianz | Crea tareas, asigna prioridades, consolida observaciones, solicita ajustes, aprueba entregas, administra usuarios y ve los indicadores. |
| Agencia | Ve su cola de trabajo ordenada por prioridad, acepta o rechaza tareas, actualiza estados y carga entregables versionados. Ve al cliente como "Cliente Allianz". |
| Revisor (Jefe de área) | Revisa entregables, da su visto bueno o sugiere ajustes mediante notas privadas que la agencia nunca ve. |
| Solicitante | Consulta en modo solo lectura el estado de las piezas de su área y descarga el material una vez aprobado. |

## Flujo de una tarea

```
inicio → en_proceso → en_revision → finalizado
                          ↑   ↓
                       correccion
```

Una tarea también puede terminar como `rechazada` (la agencia la devuelve antes de iniciar) o `cerrada_incumplimiento` (supera el límite de rondas de su tipo de entregable).

## Arquitectura y entorno de desarrollo

| Capa | Tecnología |
|---|---|
| Frontend | SPA en React, con componentes organizados en átomos, organismos y vistas por rol |
| Backend | Node.js con Express (API REST bajo `/api/v1`, 39 endpoints) |
| Base de datos | PostgreSQL alojada en Neon, con claves UUID, tipos ENUM propios y bitácora de eventos |
| Archivos | Almacenamiento con claves por tarea/versión y URLs prefirmadas |
| Despliegue | Docker Compose, Nginx como proxy inverso y TLS con Let's Encrypt |

El control de acceso por rol (RBAC) se aplica en el backend mediante JWT con revocación al cerrar sesión. Las respuestas se filtran según quién consulta, de modo que la agencia no recibe datos personales del equipo de Allianz ni las notas privadas de los revisores (Ley 1581 de 2012, ISO/IEC 27001:2022).

El backend corre localmente en `http://localhost:4000` (`npm run dev` dentro de `backend/`) y se conecta directamente a la base de datos compartida en Neon. Solo se distribuye por canal interno el archivo `.env` con las credenciales y parámetros de conexión requeridos.

## Base de datos (Neon / PostgreSQL)

La base de datos está compuesta por 9 tablas en el esquema `public`, con identificadores UUID (salvo `evento_tarea.id` secuencial) y tipos ENUM estrictos:

- `usuario`: cuentas del sistema, credenciales (`password_hash`), rol (`ADM`, `AGE`, `REV`, `SOL`), área y estado `activo`.
- `proyecto`: agrupador de tareas con nombre, objetivo y prioridad.
- `tipo_entregable`: catálogo con tiempos ANS (`ans_entrega_h`, `ans_ajuste_h`) y límite `max_rondas`.
- `tarea`: entidad central con estado, prioridad, `brief` (JSONB), `ans_snapshot` (JSONB), control de pausa/segundos del SLA y fechas de ingreso, estimada, aceptación y cierre.
- `archivo`: archivos vinculados a una tarea (`tipo`: `brief`, `entregable`, `adjunto_chat`), versión incremental, `storage_key`, descripción y `cargado_por`.
- `revision`: evaluaciones de revisores sobre un `archivo_id` (`decision`: `visto_bueno`, `sugerir_ajustes`), nota privada y bandera `seleccionada`.
- `ronda_ajuste`: rondas de corrección por tarea (`numero`, `causa`: `revision_marca`, `inconsistencia_brief`, `cambio_alcance`, `paquete` consolidado y marcas de tiempo).
- `evento_tarea`: bitácora de auditoría y trazabilidad de cambios y acciones sobre cada tarea (`tipo` y `detalle` en JSONB).
- `notificacion`: avisos dirigidos a usuarios vinculados o no a una tarea (`titulo`, `mensaje`, `leida`).

Valores ENUM definidos en la base de datos:

- `rol_usuario`: `ADM`, `AGE`, `REV`, `SOL`
- `prioridad_nivel`: `alta`, `media`, `baja`
- `estado_tarea`: `pendiente_aceptacion`, `rechazada`, `en_proceso`, `en_revision`, `correccion`, `finalizada`, `cerrada_incumplimiento`, `cancelada`
- `tipo_archivo`: `brief`, `entregable`, `adjunto_chat`
- `decision_revision`: `visto_bueno`, `sugerir_ajustes`
- `causa_ajuste`: `revision_marca`, `inconsistencia_brief`, `cambio_alcance`

Reglas operativas relevantes en la base y el backend:

- Los datos de prueba iniciales existen en la BD compartida de Neon; cualquier creación, modificación o eliminación afecta el entorno compartido.
- Al cargar un archivo de tipo `entregable`, el backend pausa el SLA de la tarea (`sla_pausado = true`) y registra el evento correspondiente.
- Las tareas de prioridad `alta` requieren al menos un `visto_bueno` registrado para poder aprobarse y pasar a `finalizada`.
- El rol `SOL` solo puede consultar URLs de archivos cuando la tarea asociada está en estado `finalizada`.
- El rol `AGE` tiene bloqueado el acceso a revisiones y notas de revisores.

## Endpoints (API REST bajo `/api/v1`)

La API expone 39 endpoints agrupados por módulo bajo el prefijo `/api/v1` (además de `GET /health` para verificación de servicio y base de datos):

- Autenticación y sesión (`/auth`): inicio de sesión con emisión de JWT, consulta del usuario autenticado (`/auth/me`) y cierre de sesión con revocación de token (`/auth/logout`).
- Usuarios (`/usuarios`): consulta y gestión administrativa de usuarios y roles.
- Catálogos y proyectos (`/tipos-entregable`, `/proyectos`): consulta y administración de tipos de entregable y proyectos.
- Tareas (`/tareas`): listado, detalle, creación, actualización de prioridad, aceptación, rechazo, reenvío, transiciones de estado, control de SLA (pausar/reanudar), cancelación, comentarios e historial de eventos.
- Archivos (`/tareas/:id/archivos`, `/archivos/:id/url`, `/archivos/:id`): registro de archivos con versionado y URL prefirmada, obtención de URL de descarga sujeta a rol/estado y eliminación previa a revisión/cierre.
- Revisiones y ajustes (`/tareas/:id/asignar-revisores`, `/tareas/:id/revisiones`, `/tareas/:id/revision`, `/tareas/:id/ajustes`, `/tareas/:id/aprobar`, `/tareas/:id/cerrar-incumplimiento`): asignación de revisores y notificaciones, consulta filtrada por rol, registro de decisión/nota, apertura de rondas de ajuste (pasando la tarea a `correccion`), aprobación final o cierre por incumplimiento.
- Indicadores y notificaciones (`/indicadores/volumen`, `/indicadores/tiempos`, `/indicadores/rondas`, `/notificaciones`, `/notificaciones/:id/leer`): métricas agregadas y gestión de notificaciones por usuario.

## Estructura del repositorio

```
TraceApp/
├── backend/    API REST (Node.js + Express + PostgreSQL)
├── frontend/   Interfaz web (React)
└── docs/       Entregables del proyecto
```

## Documentación

- [Hito 1](docs/Hito%201.pdf): diagnóstico del problema, alineación estratégica (SAM), gobernanza (COBIT 2019 y matriz RACI), Balanced Scorecard, procesos As-Is y To-Be, product backlog con 34 historias de usuario y matriz de requerimientos no funcionales.
- [Hito 2](docs/Hito%202.pdf): prototipo de alta fidelidad en Figma, arquitectura de frontend, evaluación heurística de Nielsen, validación con usuarios (RITE), auditoría de accesibilidad WCAG, esquema de datos y mapa de la API.
- [Prototipo interactivo en Figma](https://www.figma.com/proto/mftvPfQjsGRtsRLp54dZ3T/TraceApp--copia-?node-id=2005-4648&scaling=min-zoom&content-scaling=fixed&page-id=0%3A1&starting-point-node-id=2005%3A4648&show-proto-sidebar=1)

## Equipo

- Carlos Daniel Albarracín Cruz
- María Fernanda Duarte Parra
- Nicolás Jiménez Hernández
- David Nickolai Parra Ariza
- Diego Alejandro Reyes Cárdenas
- Heric Francisco Vargas Cabiativa

Docente: Jhon Alexander García Camargo