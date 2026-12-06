import Encabezado, { Pie } from '../../layout/Encabezado'

// Marcador de las vistas que se construyen en los siguientes módulos.
export default function VistaPendiente({ titulo, subtitulo, modulo }) {
  return (
    <>
      <Encabezado titulo={titulo} subtitulo={subtitulo} />
      <div className="vacio">
        <strong>{titulo}</strong>
        Esta vista se construye en el módulo {modulo}.
      </div>
      <Pie izquierda="TraceApp · Seguimiento de producción audiovisual" />
    </>
  )
}
