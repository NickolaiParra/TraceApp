const bcrypt = require('bcryptjs');

// RNF-07: bcrypt con factor de costo de 12 o más. Cada punto duplica el trabajo de quien
// intente adivinar contraseñas a partir de una copia de la base.
const COSTO_BCRYPT = 12;

const cifrarContrasena = (contrasena) => bcrypt.hash(contrasena, COSTO_BCRYPT);

// Los hashes creados con un costo menor se rehacen cuando la persona ingresa,
// que es el único momento en que el servidor tiene la contraseña en claro.
const necesitaRecifrar = (hash) => bcrypt.getRounds(hash) < COSTO_BCRYPT;

module.exports = { COSTO_BCRYPT, cifrarContrasena, necesitaRecifrar };
