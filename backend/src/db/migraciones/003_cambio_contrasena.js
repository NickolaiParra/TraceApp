// Migración 003: marca las cuentas que deben cambiar su contraseña al ingresar
// (cuentas nuevas o con contraseña restablecida por el administrador). Solo agrega una columna.
const up = async (client) => {
  await client.query(
    'ALTER TABLE usuario ADD COLUMN IF NOT EXISTS debe_cambiar_password boolean NOT NULL DEFAULT false'
  );
};

module.exports = { up };
