import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import Encabezado, { Pie } from '../../layout/Encabezado'
import Boton from '../../components/Boton'
import Modal from '../../components/Modal'
import Barras from '../../components/metricas/Barras'
import { FILTROS_INICIALES, armarInforme, resumenFiltros } from '../../components/metricas/informes'
import { exportarExcel, exportarPdf } from '../../components/metricas/exportar'
import { PERIODOS } from '../../components/metricas/calculo'
import { useSesion } from '../../auth/SesionContext'
import useEsMovil from '../../hooks/useEsMovil'
import { contarNoLeidas, listarAreas, listarResponsablesAgencia, listarTareasMetricas, listarTiposEntregable } from '../../services/api'
import { ROLES } from '../../data/catalogos'
import { ahora, fechaHora } from '../../utils'
import './metricas.css'

// V-09, V-16, V-19 y V-22 · Métricas por rol, con M-14 Exportar métricas y M-15 Exportación lista.
export default function Metricas() {
  const { usuario } = useSesion()
  const esMovil = useEsMovil()
  const [tareas, setTareas] = useState(null)
  const [ctx, setCtx] = useState({ tipos: [], areas: [], responsables: [] })
  const [sinLeer, setSinLeer] = useState(0)
  const [filtros, setFiltros] = useState(FILTROS_INICIALES)
  const [verFiltros, setVerFiltros] = useState(false)
  const [modal, setModal] = useState(null)

  useEffect(() => {
    listarTareasMetricas().then(setTareas)
    Promise.all([listarTiposEntregable(), listarAreas(), listarResponsablesAgencia()])
      .then(([tipos, areas, responsables]) => setCtx({ tipos, areas, responsables }))
    contarNoLeidas(usuario.rol).then(setSinLeer)
  }, [usuario.rol])

  const informe = useMemo(() => (tareas ? armarInforme(usuario.rol, tareas, filtros, { ...ctx, usuario }) : null), [tareas, filtros, ctx, usuario])
  const cerrar = useCallback(() => setModal(null), [])
  const filtrosTexto = informe ? resumenFiltros(informe, filtros) : ''
  const nombreArchivo = `metricas-${ROLES[usuario.rol].seccion.toLowerCase().replaceAll(' ', '-').normalize('NFD').replace(/[̀-ͯ]/g, '')}-${ahora().slice(0, 10)}`

  const exportar = (formato) => {
    const generado = fechaHora(ahora())
    const archivo = formato === 'excel'
      ? exportarExcel(informe, filtrosTexto, generado, nombreArchivo)
      : exportarPdf(informe, filtrosTexto, generado, nombreArchivo)
    setModal({ tipo: 'lista', formato, archivo })
  }

  const controles = informe?.filtros.map((f) => (
    <label key={f.clave} className="filtro-pastilla">
      <span>{f.etiqueta}:</span>
      <select value={filtros[f.clave]} onChange={(e) => setFiltros((x) => ({ ...x, [f.clave]: e.target.value }))}>
        {f.opciones.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
      </select>
    </label>
  ))

  return (
    <>
      <Encabezado titulo={informe?.titulo ?? 'Métricas'} subtitulo={informe?.subtitulo} sinLeer={sinLeer}
        acciones={<Boton variante="secundario" disabled={!informe} onClick={() => setModal({ tipo: 'exportar' })}>Exportar</Boton>} />

      {!informe ? <p className="cargando" role="status">Calculando métricas…</p> : (
        <>
          {esMovil && informe.filtros.length > 1 ? (
            <>
              <button type="button" className="btn btn--secundario btn--bloque" aria-expanded={verFiltros} onClick={() => setVerFiltros((v) => !v)}>
                Filtros · {PERIODOS[filtros.periodo]} {verFiltros ? '−' : '+'}
              </button>
              {verFiltros && <div className="filtros-metricas filtros-metricas--panel">{controles}</div>}
            </>
          ) : <div className="filtros-metricas">{controles}</div>}

          <div className={`indicadores indicadores--${informe.indicadores.length}`}>
            {informe.indicadores.map((i) => (
              <div key={i.texto} className="indicador">
                <p className="indicador__texto">{i.texto}</p>
                <p className={`indicador__valor indicador__valor--${i.tono}`}>{i.valor}</p>
                {i.sub && <p className="indicador__sub">{i.sub}</p>}
              </div>
            ))}
          </div>

          <div className="graficos">
            {informe.graficos.map((g) => <Barras key={g.id} {...g} />)}
            {(informe.listas ?? []).map((l) => (
              <section key={l.id} className="tarjeta grafico" aria-labelledby={l.id}>
                <h2 id={l.id} className="tarjeta__titulo">{l.titulo}</h2>
                {l.items.length ? (
                  <ul className="lista-metricas">
                    {l.items.map((x) => (
                      <li key={x.id}>
                        <strong>{x.id}</strong>
                        <div><p className="lista-metricas__nombre">{x.nombre}</p><p className="texto-pequeno">{x.detalle}</p></div>
                        <Link to={x.enlace}>Ver detalle</Link>
                      </li>
                    ))}
                  </ul>
                ) : <p className="texto-sec">{l.vacio}</p>}
              </section>
            ))}
          </div>
        </>
      )}
      <Pie izquierda={`${ROLES[usuario.rol].seccion} · Métricas · Seguimiento de producción audiovisual`} derecha={`Actualizado: ${fechaHora(ahora())}`} />

      {modal?.tipo === 'exportar' && (
        <Modal titulo="Exportar métricas" subtitulo={informe.subtitulo} alCerrar={cerrar}
          pie={<>
            <Boton variante="secundario" onClick={cerrar}>Cancelar</Boton>
            <Boton variante="secundario" onClick={() => exportar('excel')}>Exportar Excel</Boton>
            <Boton onClick={() => exportar('pdf')}>Exportar PDF</Boton>
          </>}>
          <div className="alerta alerta--info aviso-exportar">
            <strong>Se exportan los filtros activos</strong>
            <p>{filtrosTexto}.</p>
            <p>El archivo incluye los indicadores, gráficos y tablas del periodo, en formato PDF o Excel.</p>
          </div>
        </Modal>
      )}
      {modal?.tipo === 'lista' && (
        <Modal titulo="Informe exportado" subtitulo={`${ROLES[usuario.rol].nombre} · ${PERIODOS[filtros.periodo]}`} alCerrar={cerrar} ancho="sm"
          pie={<button type="button" className="btn btn--primario btn--bloque" data-autofocus onClick={cerrar}>Entendido</button>}>
          <div className="alerta alerta--exito aviso-exportar">
            <strong>El informe de métricas se {modal.formato === 'excel' ? 'descargó' : 'generó'}.</strong>
            <p>Incluye los indicadores, gráficos y tablas del periodo seleccionado.</p>
            <p>{modal.formato === 'excel'
              ? `Archivo ${modal.archivo}: ábrelo con Excel.`
              : 'En la ventana de impresión elige «Guardar como PDF» para guardarlo en tu equipo.'}</p>
          </div>
        </Modal>
      )}
    </>
  )
}
