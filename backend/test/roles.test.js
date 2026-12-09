// Pruebas de lo que recibe cada rol (RNF-01 y RNF-02).
// Crean sus propios datos (un área, un tipo de entregable, tres cuentas y una tarea) contra una
// API en marcha y revisan que la agencia no reciba nombres ni correos del personal de Allianz,
// ni notas internas, y que cada rol quede fuera de las rutas que no le corresponden.
//
// Uso, con la API corriendo sobre una base local de pruebas:
//   ADMIN_EMAIL=... ADMIN_PASSWORD=... npm run test:roles
// API_URL cambia la dirección (por defecto http://localhost:4000/api/v1). Para no llenar de
// datos de prueba la base compartida, solo corre contra localhost salvo PRUEBAS_REMOTAS=true.
const { test, before } = require('node:test');
const assert = require('node:assert/strict');

const API = (process.env.API_URL || 'http://localhost:4000/api/v1').replace(/\/$/, '');
const ADMIN = { email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD };

const esLocal = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?\//.test(`${API}/`);
if (!esLocal && process.env.PRUEBAS_REMOTAS !== 'true') {
  throw new Error(`API_URL apunta a ${API}. Estas pruebas crean datos: úsalas solo con una base local (o PRUEBAS_REMOTAS=true).`);
}
if (!ADMIN.email || !ADMIN.password) {
  throw new Error('Faltan ADMIN_EMAIL y ADMIN_PASSWORD de un administrador de la base de pruebas.');
}

const pedir = async (metodo, ruta, token, cuerpo) => {
  const r = await fetch(`${API}${ruta}`, {
    method: metodo,
    headers: {
      ...(cuerpo ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {})
    },
    body: cuerpo ? JSON.stringify(cuerpo) : undefined
  });
  const json = await r.json().catch(() => ({}));
  return { status: r.status, json };
};

const crear = async (ruta, token, cuerpo) => {
  const { status, json } = await pedir('POST', ruta, token, cuerpo);
  assert.ok(status === 200 || status === 201, `POST ${ruta} respondió ${status}: ${JSON.stringify(json)}`);
  return json.data;
};

const ingresar = async (email, password) => {
  const { status, json } = await pedir('POST', '/auth/login', null, { email, password });
  assert.equal(status, 200, `No se pudo ingresar con ${email}: ${JSON.stringify(json)}`);
  return json.token;
};

const sufijo = Date.now().toString(36);
const letras = () => Array.from({ length: 3 }, () => String.fromCharCode(65 + Math.floor(Math.random() * 26))).join('');
const CLAVE = 'Prueba-roles-123';
const NOTA_SECRETA = `nota interna de prueba ${sufijo}`;

// Datos de Allianz que la agencia nunca debe recibir
const internos = {};
const tokens = {};
let tarea;

before(async () => {
  tokens.ADM = await ingresar(ADMIN.email, ADMIN.password);
  const yo = await pedir('GET', '/auth/me', tokens.ADM);
  internos.admin = { nombre: yo.json.data.nombre, email: yo.json.data.email };

  let area;
  for (let i = 0; i < 5 && !area; i++) {
    const r = await pedir('POST', '/areas', tokens.ADM, { nombre: `Área pruebas ${sufijo}-${i}`, prefijo: letras() });
    if (r.status === 201 || r.status === 200) area = r.json.data;
  }
  assert.ok(area, 'No se pudo crear un área de prueba');

  const tipo = await crear('/tipos-entregable', tokens.ADM, {
    nombre: `Tipo pruebas ${sufijo}`, ans_entrega_h: 32, ans_ajuste_h: 8, max_rondas: 1
  });

  const cuentas = {
    AGE: { nombre: `Agencia Prueba ${sufijo}`, email: `age.${sufijo}@pruebas.local` },
    REV: { nombre: `Jefa Revisora ${sufijo}`, email: `rev.${sufijo}@pruebas.local`, area_id: area.id },
    SOL: { nombre: `Solicitante Interno ${sufijo}`, email: `sol.${sufijo}@pruebas.local`, area_id: area.id }
  };
  for (const [rol, datos] of Object.entries(cuentas)) {
    const u = await crear('/usuarios', tokens.ADM, { ...datos, rol, password: CLAVE });
    cuentas[rol].id = u.id;
    tokens[rol] = await ingresar(datos.email, CLAVE);
  }
  internos.revisor = cuentas.REV;
  internos.solicitante = cuentas.SOL;

  tarea = await crear('/tareas', tokens.ADM, {
    nombre: `Pieza de prueba ${sufijo}`,
    tipo_id: tipo.id,
    responsable_id: cuentas.AGE.id,
    solicitante_id: cuentas.SOL.id,
    area_id: area.id,
    prioridad: 'alta',
    fecha_estimada: '2030-01-31'
  });
  await crear(`/tareas/${tarea.id}/notas-internas`, tokens.ADM, { texto: NOTA_SECRETA });
  await crear(`/tareas/${tarea.id}/comentarios`, tokens.ADM, { mensaje: `Comentario de Allianz ${sufijo}` });
});

