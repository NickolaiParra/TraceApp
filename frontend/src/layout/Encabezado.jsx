import Icono from '../components/Icono'

// Encabezado de cada vista: título, subtítulo, acciones y campana de notificaciones.
export default function Encabezado({ titulo, subtitulo, migas, acciones, sinLeer = 0 }) {
  return (
    <div className="encabezado">
      <div className="encabezado__textos">
        {migas && <p className="encabezado__migas">{migas}</p>}
        <h1 className="encabezado__titulo">{titulo}</h1>
        {subtitulo && <p className="encabezado__subtitulo">{subtitulo}</p>}
      </div>
      <div className="encabezado__acciones">
        <button type="button" className="campana" aria-label={`Notificaciones, ${sinLeer} sin leer`}>
          <Icono nombre="campana" />
          {sinLeer > 0 && <span className="campana__contador" aria-hidden="true">{sinLeer}</span>}
        </button>
        {acciones}
      </div>
    </div>
  )
}

export function Pie({ izquierda, derecha }) {
  return (
    <footer className="pie">
      <span>{izquierda}</span>
      {derecha && <span>{derecha}</span>}
    </footer>
  )
}
