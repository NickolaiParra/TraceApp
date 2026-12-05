# TraceApp

Sistema de trazabilidad y gestión B2B para el control de la producción audiovisual, la medición de SLA y la centralización de requerimientos entre Allianz y su agencia de comunicaciones (TBWA).

Proyecto del curso **2025982 – Sistemas de Información**, Facultad de Ingeniería, Universidad Nacional de Colombia.

## El problema

Allianz contrata a una agencia externa para producir su contenido audiovisual, pero hoy no existe un espacio compartido para seguir ese trabajo. Las solicitudes se registran en un Excel de tráfico y el seguimiento se hace por correo, Teams y una reunión semanal. Por eso no se puede responder con datos:

- ¿En qué está trabajando la agencia en este momento?
- ¿Qué está priorizando?
- ¿Cuántas tareas termina por semana?
- ¿Cuánto tarda en entregar una pieza y en responder a un ajuste?

Esto se traduce en tres dolores: ausencia de métricas de desempeño, dependencia del seguimiento manual y retrabajo (rondas de corrección) que nadie contabiliza.

## La solución

TraceApp es una plataforma web compartida entre Allianz y la agencia que registra el ciclo completo de cada solicitud y lo compara con los tiempos acordados (ANS / SLA, también llamado *Way of Working*):

- **Registro de tareas** con nombre, tipo de entregable, prioridad, fechas, responsable y brief adjunto.
- **Línea de tiempo por tarea**, representada como un grafo de nodos y ramas al estilo Git: creación, en proceso, en revisión, corrección y cierre (*merge*).
- **Cronómetro de SLA** que arranca cuando la agencia acepta la tarea, se detiene al cargar el entregable y puede pausarse con motivo.
- **Rondas de ajuste** consolidadas en un único paquete por ronda, con causa clasificada (error de la agencia, solicitud poco clara o cambio de alcance).
- **Indicadores**: tareas por semana, tiempo promedio de entrega, tiempo de respuesta a ajustes, % de cumplimiento del ANS, rondas promedio y % de tareas aprobadas en la primera entrega.
- **Alertas** cuando una tarea llega al 80 % del tiempo acordado o lo supera.

## Roles

| Rol | Qué hace |
|---|---|
| **Administrador Allianz** | Crea tareas, asigna prioridades, consolida observaciones, solicita ajustes, aprueba entregas, administra usuarios y ve los indicadores. |
| **Agencia** | Ve su cola de trabajo ordenada por prioridad, acepta o rechaza tareas, actualiza estados y carga entregables versionados. Ve al cliente como "Cliente Allianz". |
| **Revisor (Jefe de área)** | Revisa entregables, da su visto bueno o sugiere ajustes mediante notas privadas que la agencia nunca ve. |
| **Solicitante** | Consulta en modo solo lectura el estado de las piezas de su área y descarga el material una vez aprobado. |

## Flujo de una tarea

```
inicio → en_proceso → en_revision → finalizado
                          ↑   ↓
                       correccion
```

Una tarea también puede terminar como `rechazada` (la agencia la devuelve antes de iniciar) o `cerrada_incumplimiento` (supera el límite de rondas de su tipo de entregable).

## Arquitectura propuesta

| Capa | Tecnología |
|---|---|
| Frontend | SPA en React, con componentes organizados en átomos, organismos y vistas por rol |
| Backend | Node.js con Express (API REST bajo `/api/v1`, 32 endpoints) |
| Base de datos | PostgreSQL, con bitácora de eventos de solo inserción |
| Archivos | MinIO (compatible con S3) con URLs prefirmadas |
| Despliegue | Docker Compose, Nginx como proxy inverso y TLS con Let's Encrypt |

Todo el stack es de código abierto y autogestionado, sin servicios propietarios de pago. El control de acceso por rol (RBAC) se aplica en el backend: las respuestas se filtran según quién pregunta, de modo que la agencia no recibe datos personales del equipo de Allianz ni las notas privadas de los revisores (Ley 1581 de 2012, ISO/IEC 27001:2022).

### Modelo de datos mínimo

Ocho tablas: `usuario`, `tarea`, `tipo_entregable`, `proyecto`, `archivo`, `revision`, `ronda_ajuste` y `evento_tarea`. Lo que se puede calcular (número de rondas, tiempos, alertas e indicadores) no se guarda, sino que se deriva de las rondas, los archivos y la bitácora de eventos.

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
