import { useCallback, useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import Logo from '../components/Logo'
import Icono from '../components/Icono'
import { Avatar } from '../components/Etiquetas'
import { useSesion } from '../auth/SesionContext'
import { ROLES } from '../data/catalogos'
import { NotificacionesProvider } from './Notificaciones'
import ModalCambiarClave from '../components/usuarios/ModalCambiarClave'
import './layout.css'

function Menu({ rol, alNavegar }) {
  const { pathname } = useLocation()
  return (
    <nav aria-label="Menú principal">
      <p className="menu__seccion">{ROLES[rol].seccion}</p>
      <ul className="menu__lista">
        {ROLES[rol].menu.map((item) => (
          <li key={item.a}>
            <NavLink to={item.a} onClick={alNavegar}
              className={({ isActive }) => `menu__enlace${isActive || (item.activoEn && pathname.startsWith(item.activoEn)) ? ' active' : ''}`}
              aria-current={item.activoEn && pathname.startsWith(item.activoEn) ? 'page' : undefined}>
              <Icono nombre={item.icono} />
              {item.texto}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  )
}

function Usuario({ usuario, alSalir, alCambiarClave }) {
  return (
    <div className="menu__usuario">
      <div className="menu__persona">
        <Avatar nombre={usuario.nombre} />
        <div>
          <p className="menu__nombre">{usuario.nombre}</p>
          <p className="menu__cargo">{usuario.cargo}{usuario.area && usuario.rol === 'solicitante' ? ` · ${usuario.area}` : ''}</p>
        </div>
      </div>
      <button type="button" className="menu__salir" onClick={alCambiarClave}>
        <Icono nombre="candado" tamano={18} />
        Cambiar mi contraseña
      </button>
      <button type="button" className="menu__salir" onClick={alSalir}>
        <Icono nombre="salir" tamano={18} />
        Cerrar sesión
      </button>
    </div>
  )
}

export default function AppLayout() {
  const { usuario, salir, claveCambiada } = useSesion()
  const navegar = useNavigate()
  const ubicacion = useLocation()
  const [abierto, setAbierto] = useState(false)
  // Con una contraseña temporal, el cambio es obligatorio antes de usar el sistema.
  const [modalClave, setModalClave] = useState(usuario.debeCambiarClave ? 'obligatorio' : null)
  const cerrarModalClave = useCallback(() => setModalClave(null), [])
  const abrirModalClave = () => { setAbierto(false); setModalClave('opcional') }

  useEffect(() => { setAbierto(false) }, [ubicacion.pathname])
  useEffect(() => {
    if (!abierto) return
    const cerrar = (e) => e.key === 'Escape' && setAbierto(false)
    window.addEventListener('keydown', cerrar)
    return () => window.removeEventListener('keydown', cerrar)
  }, [abierto])

  const alSalir = () => {
    salir()
    navegar('/login', { replace: true })
  }

  return (
    <NotificacionesProvider>
    <div className="app">
      <aside className="app__menu">
        <div className="app__logo"><Logo /></div>
        <Menu rol={usuario.rol} />
        <Usuario usuario={usuario} alSalir={alSalir} alCambiarClave={abrirModalClave} />
      </aside>

      <header className="app__barra-movil">
        <Logo tamano={28} />
        <button
          type="button"
          className="app__boton-menu"
          aria-label={abierto ? 'Cerrar menú' : 'Abrir menú'}
          aria-expanded={abierto}
          aria-controls="menu-movil"
          onClick={() => setAbierto((v) => !v)}
        >
          <Icono nombre={abierto ? 'cerrar' : 'menu'} />
        </button>
      </header>

      {abierto && (
        <div className="app__cortina" onClick={() => setAbierto(false)}>
          <div id="menu-movil" className="app__menu-movil" onClick={(e) => e.stopPropagation()}>
            <Menu rol={usuario.rol} alNavegar={() => setAbierto(false)} />
            <Usuario usuario={usuario} alSalir={alSalir} alCambiarClave={abrirModalClave} />
          </div>
        </div>
      )}

      <main className="app__contenido">
        <Outlet />
      </main>

      {modalClave && (
        <ModalCambiarClave obligatorio={modalClave === 'obligatorio'} alCerrar={cerrarModalClave}
          alCambiar={claveCambiada} alSalir={alSalir} />
      )}
    </div>
    </NotificacionesProvider>
  )
}
