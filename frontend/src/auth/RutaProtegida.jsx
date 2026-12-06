import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useSesion } from './SesionContext'
import { ROLES } from '../data/catalogos'

// Deja pasar solo a usuarios con sesión y con el rol indicado.
export default function RutaProtegida({ rol }) {
  const { usuario, cargando } = useSesion()
  const ubicacion = useLocation()
  if (cargando) return null
  if (!usuario) return <Navigate to="/login" replace state={{ desde: ubicacion.pathname }} />
  if (usuario.rol !== rol) return <Navigate to={ROLES[usuario.rol].inicio} replace />
  return <Outlet />
}
