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
| Backend | Node.js con Express (API REST bajo `/api/v1`, 57 endpoints) |
| Base de datos | PostgreSQL alojada en Neon, con claves UUID, tipos ENUM propios y bitácora de eventos |
| Archivos | URLs prefirmadas: disco local en desarrollo o cualquier servicio compatible con S3 (MinIO, R2, AWS S3) |
| Despliegue | Railway: API y frontend como dos servicios, volumen para archivos y TLS automático (ver [Despliegue en Railway](#despliegue-en-railway-paso-a-paso)) |

```mermaid
flowchart LR
    N["Navegador<br/>(Allianz, agencia,<br/>jefe de área, solicitante)"]
    W["Frontend<br/>React + Vite"]
    A["API REST /api/v1<br/>Node.js + Express"]
    D[("PostgreSQL<br/>Neon o local")]
    F[("Archivos<br/>volumen /data o S3")]

    N --> W
    W -- "JSON + token JWT" --> A
    A -- "SQL (pg)" --> D
    W -. "subida y descarga<br/>con URL prefirmada" .-> F
    A -- "firma las URL" --> F
```

Cada petición a la API pasa por el mismo camino: `verificarToken` comprueba el JWT, que la sesión no esté revocada y que la cuenta siga activa; `permitirRoles` deja pasar solo a los roles de esa ruta; y la ruta arma la respuesta según quién consulta. Los nombres del personal de Allianz se cambian por "Cliente Allianz" cuando consulta la agencia (`enmascararNombre`). Los archivos no pasan por la base: la API registra la versión en la tabla `archivo` y devuelve una URL firmada con la que el navegador sube o descarga el contenido.

| Carpeta | Contenido |
|---|---|
| `backend/src/routes/` | Una ruta por módulo de la API (tareas, revisiones, archivos, usuarios, áreas, indicadores…) |
| `backend/src/middleware/` | Sesión y roles, límite de intentos de inicio de sesión y cabeceras de seguridad |
| `backend/src/db/migraciones/` | Migraciones numeradas que se aplican solas al arrancar |
| `backend/src/services/` | Almacenamiento de archivos (local o S3) y notificaciones |
| `frontend/src/views/` | Pantallas por rol: `allianz/`, `agencia/`, `jefe/`, `solicitante/` y `comun/` |
| `frontend/src/services/` | Acceso a la API (`apiReal.js`) y modo demostración con datos de ejemplo (`apiDemo.js`) |

El control de acceso por rol (RBAC) se aplica en el backend mediante JWT con revocación al cerrar sesión. Las respuestas se filtran según quién consulta, de modo que la agencia no recibe datos personales del equipo de Allianz ni las notas privadas de los revisores (Ley 1581 de 2012, ISO/IEC 27001:2022).

### Por qué este stack

- **Express y no NestJS.** El plazo era corto y el equipo pequeño. Express es liviano, se monta rápido y casi todos lo conocíamos. La sesión y los roles se resuelven con dos middlewares, y las rutas, los middlewares y los servicios están en carpetas separadas, así que se puede pasar a NestJS por partes si el sistema crece.
- **Railway y no un servidor propio con Docker.** No teníamos un servidor disponible y el plazo era de días. Railway despliega desde GitHub con cada merge a `main` y pone el TLS. El código no depende de Railway: corre en cualquier servidor con Node.js (ver [Sin Railway](#sin-railway)).
- **Neon.** Es PostgreSQL estándar y el plan gratuito alcanza para el proyecto. Para pasar a una PostgreSQL propia se exporta con `pg_dump`, se importa en la nueva base y se cambia `DATABASE_URL`, sin tocar el código.
- **Disco o S3 y no MinIO.** MinIO pide otro servidor que montar y mantener, y no teníamos dónde. El almacenamiento está detrás de `backend/src/services/almacenamiento.js`: en Railway usa el volumen `/data` y con `STORAGE_DRIVER=s3` usa cualquier servicio compatible con S3. Como el cliente acepta un endpoint propio (`STORAGE_ENDPOINT`), MinIO funciona cambiando solo las variables.

El backend corre localmente en `http://localhost:4000` (`npm run dev` dentro de `backend/`) y se conecta directamente a la base de datos compartida en Neon. Solo se distribuye por canal interno el archivo `.env` con las credenciales y parámetros de conexión requeridos. Las variables disponibles están en `backend/.env.example`.

Al arrancar, el backend aplica las migraciones pendientes de `backend/src/db/migraciones` (también con `npm run migrar`). Cada migración se registra en la tabla `schema_migracion` y se aplica una sola vez. Las migraciones solo agregan tablas y columnas; no borran datos de la base compartida. En una base vacía, la migración `000_esquema_base` crea primero el esquema completo.

## Base de datos (Neon / PostgreSQL)

La base de datos está compuesta por 12 tablas en el esquema `public`, con identificadores UUID (salvo `evento_tarea.id` secuencial) y tipos ENUM estrictos:

- `usuario`: cuentas del sistema, credenciales (`password_hash`), rol (`ADM`, `AGE`, `REV`, `SOL`), área y estado `activo`.
- `proyecto`: agrupador de tareas con nombre, objetivo y prioridad.
- `tipo_entregable`: catálogo con tiempos ANS (`ans_entrega_h`, `ans_ajuste_h`) y límite `max_rondas`.
- `tarea`: entidad central con estado, prioridad, `brief` (JSONB), `ans_snapshot` (JSONB), control de pausa/segundos del SLA y fechas de ingreso, estimada, aceptación y cierre.
- `archivo`: archivos vinculados a una tarea (`tipo`: `brief`, `entregable`, `adjunto_chat`), versión incremental, `storage_key`, descripción y `cargado_por`.
- `revision`: evaluaciones de revisores sobre un `archivo_id` (`decision`: `visto_bueno`, `sugerir_ajustes`), nota privada y bandera `seleccionada`.
- `ronda_ajuste`: rondas de corrección por tarea (`numero`, `causa`: `revision_marca`, `inconsistencia_brief`, `cambio_alcance`, `paquete` consolidado y marcas de tiempo).
- `evento_tarea`: bitácora de auditoría y trazabilidad de cambios y acciones sobre cada tarea (`tipo` y `detalle` en JSONB).
- `notificacion`: avisos dirigidos a usuarios vinculados o no a una tarea (`titulo`, `mensaje`, `leida`).
- `area`: catálogo de áreas con `prefijo` de 2 o 3 letras que forma el código de las tareas (`MK-101`) y estado `activo`.
- `token_revocado`: hash de los tokens cerrados con `/auth/logout`, para que la sesión siga cerrada aunque el servidor se reinicie.
- `schema_migracion`: migraciones ya aplicadas.

Nada se borra físicamente desde la API: usuarios, áreas y tipos de entregable se desactivan (`activo`), las tareas se cancelan y los archivos se marcan con `eliminado_at`.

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

La API expone 57 endpoints bajo el prefijo `/api/v1` (además de `GET /health`). Todos exigen `Authorization: Bearer <token>` salvo el inicio de sesión. Roles: `ADM` Administrador Allianz, `AGE` Agencia, `REV` Jefe de área (revisor), `SOL` Solicitante.

| Módulo | Endpoints |
|---|---|
| Sesión (4) | `POST /auth/login` · `GET /auth/me` · `POST /auth/logout` · `POST /auth/cambiar-password` |
| Usuarios (5) | `GET /usuarios?rol&activo&area_id` (todos los roles, datos reducidos fuera del ADM) · `POST /usuarios` · `PATCH /usuarios/:id` · `PATCH /usuarios/:id/estado` · `POST /usuarios/:id/restablecer-password` (ADM) |
| Áreas (4) | `GET /areas` (`?todas=true` para ADM) · `POST /areas` · `PATCH /areas/:id` · `PATCH /areas/:id/estado` |
| Tipos de entregable (4) | `GET /tipos-entregable` (`?activos=true`) · `POST /tipos-entregable` · `PATCH /tipos-entregable/:id` · `PATCH /tipos-entregable/:id/estado` |
| Proyectos (4) | `GET /proyectos` · `GET /proyectos/:id` · `POST /proyectos` · `PATCH /proyectos/:id` |
| Tareas (11) | `GET /tareas?estado&prioridad&responsable_id&area_id&anio&q&cursor` · `POST /tareas` · `GET /tareas/:id` · `PATCH /tareas/:id/prioridad` · `POST /tareas/:id/aceptar` · `POST /tareas/:id/rechazar` · `POST /tareas/:id/reenviar` · `POST /tareas/:id/estado` · `POST /tareas/:id/sla/pausar` · `POST /tareas/:id/sla/reanudar` · `POST /tareas/:id/cancelar` |
| Chat, notas e historial (5) | `GET /tareas/:id/comentarios` · `POST /tareas/:id/comentarios` · `GET /tareas/:id/notas-internas` · `POST /tareas/:id/notas-internas` · `GET /tareas/:id/historial` |
| Archivos (4) | `POST /tareas/:id/archivos` · `GET /tareas/:id/archivos` · `GET /archivos/:id/url` · `DELETE /archivos/:id` |
| Revisión y cierre (10) | `GET /revisiones?tarea_id` (bandeja del Jefe de área) · `POST /tareas/:id/asignar-revisores` · `GET /tareas/:id/revisiones` · `PUT /tareas/:id/revision` · `GET /tareas/:id/ajustes/borrador` · `PUT /tareas/:id/ajustes/borrador` · `DELETE /tareas/:id/ajustes/borrador` · `POST /tareas/:id/ajustes` · `POST /tareas/:id/aprobar` · `POST /tareas/:id/cerrar-incumplimiento` |
| Indicadores (3) | `GET /indicadores/volumen` · `GET /indicadores/tiempos` · `GET /indicadores/rondas` |
| Notificaciones (3) | `GET /notificaciones` · `PATCH /notificaciones/:id/leer` · `PATCH /notificaciones/leer-todas` |

Reglas que aplica el servidor:

- El código de la tarea (`MK-101`) lo asigna el servidor con el prefijo del área y un consecutivo propio de esa área. Si `POST /tareas` no envía `area_id`, se usa el área del solicitante.
- El solicitante ve las tareas de su área. La agencia ve las tareas asignadas a ella, con los nombres internos de Allianz enmascarados, y no recibe notas internas, revisiones ni el borrador de ajustes.
- Subir un archivo tiene dos pasos: `POST /tareas/:id/archivos` registra la versión y devuelve `upload_url`; el cliente envía el contenido con `PUT` a esa URL antes de 15 minutos. `GET /archivos/:id/url` devuelve el enlace temporal de descarga.
- El prefijo de un área y el nombre de un tipo de entregable no se pueden cambiar cuando ya tienen tareas. Nadie puede cambiar su propio rol ni desactivar su propia cuenta.
- Al aceptar, la tarea pasa a `inicio` y arranca el SLA; la agencia la mueve a `en_proceso` al iniciar la producción. Cada acción del flujo genera las notificaciones de quien debe actuar.
- El historial lo consultan todos los roles: la agencia no ve notas internas ni envíos a revisores, y el solicitante tampoco ve el chat.
- Las cuentas nuevas y las que tienen la contraseña restablecida por el administrador quedan marcadas con `debe_cambiar_password`: al ingresar, la persona debe elegir una contraseña propia. Cada usuario puede cambiar la suya desde el menú.
- Los errores de validación responden `400` con `errores` por campo, por ejemplo `{ ok: false, error: "Revisa los campos marcados", errores: { prefijo: "…" } }`.

## Seguridad

Estos son los controles que aplica el backend y el requisito no funcional del Hito 1 que cubre cada uno:

| Control | Cómo funciona | Requisito |
|---|---|---|
| Filtro por rol | Cada ruta declara qué roles la usan (`permitirRoles`). La agencia recibe 403 en notas internas, revisiones y borrador de ajustes, y el solicitante no ve el chat con la agencia. | RNF-01 |
| Anonimización ante la agencia | Los nombres del personal de Allianz llegan como "Cliente Allianz" y sin correos ni cargos. | RNF-02 (Ley 1581 de 2012) |
| Bitácora de solo inserción | Un trigger rechaza UPDATE, DELETE y TRUNCATE sobre `evento_tarea`, y una tarea con historial no se puede borrar. Las fechas las pone la base, no el cliente. Si un evento quedó mal, se corrige insertando otro que lo compense. | RNF-03 |
| Contraseñas | bcrypt con costo 12. Las cuentas con un hash más débil se actualizan solas la próxima vez que la persona ingresa. Las cuentas nuevas y las restablecidas deben cambiar la contraseña al entrar. | RNF-07 |
| Sesiones | JWT de 8 horas. Al cerrar sesión el token queda revocado en la base, así que no sirve aunque no haya vencido. | RNF-07 |
| Límite de intentos | Después de 5 intentos fallidos con el mismo correo, o 20 desde la misma IP, el inicio de sesión responde 429 durante 15 minutos. | RNF-07 (OWASP ASVS) |
| Cabeceras HTTP | `X-Content-Type-Options`, `X-Frame-Options`, `Content-Security-Policy`, `Referrer-Policy`, `Strict-Transport-Security` y `Cache-Control: no-store` en todas las respuestas. | RNF-07 (OWASP ASVS) |
| Aviso de tratamiento de datos | La pantalla de inicio de sesión enlaza la Ley 1581 de 2012. | RNF-02 |

### Pruebas de roles

`backend/test/roles.test.js` crea un área, un tipo de entregable, una cuenta de cada rol y una tarea, y revisa que la agencia no reciba nombres, correos ni notas internas de Allianz y que cada rol quede fuera de las rutas que no le tocan. Corren contra una API en marcha con una base local:

```
cd backend
ADMIN_EMAIL=admin@traceapp.local ADMIN_PASSWORD=<clave> npm run test:roles
```

Por defecto apuntan a `http://localhost:4000/api/v1` (se cambia con `API_URL`). Como crean datos, se niegan a correr contra una URL que no sea local, para no llenar la base compartida.

## Despliegue en Railway (paso a paso)

TraceApp se despliega como dos servicios del mismo repositorio: la API (`backend/`) y el frontend (`frontend/`). Se necesita una base PostgreSQL propia. En una base vacía, la API crea todas las tablas al arrancar por primera vez, así que no hay que correr scripts SQL a mano.

**Requisitos:** una cuenta de [Railway](https://railway.com) con plan Hobby o superior, una copia del repositorio en GitHub de la organización y una base PostgreSQL 14 o superior. La base puede ser de Neon o de Railway (paso 1).

### 1. Base de datos

Usa una de estas dos opciones:

- **PostgreSQL de Railway.** En el proyecto, ve a **+ Add → Database → PostgreSQL**. En la API (paso 2) usa la variable `DATABASE_URL=${{Postgres.DATABASE_URL}}` y agrega `PGSSL=false`, porque la conexión interna de Railway no usa SSL.
- **Neon.** Crea un proyecto en [Neon](https://neon.tech) y copia la *connection string*, que termina en `?sslmode=require`. Esa es la `DATABASE_URL`.

### 2. Servicio de la API

1. **+ Add → GitHub Repository** y elige el repositorio. Railway crea un servicio; puedes renombrarlo como `api`.
2. En **Settings → Source**, en **Root Directory**, escribe `/backend`.
3. En **Settings → Deploy**, en **Healthcheck Path**, escribe `/api/v1/health`.
4. En **Settings → Networking**, dale a **Generate Domain** con el puerto `8080`. Anota el dominio, por ejemplo `api-production.up.railway.app`.
5. Haz clic derecho sobre el servicio, elige **Attach volume** y móntalo en `/data`. Ahí se guardan los archivos (briefs y entregas) para que no se pierdan al redesplegar.
6. En **Variables**, agrega:

| Variable | Valor |
|---|---|
| `DATABASE_URL` | La cadena de conexión del paso 1 |
| `PGSSL` | `false`, solo con la PostgreSQL de Railway |
| `JWT_SECRET` | Una clave aleatoria larga (40 caracteres o más) que no se comparte con nadie |
| `PORT` | `8080` |
| `STORAGE_DIR` | `/data/uploads` |
| `ADMIN_NOMBRE` | El nombre del primer administrador |
| `ADMIN_EMAIL` | El correo del primer administrador |
| `ADMIN_PASSWORD` | Su contraseña inicial (8 caracteres o más) |

Las variables `ADMIN_*` solo se usan si la base todavía no tiene ningún administrador. En una base que ya está en uso no cambian nada.

### 3. Servicio del frontend

1. **+ Add → GitHub Repository** con el mismo repositorio. Renombra el servicio, por ejemplo como `web`.
2. En **Settings → Source**, en **Root Directory**, escribe `/frontend`.
3. En **Settings → Networking**, dale a **Generate Domain** con el puerto `8080`. Anota el dominio.
4. En **Variables**, agrega:

| Variable | Valor |
|---|---|
| `VITE_API_URL` | `https://<dominio-de-la-API>/api/v1` |
| `VITE_DATOS_DEMO` | `false` |
| `PORT` | `8080` |

Las variables `VITE_*` se leen al compilar. Si cambian, hay que redesplegar el frontend.

### 4. Conectar los dos servicios

En las variables de la API agrega `CORS_ORIGIN` con la URL del frontend, por ejemplo `https://web-production.up.railway.app`. Así la API solo acepta peticiones de ese origen. Después dale a **Deploy** en la barra de cambios pendientes.

### 5. Primer ingreso

1. Abre `https://<dominio-de-la-API>/api/v1/health`. Debe responder `"ok": true`.
2. Abre la URL del frontend e ingresa con `ADMIN_EMAIL` y `ADMIN_PASSWORD`.
3. Borra la variable `ADMIN_PASSWORD` de la API. La cuenta ya quedó creada.
4. En **Usuarios**, crea las áreas (con su prefijo de 2 o 3 letras), los tipos de entregable y las cuentas de la agencia, los jefes de área y los solicitantes.

### Actualizaciones

Cada push a `main` redespliega los dos servicios. Las migraciones nuevas de `backend/src/db/migraciones` se aplican solas al arrancar la API y nunca borran datos.

### Almacenamiento en S3 o R2 (opcional)

En lugar del volumen, los archivos pueden ir a un servicio compatible con S3, como Cloudflare R2, AWS S3 o MinIO. Para eso:

- En la API, configura `STORAGE_DRIVER=s3`, `STORAGE_BUCKET`, `STORAGE_ENDPOINT`, `STORAGE_REGION`, `STORAGE_ACCESS_KEY` y `STORAGE_SECRET_KEY` (ver `backend/.env.example`).
- Configura el CORS del bucket para que acepte `PUT` y `GET` desde la URL del frontend.

### Sin Railway

En cualquier servidor con Node.js 20 o superior:

- **API:** dentro de `backend/`, corre `npm ci` y luego `npm start`, con las mismas variables del paso 2. Para crear el primer administrador sin arrancar el servidor, usa `npm run crear-admin`.
- **Frontend:** dentro de `frontend/`, corre `npm ci` y `VITE_API_URL=https://<api>/api/v1 npm run build`. Luego sirve la carpeta `dist/` con `npm start` o con cualquier servidor web que redirija las rutas desconocidas a `index.html`.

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
- [Deuda técnica del MVP](docs/deuda-tecnica.md): requisitos no funcionales que no se cumplen del todo, detalles de implementación por mejorar y funcionalidad pendiente.
- [Prototipo interactivo en Figma](https://www.figma.com/proto/mftvPfQjsGRtsRLp54dZ3T/TraceApp--copia-?node-id=2005-4648&scaling=min-zoom&content-scaling=fixed&page-id=0%3A1&starting-point-node-id=2005%3A4648&show-proto-sidebar=1)

## Equipo

- Carlos Daniel Albarracín Cruz
- María Fernanda Duarte Parra
- Nicolás Jiménez Hernández
- David Nickolai Parra Ariza
- Diego Alejandro Reyes Cárdenas
- Heric Francisco Vargas Cabiativa

Docente: Jhon Alexander García Camargo