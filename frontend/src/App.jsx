import { Navigate, Route, Routes } from 'react-router-dom'
import RutaProtegida from './auth/RutaProtegida'
import AppLayout from './layout/AppLayout'
import Login from './views/comun/Login'
import VistaPendiente from './views/comun/VistaPendiente'
import TableroAllianz from './views/allianz/TableroAllianz'
import DetalleTareaAllianz from './views/allianz/DetalleTareaAllianz'
import ConsolidarObservaciones from './views/allianz/ConsolidarObservaciones'
import TableroAgencia from './views/agencia/TableroAgencia'
import DetalleTareaAgencia from './views/agencia/DetalleTareaAgencia'
import BandejaJefe from './views/jefe/BandejaJefe'
import DetalleRevision from './views/jefe/DetalleRevision'
import MisSolicitudes from './views/solicitante/MisSolicitudes'
import DetalleSolicitud from './views/solicitante/DetalleSolicitud'
import Metricas from './views/comun/Metricas'
import Usuarios from './views/allianz/Usuarios'

// Vistas ya construidas; el resto muestra un marcador hasta su módulo.
const VISTAS = {
  '/allianz/tablero': TableroAllianz,
  '/allianz/tareas/:id/:pestana?': DetalleTareaAllianz,
  '/allianz/tareas/:id/consolidar': ConsolidarObservaciones,
  '/agencia/tablero': TableroAgencia,
  '/agencia/tareas/:id/:pestana?': DetalleTareaAgencia,
  '/jefe/bandeja': BandejaJefe,
  '/jefe/tareas/:id': DetalleRevision,
  '/solicitante/solicitudes': MisSolicitudes,
  '/solicitante/tareas/:id': DetalleSolicitud,
  '/allianz/metricas': Metricas,
  '/agencia/metricas': Metricas,
  '/jefe/metricas': Metricas,
  '/solicitante/metricas': Metricas,
  '/allianz/usuarios': Usuarios,
}

const RUTAS = {
  administrador_allianz: [
    ['/allianz/tablero', 'Tablero de tareas - Allianz', 'Allianz · Seguimiento de producción audiovisual', 'M1'],
    ['/allianz/tareas/:id/:pestana?', 'Detalle de tarea', '', 'M2'],
    ['/allianz/tareas/:id/consolidar', 'Consolidar observaciones', 'Allianz · Paquete de ajustes para la agencia', 'M3'],
    ['/allianz/metricas', 'Métricas', 'Administrador Allianz · Todas las áreas y todas las tareas', 'M7'],
    ['/allianz/usuarios', 'Usuarios', 'Administrador Allianz · Crear cuentas, asignar rol y área, y desactivar accesos', 'M8'],
  ],
  agencia: [
    ['/agencia/tablero', 'Tablero de tareas', 'Agencia · Seguimiento de producción audiovisual', 'M4'],
    ['/agencia/tareas/:id/:pestana?', 'Detalle de tarea', '', 'M4'],
    ['/agencia/metricas', 'Métricas', 'Agencia · TBWA', 'M7'],
  ],
  revisor: [
    ['/jefe/bandeja', 'Bandeja de revisión', 'Aquí solo aparecen las tareas que Allianz te envía para revisión', 'M5'],
    ['/jefe/tareas/:id', 'Detalle de revisión', '', 'M5'],
    ['/jefe/metricas', 'Métricas', 'Jefe de área · Solo tareas que Allianz te envía', 'M7'],
  ],
  solicitante: [
    ['/solicitante/solicitudes', 'Mis solicitudes', 'Solo ves las tareas de tu área', 'M6'],
    ['/solicitante/tareas/:id', 'Detalle de solicitud', '', 'M6'],
    ['/solicitante/metricas', 'Métricas', 'Solicitante · Solo tu área', 'M7'],
  ],
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      {Object.entries(RUTAS).map(([rol, rutas]) => (
        <Route key={rol} element={<RutaProtegida rol={rol} />}>
          <Route element={<AppLayout />}>
            {rutas.map(([ruta, titulo, subtitulo, modulo]) => {
              const Vista = VISTAS[ruta]
              return <Route key={ruta} path={ruta} element={Vista ? <Vista /> : <VistaPendiente titulo={titulo} subtitulo={subtitulo} modulo={modulo} />} />
            })}
          </Route>
        </Route>
      ))}
      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>
  )
}
