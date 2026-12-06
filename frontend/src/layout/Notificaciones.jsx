import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useLocation, useNavigate } from 'react-router-dom'
import Icono from '../components/Icono'
import { useSesion } from '../auth/SesionContext'
import { contarNoLeidas, listarNotificaciones, marcarLeida } from '../services/api'
import { ahora, fechaCorta } from '../utils'

const NotificacionesContext = createContext({ sinLeer: 0, abrir: () => {} })
export const useNotificaciones = () => useContext(NotificacionesContext)

// Ruta del detalle de la tarea según el rol; los avisos de conversación abren la pestaña Comunicación.
const BASE = { administrador_allianz: '/allianz/tareas', agencia: '/agencia/tareas', revisor: '/jefe/tareas', solicitante: '/solicitante/tareas' }
const A_COMUNICACION = ['comentario', 'revision', 'ajuste']
function rutaDe(rol, n) {
  const ruta = `${BASE[rol]}/${n.tarea}`
  return ['administrador_allianz', 'agencia'].includes(rol) && A_COMUNICACION.includes(n.tipo) ? `${ruta}/comunicacion` : ruta
}

const ICONO = { entrega: 'solicitudes', revision: 'bandeja', comentario: 'campana', tarea: 'tablero', ajuste: 'alerta', prioridad: 'alerta', sla: 'reloj', finalizada: 'check', cancelada: 'cerrar' }

// «hace 5 min», «hace 3 h», «ayer», o la fecha corta si pasó más de una semana.
export function antiguedad(iso, hasta = ahora()) {
  const min = Math.max(0, Math.round((new Date(hasta) - new Date(iso)) / 60000))
  if (min < 1) return 'Ahora'
  if (min < 60) return `Hace ${min} min`
  const h = Math.floor(min / 60)
  if (h < 24) return `Hace ${h} h`
  const d = Math.floor(h / 24)
  if (d === 1) return 'Ayer'
  return d < 7 ? `Hace ${d} días` : fechaCorta(iso).split(' · ')[0]
}

// Estado compartido de la campana: contador de no leídas y apertura del panel (V-02).
export function NotificacionesProvider({ children }) {
  const { usuario } = useSesion()
  const { pathname } = useLocation()
  const [sinLeer, setSinLeer] = useState(0)
  const [abierto, setAbierto] = useState(false)

  const refrescar = useCallback(() => contarNoLeidas(usuario).then(setSinLeer), [usuario])
  useEffect(() => { refrescar() }, [refrescar, pathname])
  useEffect(() => {
    const t = setInterval(refrescar, 20000)
    return () => clearInterval(t)
  }, [refrescar])

  const valor = useMemo(() => ({ sinLeer, abrir: () => setAbierto(true) }), [sinLeer])
  return (
    <NotificacionesContext.Provider value={valor}>
      {children}
      {abierto && <PanelNotificaciones alCerrar={() => setAbierto(false)} alCambiar={refrescar} />}
    </NotificacionesContext.Provider>
  )
}

// Botón de campana del encabezado con el contador de no leídas.
export function Campana() {
  const { sinLeer, abrir } = useNotificaciones()
  return (
    <button type="button" className="campana" onClick={abrir} aria-haspopup="dialog"
      aria-label={sinLeer ? `Notificaciones, ${sinLeer} sin leer` : 'Notificaciones'}>
      <Icono nombre="campana" />
      {sinLeer > 0 && <span className="campana__contador" aria-hidden="true">{sinLeer}</span>}
    </button>
  )
}

// V-02 · Panel de notificaciones: lateral en escritorio y a pantalla completa en móvil.
function PanelNotificaciones({ alCerrar, alCambiar }) {
  const { usuario } = useSesion()
  const navegar = useNavigate()
  const [lista, setLista] = useState(null)
  const ref = useRef(null)

  useEffect(() => { listarNotificaciones(usuario).then(setLista) }, [usuario])
  useEffect(() => {
    const anterior = document.activeElement
    ref.current?.querySelector('button')?.focus()
    const tecla = (e) => e.key === 'Escape' && alCerrar()
    window.addEventListener('keydown', tecla)
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', tecla)
      document.body.style.overflow = ''
      anterior?.focus?.()
    }
  }, [alCerrar])

  const noLeidas = lista?.filter((n) => !n.leida).length ?? 0
  const marcarTodas = async () => {
    setLista((l) => l.map((n) => ({ ...n, leida: true })))
    await marcarLeida(usuario)
    alCambiar()
  }
  const abrir = async (n) => {
    if (!n.leida) await marcarLeida(usuario, n.id)
    alCambiar()
    alCerrar()
    navegar(rutaDe(usuario.rol, n))
  }

  return createPortal(
    <div className="notif__fondo" onMouseDown={(e) => e.target === e.currentTarget && alCerrar()}>
      <aside ref={ref} className="notif" role="dialog" aria-modal="true" aria-labelledby="notif-titulo">
        <div className="notif__cabecera">
          <div>
            <h2 id="notif-titulo" className="notif__titulo">Notificaciones</h2>
            <p className="notif__resumen" aria-live="polite">
              {!lista ? 'Cargando…' : noLeidas ? `${noLeidas} sin leer` : 'Todas leídas'}
            </p>
          </div>
          <button type="button" className="modal__cerrar" onClick={alCerrar} aria-label="Cerrar notificaciones">
            <Icono nombre="cerrar" />
          </button>
        </div>
        {lista?.length > 0 && (
          <div className="notif__barra">
            <button type="button" className="btn btn--enlace" disabled={!noLeidas} onClick={marcarTodas}>Marcar todas como leídas</button>
          </div>
        )}
        <div className="notif__cuerpo">
          {lista && noLeidas === 0 && lista.length > 0 && (
            <div className="notif__al-dia">
              <Icono nombre="check" tamano={20} />
              <span>Estás al día: no tienes notificaciones sin leer.</span>
            </div>
          )}
          {lista?.length === 0 && (
            <div className="vacio notif__vacio">
              <strong>No tienes notificaciones</strong>
              <p>Aquí verás los avisos de tus tareas: entregas, rondas de ajuste, revisiones y comentarios.</p>
            </div>
          )}
          <ul className="notif__lista">
            {lista?.map((n) => (
              <li key={n.id}>
                <button type="button" className={`notif__item ${n.leida ? '' : 'notif__item--nueva'}`} onClick={() => abrir(n)}>
                  <span className={`notif__icono notif__icono--${n.tipo}`} aria-hidden="true"><Icono nombre={ICONO[n.tipo] ?? 'campana'} tamano={18} /></span>
                  <span className="notif__texto">
                    <span className="notif__item-titulo">{n.titulo}</span>
                    <span className="notif__descripcion">{n.descripcion}</span>
                    <span className="notif__tiempo">{antiguedad(n.fecha)}</span>
                  </span>
                  {!n.leida && <span className="notif__punto"><span className="sr-only">Sin leer</span></span>}
                </button>
              </li>
            ))}
          </ul>
        </div>
      </aside>
    </div>,
    document.body,
  )
}
