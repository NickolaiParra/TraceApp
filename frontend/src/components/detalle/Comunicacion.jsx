import { useRef, useState } from 'react'
import Boton from '../Boton'
import { BotonDescarga } from './BriefArchivos'
import { fechaCorta, fechaHora } from '../../utils'

const MAX_MB = 250

function Adjunto({ a, accion }) {
  return (
    <div className="archivo archivo--compacto">
      <span className="archivo__icono" aria-hidden="true">▤</span>
      <div className="archivo__datos"><strong>{a.nombre}</strong><span>{a.tamano} · {a.tipo}</span></div>
      {accion}
    </div>
  )
}

// Chat Allianz / agencia por ronda de ajuste. «lado» indica quién escribe (allianz o agencia).
export function Chat({ tarea, nombreDe, rolDe, lado, destinatario, alEnviar }) {
  const [texto, setTexto] = useState('')
  const [adjuntos, setAdjuntos] = useState([])
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState('')
  const archivo = useRef(null)

  const adjuntar = (e) => {
    const nuevos = [...e.target.files]
    e.target.value = ''
    if (nuevos.some((f) => f.size > MAX_MB * 1048576)) { setError(`Cada archivo puede pesar hasta ${MAX_MB} MB.`); return }
    setError('')
    setAdjuntos((a) => [...a, ...nuevos.map((f) => ({
      nombre: f.name, tipo: f.name.split('.').pop().toUpperCase(),
      tamano: f.size > 1048576 ? `${(f.size / 1048576).toFixed(1).replace('.', ',')} MB` : `${Math.max(1, Math.round(f.size / 1024))} KB`,
    }))])
  }
  const enviar = async () => {
    setEnviando(true)
    await alEnviar(texto, adjuntos)
    setTexto(''); setAdjuntos([]); setEnviando(false)
  }

  return (
    <section className="tarjeta" aria-labelledby="chat">
      <h2 id="chat" className="tarjeta__titulo">Chat Allianz / agencia</h2>
      <p className="texto-pequeno">Compartido con la agencia · Todos los mensajes están asociados a una ronda de ajuste</p>
      {tarea.mensajes.length ? (
        <ol className="chat" aria-label="Mensajes">
          {tarea.mensajes.map((m, i) => {
            const propio = rolDe(m.autor) === lado
            return (
              <li key={i} className={`chat__mensaje ${rolDe(m.autor) === 'allianz' ? 'chat__mensaje--allianz' : ''}`}>
                <p className="chat__cabecera">
                  <strong>{nombreDe(m.autor, lado)} · {rolDe(m.autor) === 'allianz' ? 'Allianz' : 'Agencia'}{propio && <span className="sr-only"> (tú)</span>}</strong>
                  <time className="texto-pequeno" dateTime={m.fecha}>{fechaCorta(m.fecha)}</time>
                </p>
                {m.ronda > 0 && <p className="chat__ronda">Ronda de ajuste {m.ronda}{m.version && ` · v${m.version}`}</p>}
                {m.texto && <p>{m.texto}</p>}
                {m.adjuntos.map((a) => <Adjunto key={a.nombre} a={a} accion={<BotonDescarga nombre={a.nombre} />} />)}
              </li>
            )
          })}
        </ol>
      ) : <p className="vacio vacio--compacto">Aún no hay mensajes en esta tarea.</p>}
      {tarea.estado !== 'finalizado' && tarea.estado !== 'cancelada' && (
        <div className="chat__redactar">
          <label className="campo__etiqueta" htmlFor="mensaje-chat">Mensaje para {destinatario}{tarea.ronda > 0 && ` · Ronda de ajuste ${tarea.ronda}`}</label>
          <textarea id="mensaje-chat" className="campo__input campo__input--area" rows={2} placeholder="Escribe un mensaje para esta ronda de ajuste" value={texto} onChange={(e) => setTexto(e.target.value)} />
          {adjuntos.map((a, i) => (
            <Adjunto key={i} a={a} accion={<button type="button" className="btn btn--enlace" onClick={() => setAdjuntos(adjuntos.filter((_, j) => j !== i))} aria-label={`Quitar ${a.nombre}`}>Quitar</button>} />
          ))}
          {error && <p className="campo__mensaje" role="alert">{error}</p>}
          <div className="chat__acciones">
            <input ref={archivo} type="file" multiple hidden onChange={adjuntar} />
            <Boton variante="secundario" tamano="sm" onClick={() => archivo.current.click()}>Adjuntar archivos</Boton>
            <Boton tamano="sm" disabled={!texto.trim() && !adjuntos.length} cargando={enviando} textoCargando="Enviando…" onClick={enviar}>Enviar mensaje</Boton>
          </div>
        </div>
      )}
    </section>
  )
}

