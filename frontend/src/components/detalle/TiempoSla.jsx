import { ahora, horasEntre, fechaCorta } from '../../utils'


// Tarjeta «Tiempo SLA»: horas consumidas sobre el total del tipo de entregable.
export default function TiempoSla({ tarea, horasTotales }) {
  if (!tarea.aceptadaEn) {
    return (
      <section className="tarjeta" aria-labelledby="tiempo-sla">
        <h2 id="tiempo-sla" className="tarjeta__titulo">Tiempo SLA</h2>
        <p className="texto-sec">El SLA de {horasTotales} h inicia cuando la agencia acepte la tarea.</p>
      </section>
    )
  }
  const corte = tarea.corteSla ?? ahora()
  const usadas = Math.min(horasEntre(tarea.aceptadaEn, corte), horasTotales)
  const pct = Math.round((usadas / horasTotales) * 100)
  const cerrada = tarea.estado === 'finalizado'
  const nivel = cerrada ? (tarea.sla === 'entregada' ? 'en_tiempo' : 'vencida')
    : pct >= 100 ? 'vencida' : pct >= 80 ? 'por_vencer' : 'en_tiempo'
  const textoNivel = cerrada
    ? (tarea.sla === 'entregada' ? 'Entregada a tiempo' : 'Entregada fuera de plazo')
    : { vencida: 'Vencida', por_vencer: `Por vencer · ${pct} % del plazo`, en_tiempo: 'En tiempo' }[nivel]
  return (
    <section className="tarjeta" aria-labelledby="tiempo-sla">
      <h2 id="tiempo-sla" className="tarjeta__titulo">Tiempo SLA</h2>
      <div className="sla-medidor__fila">
        <strong>{usadas} h de {horasTotales} h · {pct} % consumido</strong>
        <span className={`sla--${nivel} sla-medidor__estado`}>{textoNivel}</span>
      </div>
      <div className={`sla-medidor sla-medidor--${nivel}`} role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label="Tiempo SLA consumido">
        <span style={{ width: `${pct}%` }} />
      </div>
      <p>{cerrada ? 'La tarea está cerrada; el registro de tiempo se detuvo.' : `Quedan ${horasTotales - usadas} h para la fecha límite.`}</p>
      <p className="texto-pequeno">Inicio: {fechaCorta(tarea.aceptadaEn)}, tras la aceptación. Cómputo continuo, sin pausas. Corte: {fechaCorta(corte)}.</p>
    </section>
  )
}
