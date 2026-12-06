import { useRef, useState } from 'react'
import Boton from '../../components/Boton'

const MAX_MB = 250
const ACEPTA = 'image/*,video/*,application/pdf,.zip'
const tamanoDe = (bytes) => (bytes > 1048576 ? `${(bytes / 1048576).toFixed(1).replace('.', ',').replace(',0', '')} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`)

// V-13 · Tarjeta «Nueva versión · Carga local». Cada envío crea la siguiente versión (vN) y conserva el historial.
export default function NuevaVersion({ tarea, alEnviar }) {
  const [archivo, setArchivo] = useState(null)
  const [descripcion, setDescripcion] = useState('')
  const [error, setError] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [encima, setEncima] = useState(false)
  const entrada = useRef(null)

  const ultima = tarea.entregas.at(-1)
  const siguiente = (ultima?.version ?? 0) + 1
  const habilitada = ['en_proceso', 'correccion'].includes(tarea.estado)
  const motivo = {
    por_aceptar: 'Acepta la tarea para poder cargar versiones.',
    rechazada: 'La tarea fue rechazada.',
    inicio: 'Inicia la producción (Resumen › Estado de la tarea) para poder cargar versiones.',
    en_revision: `Mientras v${ultima?.version} está en revisión, espera la respuesta del cliente para enviar.`,
    finalizado: 'La tarea está cerrada; no admite nuevas versiones.',
    cancelada: 'La tarea fue cancelada.',
  }[tarea.estado]

  const elegir = (f) => {
    if (!f) return
    if (f.size > MAX_MB * 1048576) { setError(`El archivo supera ${MAX_MB} MB.`); return }
    setError('')
    setArchivo({ nombre: f.name, tipo: f.name.split('.').pop().toUpperCase(), tamano: tamanoDe(f.size), file: f })
  }
  const enviar = async () => {
    setEnviando(true)
    try {
      await alEnviar({ archivo: archivo.nombre, tipo: archivo.tipo, tamano: archivo.tamano, descripcion, file: archivo.file })
      setArchivo(null); setDescripcion('')
    } catch (e) {
      setError(e.message)
    }
    setEnviando(false)
  }

  return (
    <section className="tarjeta" aria-labelledby="nueva-version">
      <h2 id="nueva-version" className="tarjeta__titulo">Nueva versión · Carga local</h2>
      <p className="texto-sec">Imágenes, PDF, video o ZIP · Máximo {MAX_MB} MB por archivo. Selecciona un archivo de tu equipo.</p>
      <div className={`zona-carga ${encima ? 'zona-carga--encima' : ''} ${habilitada ? '' : 'zona-carga--inactiva'}`}
        onDragOver={(e) => { if (habilitada) { e.preventDefault(); setEncima(true) } }}
        onDragLeave={() => setEncima(false)}
        onDrop={(e) => { e.preventDefault(); setEncima(false); if (habilitada) elegir(e.dataTransfer.files[0]) }}>
        <p>Arrastra aquí un archivo o selecciónalo en tu equipo</p>
        <input ref={entrada} type="file" accept={ACEPTA} hidden onChange={(e) => { elegir(e.target.files[0]); e.target.value = '' }} />
        <Boton variante="secundario" tamano="sm" disabled={!habilitada} onClick={() => entrada.current.click()}>Seleccionar archivo</Boton>
      </div>
      {archivo && (
        <div className="archivo">
          <span className="archivo__icono" aria-hidden="true">▤</span>
          <div className="archivo__datos"><strong>{archivo.nombre}</strong><span>{archivo.tipo} · {archivo.tamano} · Archivo local preparado</span></div>
          <button type="button" className="btn btn--enlace" onClick={() => setArchivo(null)} aria-label={`Quitar ${archivo.nombre}`}>Quitar</button>
        </div>
      )}
      {archivo && (
        <div className="campo">
          <label className="campo__etiqueta" htmlFor="descripcion-version">Descripción de la versión (opcional)</label>
          <input id="descripcion-version" className="campo__input" placeholder="Ej.: Video 16:9 con los ajustes de la ronda" value={descripcion} onChange={(e) => setDescripcion(e.target.value)} />
        </div>
      )}
      {error && <p className="campo__mensaje" role="alert">{error}</p>}
      <p className="texto-pequeno proxima-version"><strong>Próxima versión v{siguiente}</strong> · Aún no generada ni enviada</p>
      <p className="texto-pequeno">Cada carga confirmada crea una versión nueva y conserva el historial. {habilitada ? `Al enviar, la tarea pasa a En revisión${tarea.ronda > 0 ? ` en la ronda de ajuste ${tarea.ronda}` : ''}.` : motivo}</p>
      <Boton bloque disabled={!habilitada || !archivo} cargando={enviando} textoCargando="Enviando…" onClick={enviar}>Enviar nueva versión</Boton>
    </section>
  )
}
