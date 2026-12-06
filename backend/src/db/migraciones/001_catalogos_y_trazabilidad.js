// Migración 001: solo agrega tablas y columnas. No borra ni renombra nada de lo existente,
// así que el código anterior sigue funcionando contra la misma base.

// Prefijo sugerido a partir del nombre del área: iniciales de las palabras largas
// ("Calidad de Vida" -> CV) o la inicial y una consonante ("Seguros" -> SG). Algunos nombres
// conocidos usan el prefijo del prototipo. El administrador puede cambiarlo mientras el área no tenga tareas.
const PREFIJOS_CONOCIDOS = { MARKETING: 'MK', MERCADEO: 'MK', COMUNICACIONES: 'CM' };

const sugerirPrefijo = (nombre) => {
  const limpio = nombre.normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase();
  if (PREFIJOS_CONOCIDOS[limpio.trim()]) return PREFIJOS_CONOCIDOS[limpio.trim()];
  const palabras = limpio.split(/[^A-Z]+/).filter((p) => p.length > 2);
  if (palabras.length >= 2) return palabras.slice(0, 3).map((p) => p[0]).join('').slice(0, 3);
  const p = palabras[0] || limpio.replace(/[^A-Z]/g, '') || 'AR';
  const consonantes = p.slice(1).replace(/[AEIOU]/g, '');
  return (p[0] + (consonantes[0] || p[1] || 'X')).slice(0, 2);
};

const up = async (client) => {
  // Catálogo de áreas con prefijo propio (forma el código de las tareas: MK-101)
  await client.query(`
    CREATE TABLE IF NOT EXISTS area (
      id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
      nombre text NOT NULL UNIQUE,
      prefijo varchar(3) NOT NULL UNIQUE CHECK (prefijo ~ '^[A-Z]{2,3}$'),
      activo boolean NOT NULL DEFAULT true,
      created_at timestamptz NOT NULL DEFAULT now()
    )`);

  // Usuarios: referencia al área, cargo y último acceso
  await client.query(`
    ALTER TABLE usuario
      ADD COLUMN IF NOT EXISTS area_id uuid REFERENCES area(id),
      ADD COLUMN IF NOT EXISTS cargo text,
      ADD COLUMN IF NOT EXISTS ultimo_acceso timestamptz`);

  // Tipos de entregable: borrado lógico
  await client.query(`
    ALTER TABLE tipo_entregable
      ADD COLUMN IF NOT EXISTS activo boolean NOT NULL DEFAULT true`);

  // Tareas: área, código visible (MK-101) y borrador del paquete de ajustes
  await client.query(`
    ALTER TABLE tarea
      ADD COLUMN IF NOT EXISTS area_id uuid REFERENCES area(id),
      ADD COLUMN IF NOT EXISTS codigo text UNIQUE,
      ADD COLUMN IF NOT EXISTS borrador_ajustes jsonb,
      ADD COLUMN IF NOT EXISTS borrador_guardado_at timestamptz`);

  // Archivos: tamaño, tipo MIME y borrado lógico
  await client.query(`
    ALTER TABLE archivo
      ADD COLUMN IF NOT EXISTS tamano_bytes bigint,
      ADD COLUMN IF NOT EXISTS mime text,
      ADD COLUMN IF NOT EXISTS eliminado_at timestamptz,
      ADD COLUMN IF NOT EXISTS eliminado_por uuid REFERENCES usuario(id)`);

  // Sesiones cerradas con /auth/logout (persisten aunque el servidor se reinicie)
  await client.query(`
    CREATE TABLE IF NOT EXISTS token_revocado (
      hash text PRIMARY KEY,
      expira_at timestamptz NOT NULL
    )`);

  // Índices de apoyo
  await client.query('CREATE INDEX IF NOT EXISTS idx_evento_tarea_tarea_tipo ON evento_tarea (tarea_id, tipo)');
  await client.query('CREATE INDEX IF NOT EXISTS idx_notificacion_usuario ON notificacion (usuario_id, leida)');

  // Datos existentes: cada texto de área de los usuarios pasa a ser un área del catálogo
  const { rows: nombres } = await client.query(
    `SELECT DISTINCT trim(area) AS nombre FROM usuario
     WHERE area IS NOT NULL AND trim(area) <> ''
       AND trim(area) NOT IN (SELECT nombre FROM area)`
  );
  const { rows: usados } = await client.query('SELECT prefijo FROM area');
  const prefijos = new Set(usados.map((r) => r.prefijo));
  for (const { nombre } of nombres) {
    let prefijo = sugerirPrefijo(nombre);
    for (let i = 0; prefijos.has(prefijo) && i < 26; i += 1) {
      prefijo = prefijo.slice(0, 2) + String.fromCharCode(65 + i);
    }
    prefijos.add(prefijo);
    await client.query('INSERT INTO area (nombre, prefijo) VALUES ($1, $2)', [nombre, prefijo]);
  }

  await client.query(`
    UPDATE usuario u SET area_id = a.id
    FROM area a
    WHERE u.area_id IS NULL AND trim(u.area) = a.nombre`);

  // Tareas existentes: toman el área de su solicitante y reciben código consecutivo por área
  await client.query(`
    UPDATE tarea t SET area_id = u.area_id
    FROM usuario u
    WHERE t.area_id IS NULL AND u.id = t.solicitante_id AND u.area_id IS NOT NULL`);

  await client.query(`
    WITH numeradas AS (
      SELECT t.id, a.prefijo,
             ROW_NUMBER() OVER (PARTITION BY t.area_id ORDER BY t.fecha_ingreso, t.id) AS n
      FROM tarea t
      JOIN area a ON a.id = t.area_id
      WHERE t.codigo IS NULL
    )
    UPDATE tarea t SET codigo = numeradas.prefijo || '-' || (100 + numeradas.n)
    FROM numeradas
    WHERE numeradas.id = t.id`);
};

module.exports = { up, sugerirPrefijo };
