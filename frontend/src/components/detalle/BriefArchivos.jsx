import { fechaHora } from '../../utils'
import { urlDescarga } from '../../services/api'

const descargar = (nombre, archivoId) => async () => {
  const enlace = archivoId ? await urlDescarga(archivoId).catch(() => null) : null
  if (enlace) { window.open(enlace, '_blank', 'noopener'); return }
  // Datos de prueba (sin archivo real): se genera un archivo de texto como marcador de la descarga.
  const url = URL.createObjectURL(new Blob([`Archivo de prueba: ${nombre}`], { type: 'text/plain' }))
  const a = Object.assign(document.createElement('a'), { href: url, download: nombre })
  a.click()
  URL.revokeObjectURL(url)
}

export function BotonDescarga({ nombre, texto = 'Descargar', archivoId = null }) {
  return <button type="button" className="btn btn--enlace" onClick={descargar(nombre, archivoId)} aria-label={`${texto} ${nombre}`}>{texto}</button>
}

// Tarjeta «Última entrega» con el archivo más reciente.
export function UltimaEntrega({ tarea }) {
  const ultima = tarea.entregas.at(-1)
  return (
    <section className="tarjeta" aria-labelledby="ultima">
      <h2 id="ultima" className="tarjeta__titulo">Última entrega{ultima && ` · v${ultima.version}`}</h2>
      {ultima ? (
        <>
          {ultima.resumen && <p>{ultima.resumen}</p>}
          <div className="archivo">
            <span className="archivo__icono" aria-hidden="true">▤</span>
            <div className="archivo__datos">
              <strong>{ultima.archivo}</strong>
              <span>{ultima.tipo} · {ultima.tamano} · Ronda de ajuste {ultima.ronda} · {tarea.estado === 'finalizado' ? 'Aprobada' : 'En revisión'}</span>
            </div>
            <BotonDescarga nombre={ultima.archivo} archivoId={ultima.archivoId} />
          </div>
        </>
      ) : <p className="texto-sec">La agencia aún no ha cargado entregas.</p>}
    </section>
  )
}

// V-05 / V-13 · Brief y archivos: brief, instrucciones, última entrega e historial versionado.
// «cargaNueva» (agencia) reemplaza la tarjeta de última entrega por la carga de una nueva versión.
export default function BriefArchivos({ tarea, nombreDe, cargadasPor = 'agencia', cargaNueva }) {
  const ultima = tarea.entregas.at(-1)
  return (
    <div className="detalle-columnas">
      <div className="detalle-columnas__principal">
        <section className="tarjeta" aria-labelledby="brief">
          <h2 id="brief" className="tarjeta__titulo">Brief de producción</h2>
          <h3 className="subtitulo-tarjeta">Objetivo y audiencia</h3>
          <p>{tarea.audiencia || tarea.descripcion}</p>
          <h3 className="subtitulo-tarjeta">Entregable solicitado</h3>
          <p>{tarea.objetivo}</p>
        </section>
        {(tarea.instrucciones || tarea.instruccionesExtra) && (
          <section className="tarjeta" aria-labelledby="instrucciones">
            <h2 id="instrucciones" className="tarjeta__titulo">Instrucciones adicionales</h2>
            {tarea.instrucciones && <p>{tarea.instrucciones}</p>}
            {tarea.instruccionesExtra && <p>{tarea.instruccionesExtra}</p>}
          </section>
        )}
        {cargaNueva ?? <UltimaEntrega tarea={tarea} />}
      </div>
      <aside className="detalle-columnas__lateral">
        <section className="tarjeta" aria-labelledby="doc-original">
          <h2 id="doc-original" className="tarjeta__titulo">Documento original adjunto</h2>
          {tarea.brief ? (
            <>
              <p><strong>{tarea.brief.nombre}</strong></p>
              <p className="texto-pequeno">{tarea.brief.tipo} · {tarea.brief.tamano} · {fechaHora(tarea.fechaCreacion)} · {nombreDe(tarea.responsableAllianz)}</p>
              <BotonDescarga nombre={tarea.brief.nombre} texto="Descargar documento original" archivoId={tarea.brief.archivoId} />
            </>
          ) : <p className="texto-sec">La tarea se creó sin documento de apoyo.</p>}
        </section>
        <section className="tarjeta" aria-labelledby="historial">
          <h2 id="historial" className="tarjeta__titulo">Historial de entregables</h2>
          {tarea.entregas.length ? (
            <>
              <p className="texto-pequeno">{tarea.entregas.length} {tarea.entregas.length === 1 ? 'versión' : 'versiones'} · Cargadas por {nombreDe(ultima.autor)}, {cargadasPor}</p>
              <ol className="versiones">
                {[...tarea.entregas].reverse().map((e, i) => (
                  <li key={e.version} className={i === 0 ? 'versiones__item versiones__item--actual' : 'versiones__item'}>
                    <p className="versiones__cabecera">
                      <span>v{e.version} · Ronda de ajuste {e.ronda}</span>
                      {i === 0 && <span className="etiqueta etiqueta--exito">Última versión</span>}
                    </p>
                    <strong>{e.archivo}</strong>
                    <span className="texto-pequeno">{e.tipo} · {e.tamano} · {fechaHora(e.fecha)}</span>
                    <span>{e.descripcion}</span>
                    <span className="versiones__pie">
                      <span className="texto-pequeno">{i === 0 ? (tarea.estado === 'finalizado' ? 'Aprobada' : 'En revisión') : `Reemplazada por v${e.version + 1}`}</span>
                      <BotonDescarga nombre={e.archivo} archivoId={e.archivoId} />
                    </span>
                  </li>
                ))}
              </ol>
            </>
          ) : <p className="texto-sec">Aún no hay versiones. Cada entrega de la agencia queda aquí como v1, v2, v3…</p>}
        </section>
      </aside>
    </div>
  )
}