// Panel de documentos compartidos en el chat, agrupados por ronda.
export function DocumentosChat({ tarea, nombreDe }) {
  const docs = tarea.mensajes.flatMap((m) => m.adjuntos.map((a) => ({ ...a, m })))
  return (
    <section className="tarjeta" aria-labelledby="docs-chat">
      <h2 id="docs-chat" className="tarjeta__titulo">Documentos adjuntos en el chat</h2>
      {docs.length ? (
        <ul className="docs-chat">
          {docs.map(({ m, ...a }, i) => (
            <li key={i}>
              <p className="rondas__cabecera"><strong>{m.ronda > 0 ? `Ronda de ajuste ${m.ronda}${m.version ? ` · v${m.version}` : ''}` : 'Sin ronda'}</strong><span className="texto-pequeno">{fechaCorta(m.fecha)}</span></p>
              <BotonDescarga nombre={a.nombre} texto={a.nombre} />
              <p className="texto-pequeno">{a.tipo} · {a.tamano} · Enviado por {nombreDe(m.autor)}</p>
            </li>
          ))}
        </ul>
      ) : <p className="texto-sec">Los archivos que se compartan en el chat aparecerán aquí.</p>}
    </section>
  )
}

// Notas privadas del Jefe de área (solo Allianz).
export function NotasPrivadas({ tarea, nombreDe, cargoDe, alAgregar }) {
  const [texto, setTexto] = useState('')
  const [guardando, setGuardando] = useState(false)
  const guardar = async () => {
    setGuardando(true)
    await alAgregar(texto)
    setTexto(''); setGuardando(false)
  }
  return (
    <section className="tarjeta" aria-labelledby="notas">
      <h2 id="notas" className="tarjeta__titulo">Notas privadas del Jefe de área</h2>
      <p className="etiqueta-privada">Solo Allianz · No visible para la agencia</p>
      {tarea.notas.length ? (
        <ul className="notas">
          {tarea.notas.map((n, i) => (
            <li key={i}>
              <p className="texto-pequeno">{nombreDe(n.autor)} · {cargoDe(n.autor)} · {fechaHora(n.fecha)}{n.ronda > 0 && ` · Ronda de ajuste ${n.ronda}`}</p>
              <p className="notas__texto">{n.texto}</p>
            </li>
          ))}
        </ul>
      ) : <p className="texto-sec">Sin notas. Cuando envíes la tarea al Jefe de área, sus notas llegarán aquí.</p>}
      <div className="campo">
        <label className="campo__etiqueta" htmlFor="nueva-nota">Nueva nota privada</label>
        <textarea id="nueva-nota" className="campo__input campo__input--area" rows={2} placeholder="Escribe una nota solo para Allianz" value={texto} onChange={(e) => setTexto(e.target.value)} />
      </div>
      <Boton variante="secundario" tamano="sm" disabled={!texto.trim()} cargando={guardando} textoCargando="Guardando…" onClick={guardar}>Guardar nota</Boton>
    </section>
  )
}
