// Migración 004: la bitácora de eventos (evento_tarea) queda de solo inserción (RNF-03).
// Con estos eventos se mide el cumplimiento del ANS de la agencia, así que nadie debe poder
// editarlos ni borrarlos, ni desde la API ni entrando directamente a la base.
// - Un trigger rechaza cualquier UPDATE, DELETE o TRUNCATE sobre evento_tarea.
// - La llave hacia tarea pasa de ON DELETE CASCADE a RESTRICT: borrar una tarea ya no se lleva
//   su historial; las tareas se cancelan desde la API, no se borran.
// Si un error dejó un evento equivocado, se corrige insertando otro evento que lo compense.
const up = async (client) => {
  await client.query(`
    CREATE OR REPLACE FUNCTION bloquear_cambios_evento_tarea() RETURNS trigger AS $$
    BEGIN
      RAISE EXCEPTION 'evento_tarea es de solo inserción: no se permite %', TG_OP
        USING ERRCODE = 'insufficient_privilege';
    END;
    $$ LANGUAGE plpgsql`);

  await client.query('DROP TRIGGER IF EXISTS evento_tarea_solo_insercion ON evento_tarea');
  await client.query(`
    CREATE TRIGGER evento_tarea_solo_insercion
      BEFORE UPDATE OR DELETE ON evento_tarea
      FOR EACH ROW EXECUTE FUNCTION bloquear_cambios_evento_tarea()`);

  await client.query('DROP TRIGGER IF EXISTS evento_tarea_sin_truncate ON evento_tarea');
  await client.query(`
    CREATE TRIGGER evento_tarea_sin_truncate
      BEFORE TRUNCATE ON evento_tarea
      FOR EACH STATEMENT EXECUTE FUNCTION bloquear_cambios_evento_tarea()`);

  await client.query('ALTER TABLE evento_tarea DROP CONSTRAINT IF EXISTS evento_tarea_tarea_id_fkey');
  await client.query(`
    ALTER TABLE evento_tarea
      ADD CONSTRAINT evento_tarea_tarea_id_fkey
      FOREIGN KEY (tarea_id) REFERENCES tarea(id) ON DELETE RESTRICT`);
};

module.exports = { up };
