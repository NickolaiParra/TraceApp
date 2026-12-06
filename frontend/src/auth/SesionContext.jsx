import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { cerrarSesion, iniciarSesion, usuarioActual } from '../services/api'

const SesionContext = createContext(null)
const CLAVE = 'traceapp.token'

export function SesionProvider({ children }) {
  const [usuario, setUsuario] = useState(null)
  const [cargando, setCargando] = useState(true)

  useEffect(() => {
    const token = sessionStorage.getItem(CLAVE)
    if (!token) { setCargando(false); return }
    usuarioActual(token)
      .then(setUsuario)
      .catch(() => sessionStorage.removeItem(CLAVE))
      .finally(() => setCargando(false))
  }, [])

  const ingresar = useCallback(async (correo, clave) => {
    const { token, usuario: u } = await iniciarSesion(correo, clave)
    sessionStorage.setItem(CLAVE, token)
    setUsuario(u)
    return u
  }, [])

  const salir = useCallback(() => {
    cerrarSesion()
    sessionStorage.removeItem(CLAVE)
    setUsuario(null)
  }, [])

  // Tras cambiar la contraseña se quita la marca de contraseña temporal de la sesión actual.
  const claveCambiada = useCallback(() => setUsuario((u) => (u ? { ...u, debeCambiarClave: false } : u)), [])

  const valor = useMemo(() => ({ usuario, cargando, ingresar, salir, claveCambiada }), [usuario, cargando, ingresar, salir, claveCambiada])
  return <SesionContext.Provider value={valor}>{children}</SesionContext.Provider>
}

export function useSesion() {
  return useContext(SesionContext)
}
