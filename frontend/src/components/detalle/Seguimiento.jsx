import { CAUSAS_AJUSTE } from '../../data/catalogos'
import { fechaCorta } from '../../utils'
import useEsMovil from '../../hooks/useEsMovil'

const X = 10 // eje principal
const XR = 32 // rama de ajustes

// Grafo de la línea de tiempo: eje principal y ramas para ajustes y nuevo alcance.
function Grafo({ eventos, ALTO }) {
  const alto = eventos.length * ALTO
  const y = (i) => i * ALTO + 10
  const enRama = (e) => e.tipo === 'ajuste'
  return (
    <svg className="linea-tiempo__grafo" width="44" height={alto} aria-hidden="true">
      <line x1={X} y1={y(0)} x2={X} y2={y(eventos.findLastIndex((e) => !enRama(e)))} className="grafo__eje" />
      {eventos.map((e, i) => enRama(e) && (
        <path key={`r${i}`} className="grafo__rama"
          d={`M${X} ${y(i - 1)} C ${XR} ${y(i - 1) + 14}, ${XR} ${y(i) - 14}, ${XR} ${y(i)}${i < eventos.length - 1
            ? ` C ${XR} ${y(i) + 14}, ${XR} ${y(i + 1) - 14}, ${X} ${y(i + 1)}` : ''}`} />
      ))}
      {eventos.map((e, i) => {
        const ultimo = i === eventos.length - 1
        const cx = enRama(e) ? XR : X
        return ultimo
          ? <g key={i}><circle cx={cx} cy={y(i)} r="7" className="grafo__anillo" /><circle cx={cx} cy={y(i)} r="3.5" className="grafo__nodo" /></g>
          : <circle key={i} cx={cx} cy={y(i)} r="4" className={`grafo__nodo grafo__nodo--${e.tipo}`} />
      })}
    </svg>
  )
}

// Tarjeta «Línea de tiempo» con el grafo de eventos.
export function LineaTiempo({ eventos, titulo = 'Línea de tiempo', subtitulo = 'Del evento más antiguo al más reciente · Todas las horas son locales', className = '' }) {
  const ALTO = useEsMovil() ? 66 : 50 // alto de cada fila de la línea de tiempo
  return (
    <section className={`tarjeta ${className}`} aria-labelledby="linea-tiempo">
      <h2 id="linea-tiempo" className="tarjeta__titulo">{titulo}</h2>
      <p className="texto-pequeno">{subtitulo}</p>
      <div className="linea-tiempo">
        <Grafo eventos={eventos} ALTO={ALTO} />
        <ol className="linea-tiempo__lista">
          {eventos.map((e, i) => (
            <li key={i} style={{ height: ALTO }}>
              <span className="linea-tiempo__fecha">{fechaCorta(e.fecha)}</span>
              <div>
                <p className="linea-tiempo__titulo">{e.titulo}</p>
                <p className="linea-tiempo__detalle">{e.detalle}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}

// V-06 / V-14 · Seguimiento: línea de tiempo, rondas de ajuste y estado de la revisión.
export default function Seguimiento({ tarea, estadoRevision, mostrarCausas = true }) {
  return (
    <div className="detalle-columnas">
      <LineaTiempo eventos={tarea.eventos} className="detalle-columnas__principal" />
      <aside className="detalle-columnas__lateral">
        <section className="tarjeta" aria-labelledby="rondas">
          <h2 id="rondas" className="tarjeta__titulo">Historial de rondas de ajuste{mostrarCausas && ' y causas'}</h2>
          {tarea.rondas.length ? (
            <>
              <p className="texto-sec">
                {tarea.rondas.length} {tarea.rondas.length === 1 ? 'ronda de ajuste vinculada' : 'rondas de ajuste vinculadas'} a {[...new Set(tarea.rondas.map((r) => `v${r.version}`))].join(', ').replace(/, (?=[^,]*$)/, ' y ')}. Cada paquete reúne las observaciones enviadas a la agencia.
              </p>
              <ul className="rondas">
                {tarea.rondas.map((r) => (
                  <li key={r.numero}>
                    <p className="rondas__cabecera"><strong>Ronda de ajuste {r.numero} · v{r.version}</strong><span className="texto-pequeno">{fechaCorta(r.fecha)}</span></p>
                    {mostrarCausas && <p className="rondas__causa">{CAUSAS_AJUSTE[r.causa]}</p>}
                    <p className="rondas__descripcion">{r.descripcion}</p>
                    <p className="texto-pequeno">{r.resultado}</p>
                  </li>
                ))}
              </ul>
            </>
          ) : <p className="texto-sec">Sin rondas de ajuste. Cuando Allianz solicite ajustes, cada ronda aparecerá aquí con su causa.</p>}
        </section>
        {estadoRevision && (
          <section className="tarjeta" aria-labelledby="estado-revision">
            <h2 id="estado-revision" className="tarjeta__titulo">Estado de la revisión actual</h2>
            <p>{estadoRevision.texto}</p>
            <p className="texto-pequeno">{estadoRevision.pie}</p>
          </section>
        )}
      </aside>
    </div>
  )
}