// Revisa que en la respuesta no aparezca ningún nombre ni correo interno, ni la nota interna
const sinDatosInternos = (json, ruta) => {
  const texto = JSON.stringify(json);
  for (const persona of Object.values(internos)) {
    assert.ok(!texto.includes(persona.nombre), `${ruta} expone el nombre «${persona.nombre}» a la agencia`);
    assert.ok(!texto.includes(persona.email), `${ruta} expone el correo «${persona.email}» a la agencia`);
  }
  assert.ok(!texto.includes(NOTA_SECRETA), `${ruta} expone una nota interna a la agencia`);
};

test('la agencia ve las tareas sin nombres ni correos de Allianz', async () => {
  for (const ruta of ['/tareas', `/tareas/${tarea.id}`, `/tareas/${tarea.id}/historial`, `/tareas/${tarea.id}/comentarios`, '/usuarios']) {
    const { status, json } = await pedir('GET', ruta, tokens.AGE);
    assert.equal(status, 200, `GET ${ruta} respondió ${status}`);
    sinDatosInternos(json, `GET ${ruta}`);
  }
});

test('la agencia recibe "Cliente Allianz" en lugar del solicitante', async () => {
  const { json } = await pedir('GET', `/tareas/${tarea.id}`, tokens.AGE);
  assert.equal(json.data.solicitante_nombre, 'Cliente Allianz');
});

test('la agencia no entra a notas internas, revisiones ni borrador de ajustes', async () => {
  for (const ruta of [`/tareas/${tarea.id}/notas-internas`, `/tareas/${tarea.id}/revisiones`, `/tareas/${tarea.id}/ajustes/borrador`, '/revisiones']) {
    const { status } = await pedir('GET', ruta, tokens.AGE);
    assert.equal(status, 403, `GET ${ruta} debería responder 403 a la agencia y respondió ${status}`);
  }
});

test('el jefe de área y el solicitante no ven las notas internas', async () => {
  for (const rol of ['REV', 'SOL']) {
    const { status } = await pedir('GET', `/tareas/${tarea.id}/notas-internas`, tokens[rol]);
    assert.equal(status, 403, `${rol} debería recibir 403 en notas internas`);
    const historial = await pedir('GET', `/tareas/${tarea.id}/historial`, tokens[rol]);
    assert.ok(!JSON.stringify(historial.json).includes(NOTA_SECRETA), `${rol} ve la nota interna en el historial`);
  }
});

test('el solicitante no ve el chat entre Allianz y la agencia', async () => {
  const { status } = await pedir('GET', `/tareas/${tarea.id}/comentarios`, tokens.SOL);
  assert.equal(status, 403);
});

test('solo el administrador crea tareas y usuarios', async () => {
  for (const rol of ['AGE', 'REV', 'SOL']) {
    const t = await pedir('POST', '/tareas', tokens[rol], { nombre: 'x' });
    assert.equal(t.status, 403, `${rol} no debería poder crear tareas`);
    const u = await pedir('POST', '/usuarios', tokens[rol], { nombre: 'x' });
    assert.equal(u.status, 403, `${rol} no debería poder crear usuarios`);
  }
});

test('sin token no se accede a la API', async () => {
  const { status } = await pedir('GET', '/tareas');
  assert.equal(status, 401);
});
