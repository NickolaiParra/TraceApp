// Migración 000: crea el esquema base (tipos ENUM, tablas, índices y llaves) en una base vacía.
// En una base que ya tiene las tablas (por ejemplo la de Neon del proyecto) no hace nada.
// Las migraciones siguientes agregan el resto sobre este esquema.

const ESQUEMA_BASE = `
CREATE EXTENSION IF NOT EXISTS "uuid-ossp" WITH SCHEMA public;

CREATE TYPE public.causa_ajuste AS ENUM (
    'revision_marca',
    'inconsistencia_brief',
    'cambio_alcance'
);

CREATE TYPE public.decision_revision AS ENUM (
    'visto_bueno',
    'sugerir_ajustes'
);

CREATE TYPE public.estado_tarea AS ENUM (
    'pendiente_aceptacion',
    'rechazada',
    'en_proceso',
    'en_revision',
    'correccion',
    'finalizada',
    'cerrada_incumplimiento',
    'cancelada'
);

CREATE TYPE public.prioridad_nivel AS ENUM (
    'alta',
    'media',
    'baja'
);

CREATE TYPE public.rol_usuario AS ENUM (
    'ADM',
    'AGE',
    'REV',
    'SOL'
);

CREATE TYPE public.tipo_archivo AS ENUM (
    'brief',
    'entregable',
    'adjunto_chat'
);

CREATE TABLE public.archivo (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    tarea_id uuid NOT NULL,
    tipo public.tipo_archivo NOT NULL,
    version integer,
    nombre text NOT NULL,
    storage_key text NOT NULL,
    descripcion text,
    cargado_por uuid NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE public.evento_tarea (
    id bigint NOT NULL,
    tarea_id uuid NOT NULL,
    actor_id uuid NOT NULL,
    tipo text NOT NULL,
    detalle jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE SEQUENCE public.evento_tarea_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.evento_tarea_id_seq OWNED BY public.evento_tarea.id;

CREATE TABLE public.notificacion (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    usuario_id uuid NOT NULL,
    tarea_id uuid,
    titulo text NOT NULL,
    mensaje text NOT NULL,
    leida boolean DEFAULT false NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE public.proyecto (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    nombre text NOT NULL,
    objetivo text NOT NULL,
    prioridad public.prioridad_nivel DEFAULT 'media'::public.prioridad_nivel NOT NULL
);

CREATE TABLE public.revision (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    archivo_id uuid NOT NULL,
    revisor_id uuid NOT NULL,
    decision public.decision_revision NOT NULL,
    nota text NOT NULL,
    seleccionada boolean DEFAULT false NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE public.ronda_ajuste (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    tarea_id uuid NOT NULL,
    numero integer NOT NULL,
    causa public.causa_ajuste NOT NULL,
    paquete text NOT NULL,
    solicitada_at timestamp with time zone DEFAULT now() NOT NULL,
    respondida_at timestamp with time zone
);

CREATE TABLE public.tarea (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    nombre text NOT NULL,
    tipo_id uuid NOT NULL,
    proyecto_id uuid,
    solicitante_id uuid NOT NULL,
    responsable_id uuid NOT NULL,
    prioridad public.prioridad_nivel DEFAULT 'media'::public.prioridad_nivel NOT NULL,
    estado public.estado_tarea DEFAULT 'pendiente_aceptacion'::public.estado_tarea NOT NULL,
    brief jsonb NOT NULL,
    ans_snapshot jsonb NOT NULL,
    sla_pausado boolean DEFAULT false NOT NULL,
    segundos_pausados integer DEFAULT 0 NOT NULL,
    fecha_ingreso timestamp with time zone DEFAULT now() NOT NULL,
    fecha_estimada date NOT NULL,
    fecha_aceptacion timestamp with time zone,
    fecha_cierre timestamp with time zone
);

CREATE TABLE public.tipo_entregable (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    nombre text NOT NULL,
    ans_entrega_h integer NOT NULL,
    ans_ajuste_h integer NOT NULL,
    max_rondas integer DEFAULT 3 NOT NULL
);

CREATE TABLE public.usuario (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    nombre text NOT NULL,
    email text NOT NULL,
    password_hash text NOT NULL,
    rol public.rol_usuario NOT NULL,
    area text,
    activo boolean DEFAULT true NOT NULL
);

ALTER TABLE ONLY public.evento_tarea ALTER COLUMN id SET DEFAULT nextval('public.evento_tarea_id_seq'::regclass);

ALTER TABLE ONLY public.archivo
    ADD CONSTRAINT archivo_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.evento_tarea
    ADD CONSTRAINT evento_tarea_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.notificacion
    ADD CONSTRAINT notificacion_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.proyecto
    ADD CONSTRAINT proyecto_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.revision
    ADD CONSTRAINT revision_archivo_id_revisor_id_key UNIQUE (archivo_id, revisor_id);

ALTER TABLE ONLY public.revision
    ADD CONSTRAINT revision_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.ronda_ajuste
    ADD CONSTRAINT ronda_ajuste_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.tarea
    ADD CONSTRAINT tarea_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.tipo_entregable
    ADD CONSTRAINT tipo_entregable_nombre_key UNIQUE (nombre);

ALTER TABLE ONLY public.tipo_entregable
    ADD CONSTRAINT tipo_entregable_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.usuario
    ADD CONSTRAINT usuario_email_key UNIQUE (email);

ALTER TABLE ONLY public.usuario
    ADD CONSTRAINT usuario_pkey PRIMARY KEY (id);

CREATE INDEX idx_evento_tarea_id ON public.evento_tarea USING btree (tarea_id, created_at);

CREATE INDEX idx_notificacion_usuario_leida ON public.notificacion USING btree (usuario_id, leida);

CREATE INDEX idx_tarea_estado_prioridad ON public.tarea USING btree (estado, prioridad);

CREATE INDEX idx_tarea_responsable ON public.tarea USING btree (responsable_id);

CREATE INDEX idx_tarea_solicitante ON public.tarea USING btree (solicitante_id);

ALTER TABLE ONLY public.archivo
    ADD CONSTRAINT archivo_cargado_por_fkey FOREIGN KEY (cargado_por) REFERENCES public.usuario(id);

ALTER TABLE ONLY public.archivo
    ADD CONSTRAINT archivo_tarea_id_fkey FOREIGN KEY (tarea_id) REFERENCES public.tarea(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.evento_tarea
    ADD CONSTRAINT evento_tarea_actor_id_fkey FOREIGN KEY (actor_id) REFERENCES public.usuario(id);

ALTER TABLE ONLY public.evento_tarea
    ADD CONSTRAINT evento_tarea_tarea_id_fkey FOREIGN KEY (tarea_id) REFERENCES public.tarea(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.notificacion
    ADD CONSTRAINT notificacion_tarea_id_fkey FOREIGN KEY (tarea_id) REFERENCES public.tarea(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.notificacion
    ADD CONSTRAINT notificacion_usuario_id_fkey FOREIGN KEY (usuario_id) REFERENCES public.usuario(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.revision
    ADD CONSTRAINT revision_archivo_id_fkey FOREIGN KEY (archivo_id) REFERENCES public.archivo(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.revision
    ADD CONSTRAINT revision_revisor_id_fkey FOREIGN KEY (revisor_id) REFERENCES public.usuario(id);

ALTER TABLE ONLY public.ronda_ajuste
    ADD CONSTRAINT ronda_ajuste_tarea_id_fkey FOREIGN KEY (tarea_id) REFERENCES public.tarea(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.tarea
    ADD CONSTRAINT tarea_proyecto_id_fkey FOREIGN KEY (proyecto_id) REFERENCES public.proyecto(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.tarea
    ADD CONSTRAINT tarea_responsable_id_fkey FOREIGN KEY (responsable_id) REFERENCES public.usuario(id);

ALTER TABLE ONLY public.tarea
    ADD CONSTRAINT tarea_solicitante_id_fkey FOREIGN KEY (solicitante_id) REFERENCES public.usuario(id);

ALTER TABLE ONLY public.tarea
    ADD CONSTRAINT tarea_tipo_id_fkey FOREIGN KEY (tipo_id) REFERENCES public.tipo_entregable(id);
`;

const up = async (client) => {
  const { rows } = await client.query("SELECT to_regclass('public.usuario') IS NOT NULL AS existe");
  if (rows[0].existe) return;
  await client.query(ESQUEMA_BASE);
};

module.exports = { up };
