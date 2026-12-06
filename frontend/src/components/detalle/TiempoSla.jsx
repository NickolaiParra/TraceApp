import { ahora, horasEntre, fechaCorta } from '../../utils'
import { horasEnPausa } from '../../services/api'

const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`

// Tarjeta «Tiempo SLA»: horas consumidas sobre el total del tipo de entregable, descontando pausas.
export default function TiempoSla({ tarea, horasTotales }) {
  if (!tarea.aceptadaEn) {
    const rechazada = tarea.estado === 'rechazada'
    return (
      <section className="tarjeta" aria-labelledby="tiempo-sla">
        <h2 id="tiempo-sla" className="tarjeta__titulo">Tiempo SLA</h2>
        <div className="sla-medidor__fila">
          <strong>0 h de {horasTotales} h · 0 % consumido</strong>
          <span className="sla--no_iniciado sla-medidor__estado">No iniciado</span>
        </div>
        <div className="sla-medidor" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={0} aria-label="Tiempo SLA consumido"><span style={{ width: 0 }} /></div>
        <p>{rechazada ? 'La agencia rechazó la tarea; el SLA no se inició.' : `El SLA de ${horasTotales} h comenzará al aceptar la tarea.`}</p>
        <p className="texto-pequeno">Sin aceptación ni pausas registradas.</p>
      </section>
    )
  }
  const enPausa = Boolean(tarea.pausa)
  const corte = tarea.corteSla ?? ahora()
  const pausadas = horasEnPausa(tarea, corte)
  const usadas = Math.min(Math.max(0, horasEntre(tarea.aceptadaEn, corte) - pausadas), horasTotales)
  const pct = Math.round((usadas / horasTotales) * 100)
  const cerrada = tarea.estado === 'finalizado'
  const nivel = cerrada ? (tarea.sla === 'entregada' ? 'en_tiempo' : 'vencida')
    : pct >= 100 ? 'vencida' : pct >= 80 ? 'por_vencer' : 'en_tiempo'
  const textoNivel = cerrada
    ? (tarea.sla === 'entregada' ? 'Entregada a tiempo' : 'Entregada fuera de plazo')
    : `${{ vencida: 'Vencida', por_vencer: `Por vencer · ${pct} %`, en_tiempo: 'En tiempo' }[nivel]} · ${enPausa ? 'En pausa' : 'Activo'}`
  const numPausas = (tarea.pausas?.length ?? 0) + (enPausa ? 1 : 0)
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
      <p>{cerrada ? 'La tarea está cerrada; el registro de tiempo se detuvo.'
        : enPausa ? `SLA en pausa desde el ${fechaCorta(tarea.pausa.desde)} · Motivo: ${tarea.pausa.motivo}`
          : `Quedan ${horasTotales - usadas} h para la fecha límite.`}</p>
      <p className="texto-pequeno">
        Inicio: {fechaCorta(tarea.aceptadaEn)}, tras la aceptación. {numPausas ? `${plural(numPausas, 'pausa', 'pausas')} · ${pausadas} h sin contar` : 'Sin pausas'}. Corte: {fechaCorta(corte)}.
        {numPausas > 0 && ' Una pausa conserva el tiempo consumido; no reinicia el SLA.'}
      </p>
    </section>
  )
}
