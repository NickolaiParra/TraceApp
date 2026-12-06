import { Campana } from './Notificaciones'

// Encabezado de cada vista: título, subtítulo, acciones y campana de notificaciones.
export default function Encabezado({ titulo, subtitulo, migas, acciones }) {
  return (
    <div className="encabezado">
      <div className="encabezado__textos">
        {migas && <p className="encabezado__migas">{migas}</p>}
        <h1 className="encabezado__titulo">{titulo}</h1>
        {subtitulo && <p className="encabezado__subtitulo">{subtitulo}</p>}
      </div>
      <div className="encabezado__acciones">
        <Campana />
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
