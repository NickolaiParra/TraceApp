// Capa de servicios. Hoy responde con los datos de prueba de data/mock.js;
// cuando exista el backend, cada función pasa a llamar a la API REST (/api/v1).
import * as datos from '../data/mock'

const espera = (ms = 400) => new Promise((r) => setTimeout(r, ms))

export class ErrorApi extends Error {
  constructor(codigo, mensaje) {
    super(mensaje)
    this.codigo = codigo
  }
}

const sinClave = ({ ...u }) => u

// POST /auth/login
export async function iniciarSesion(correo, clave) {
  await espera(700)
  const usuario = datos.usuarios.find((u) => u.correo.toLowerCase() === correo.trim().toLowerCase())
  if (!usuario || clave !== datos.CLAVE_PRUEBA) {
    throw new ErrorApi('credenciales', 'Correo o contraseña incorrectos. Verifica tus datos e inténtalo de nuevo.')
  }
  if (!usuario.activo) {
    throw new ErrorApi('desactivada', 'Tu cuenta está desactivada. Comunícate con el Administrador de Allianz para recuperar el acceso.')
  }
  return { token: `demo-${usuario.id}`, usuario: sinClave(usuario) }
}

// GET /auth/me
export async function usuarioActual(token) {
  await espera(100)
  const id = Number(String(token).replace('demo-', ''))
  const usuario = datos.usuarios.find((u) => u.id === id && u.activo)
  if (!usuario) throw new ErrorApi('sesion', 'La sesión no es válida.')
  return sinClave(usuario)
}

export function cuentaDemo(clave) {
  return datos.cuentasDemo[clave]
}

export const CLAVE_DEMO = datos.CLAVE_PRUEBA
