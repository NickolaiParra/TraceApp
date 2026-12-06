import { useRef, useState } from 'react'
import Modal from '../Modal'
import Boton from '../Boton'
import CampoTexto from '../CampoTexto'
import Selector from '../Selector'
import SelectorPrioridad from './SelectorPrioridad'
import { crearTarea } from '../../services/api'
import { idDe } from '../../utils'

const MAX_MB = 250
const VACIA = {
  nombre: '', fechaLimite: '', area: '', tipo: '', responsable: '',
  descripcion: '', objetivo: '', instrucciones: '', prioridad: '', justificacion: '', brief: null,
}
const OBLIGATORIOS = ['nombre', 'fechaLimite', 'area', 'tipo', 'responsable', 'descripcion', 'objetivo', 'prioridad']

// M-01 · Nueva tarea  /  M-05 · Duplicar tarea (base = tarea original)
export default function ModalTarea({ base, tipos, areas, responsables, usuarioId, alCerrar, alGuardar }) {
  const duplicar = Boolean(base)
  const [datos, setDatos] = useState(() => duplicar
    ? { ...VACIA, ...Object.fromEntries(Object.keys(VACIA).map((k) => [k, base[k] ?? VACIA[k]])), nombre: `${base.nombre} (copia)`, responsable: String(base.responsable), fechaLimite: '',
        // Un área o un tipo desactivado no se puede usar en una tarea nueva: se elige de nuevo.
        area: areas.some((a) => a.prefijo === base.area) ? base.area : '',
        tipo: tipos.some((t) => t.nombre === base.tipo && t.activo) ? base.tipo : '' }
    : VACIA)
  const [verInstrucciones, setVerInstrucciones] = useState(Boolean(datos.instrucciones))
  const [errorArchivo, setErrorArchivo] = useState('')
  const [guardando, setGuardando] = useState(false)
  const archivo = useRef(null)

  const set = (campo) => (e) => setDatos({ ...datos, [campo]: e?.target ? e.target.value : e })
  const valido = OBLIGATORIOS.every((c) => String(datos[c]).trim())

  const elegirArchivo = (e) => {
    const f = e.target.files[0]
    if (!f) return
    if (!/\.(pdf|docx)$/i.test(f.name)) { setErrorArchivo('Solo se aceptan archivos PDF o DOCX.'); return }
    if (f.size > MAX_MB * 1024 * 1024) { setErrorArchivo(`El archivo supera los ${MAX_MB} MB.`); return }
    setErrorArchivo('')
    setDatos({ ...datos, brief: { nombre: f.name, tamano: `${(f.size / 1048576).toFixed(1).replace('.', ',')} MB`, tipo: f.name.split('.').pop().toUpperCase(), archivo: f } })
  }

  const guardar = async () => {
    setGuardando(true)
    try {
      const tarea = await crearTarea({ ...datos, responsable: idDe(datos.responsable) }, usuarioId)
      alGuardar(tarea)
    } catch (e) {
      setErrorArchivo(e.message)
      setGuardando(false)
    }
  }

  return (
    <Modal
      ancho="lg"
      titulo={duplicar ? 'Duplicar tarea' : 'Nueva tarea'}
      subtitulo={duplicar
        ? `Ajusta los datos base de ${base.id} antes de crear la copia. La tarea original no cambia.`
        : 'Registra el requerimiento para que la agencia lo reciba en su tablero.'}
      alCerrar={alCerrar}
      pie={<>
        {!valido && <p className="modal__nota">Completa los campos obligatorios para {duplicar ? 'crear la copia' : 'crear la tarea'}</p>}
        <Boton variante="secundario" onClick={alCerrar}>Cancelar</Boton>
        <Boton disabled={!valido} cargando={guardando} textoCargando="Creando…" onClick={guardar}>{duplicar ? 'Crear copia' : 'Crear tarea'}</Boton>
      </>}
    >
      <section className="form-seccion">
        <h3 className="form-seccion__titulo">Información general</h3>
        <div className="form-rejilla">
          <CampoTexto etiqueta="Nombre de la tarea *" className="form-rejilla__ancho" value={datos.nombre} onChange={set('nombre')} placeholder="Ej.: Campaña de seguridad vial" data-autofocus />
          <CampoTexto etiqueta="Fecha de entrega *" tipo="date" value={datos.fechaLimite} onChange={set('fechaLimite')} />
          <Selector etiqueta="Área solicitante *" placeholder={areas.length ? 'Selecciona el área' : 'No hay áreas registradas'}
            ayuda={areas.length ? 'El ID se forma con el prefijo del área' : 'Crea las áreas en Usuarios › Áreas'} disabled={!areas.length}
            opciones={areas.map((a) => ({ valor: a.prefijo, texto: `${a.prefijo} · ${a.nombre}` }))} value={datos.area} onChange={set('area')} />
          <Selector etiqueta="Tipo de entregable *" placeholder="Selecciona el tipo"
            opciones={tipos.filter((t) => t.activo).map((t) => ({ valor: t.nombre, texto: t.nombre }))} value={datos.tipo} onChange={set('tipo')} />
          <Selector etiqueta="Responsable en la agencia *" placeholder="Selecciona a la persona"
            opciones={responsables.map((u) => ({ valor: String(u.id), texto: `${u.nombre} · ${u.cargo}` }))} value={datos.responsable} onChange={set('responsable')} />
        </div>
      </section>

      <section className="form-seccion">
        <h3 className="form-seccion__titulo">Brief de producción</h3>
        <CampoTexto etiqueta="Descripción del requerimiento *" multilinea value={datos.descripcion} onChange={set('descripcion')} placeholder="Qué se necesita y para qué" />
        <CampoTexto etiqueta="Objetivo y especificaciones del entregable *" multilinea value={datos.objetivo} onChange={set('objetivo')} placeholder="Duración, formato, resolución, subtítulos, cierre de marca…" />
        <div className="campo">
          <span className="campo__etiqueta" id="doc-apoyo">Documento de apoyo (opcional)</span>
          <div className="adjunto">
            <input ref={archivo} type="file" accept=".pdf,.docx" hidden onChange={elegirArchivo} />
            <Boton variante="secundario" tamano="sm" aria-describedby="doc-apoyo" onClick={() => archivo.current.click()}>Seleccionar archivo</Boton>
            {datos.brief
              ? <span className="adjunto__nombre">{datos.brief.nombre} · {datos.brief.tamano} <button type="button" className="btn btn--enlace" onClick={() => setDatos({ ...datos, brief: null })}>Quitar</button></span>
              : <span className="campo__ayuda">PDF o DOCX, máx. {MAX_MB} MB</span>}
          </div>
          {errorArchivo && <p className="campo__mensaje" role="alert">{errorArchivo}</p>}
        </div>
        <button type="button" className="desplegable" aria-expanded={verInstrucciones} onClick={() => setVerInstrucciones((v) => !v)}>
          <span aria-hidden="true">{verInstrucciones ? '−' : '+'}</span> Instrucciones adicionales (opcional)
        </button>
        {verInstrucciones && (
          <CampoTexto etiqueta="Instrucciones adicionales" multilinea value={datos.instrucciones} onChange={set('instrucciones')} placeholder="Referencias, tono, restricciones de marca…" />
        )}
      </section>

      <section className="form-seccion">
        <h3 className="form-seccion__titulo">Configuración</h3>
        <SelectorPrioridad leyenda="Prioridad *" nombre="prioridad-tarea" valor={datos.prioridad} onChange={set('prioridad')} />
        <CampoTexto etiqueta="Justificación de prioridad (opcional)" value={datos.justificacion} onChange={set('justificacion')} placeholder="Ej.: lanzamiento con fecha fija" />
      </section>
    </Modal>
  )
}
