import { useRef, useState } from 'react'
import Boton from '../Boton'
import { BotonDescarga } from './BriefArchivos'
import { Avatar } from '../Etiquetas'
import { fechaCorta } from '../../utils'

const MAX_MB = 250

// Agrupa mensajes o notas por ronda de ajuste, en orden de llegada.
function porRonda(items) {
  const grupos = []
  items.forEach((it, i) => {
    const ultimo = grupos.at(-1)
    if (ultimo && ultimo.ronda === it.ronda) ultimo.items.push({ ...it, i })
    else grupos.push({ ronda: it.ronda, version: it.version, items: [{ ...it, i }] })
  })
  return grupos
}
const tituloRonda = (g) => (g.ronda > 0 ? `Ronda de ajuste ${g.ronda}${g.version ? ` · v${g.version}` : ''}` : 'Antes de la primera entrega')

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
      archivo: f,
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
      <p className="texto-pequeno">Compartido con {lado === 'agencia' ? 'Cliente Allianz' : 'la agencia'} · Todos los mensajes están asociados a una ronda de ajuste</p>
      {tarea.mensajes.length ? (
        <ol className="chat" aria-label="Mensajes por ronda de ajuste">
          {porRonda(tarea.mensajes).map((g) => (
            <li key={g.items[0].i} className="chat__grupo">
              <p className="chat__separador"><span>{tituloRonda(g)}</span></p>
              <ol className="chat__mensajes">
                {g.items.map((m) => {
                  const origen = rolDe(m.autor)
                  const propio = origen === lado
                  return (
                    <li key={m.i} className={`burbuja burbuja--${origen} ${propio ? 'burbuja--propia' : ''}`}>
                      <Avatar nombre={nombreDe(m.autor, lado)} />
                      <div className="burbuja__cuerpo">
                        <p className="burbuja__autor">
                          <strong>{nombreDe(m.autor, lado)}</strong>
                          <span className={`burbuja__rol burbuja__rol--${origen}`}>{origen === 'allianz' ? 'Allianz' : 'Agencia'}</span>
                          {propio && <span className="sr-only">(tú)</span>}
                          <time dateTime={m.fecha}>{fechaCorta(m.fecha)}</time>
                        </p>
                        {m.texto && <p className="burbuja__texto">{m.texto}</p>}
                        {m.adjuntos.map((a) => <Adjunto key={a.archivoId ?? a.nombre} a={a} accion={<BotonDescarga nombre={a.nombre} archivoId={a.archivoId} />} />)}
                      </div>
                    </li>
                  )
                })}
              </ol>
            </li>
          ))}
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
              <BotonDescarga nombre={a.nombre} texto={a.nombre} archivoId={a.archivoId} />
              <p className="texto-pequeno">{a.tipo} · {a.tamano} · Enviado por {nombreDe(m.autor)}</p>
            </li>
          ))}
        </ul>
      ) : <p className="texto-sec">Los archivos que se compartan en el chat aparecerán aquí.</p>}
    </section>
  )
}

function ListaNotas({ notas, nombreDe, cargoDe }) {
  return (
    <div className="notas">
      {porRonda(notas).map((g) => (
        <section key={g.items[0].i} className="notas__ronda" aria-label={tituloRonda({ ronda: g.ronda })}>
          <h3 className="notas__titulo">{tituloRonda({ ronda: g.ronda })}</h3>
          <ul>
            {g.items.map((n) => (
              <li key={n.i} className="nota">
                <Avatar nombre={nombreDe(n.autor)} />
                <div>
                  <p className="burbuja__autor"><strong>{nombreDe(n.autor)}</strong><span className="texto-pequeno">{cargoDe(n.autor)}</span><time dateTime={n.fecha}>{fechaCorta(n.fecha)}</time></p>
                  {n.resultado && <p className={`resultado-revision resultado-revision--${n.resultado}`}>{n.resultado === 'visto_bueno' ? 'Visto bueno' : 'Ajustes sugeridos'}{n.version ? ` · v${n.version}` : ''}</p>}
                  <p className="notas__texto">{n.texto}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}

// Notas privadas que envía el Jefe de área al responder la revisión. Solo lectura.
export function NotasJefe({ tarea, nombreDe, cargoDe }) {
  return (
    <section className="tarjeta panel-notas panel-notas--jefe" aria-labelledby="notas-jefe">
      <h2 id="notas-jefe" className="tarjeta__titulo">Notas privadas del Jefe de área</h2>
      <p className="etiqueta-privada">Las escribe el Jefe de área al revisar · Solo Allianz · No visible para la agencia</p>
      {tarea.notas.length
        ? <ListaNotas notas={tarea.notas} nombreDe={nombreDe} cargoDe={cargoDe} />
        : <p className="texto-sec">Sin notas. Cuando envíes la tarea al Jefe de área, sus notas llegarán aquí.</p>}
    </section>
  )
}

// Notas internas entre administradores de Allianz.
export function NotasInternas({ tarea, nombreDe, cargoDe, alAgregar }) {
  const [texto, setTexto] = useState('')
  const [guardando, setGuardando] = useState(false)
  const notas = tarea.notasInternas ?? []
  const guardar = async () => {
    setGuardando(true)
    await alAgregar(texto)
    setTexto(''); setGuardando(false)
  }
  return (
    <section className="tarjeta panel-notas panel-notas--internas" aria-labelledby="notas-internas">
      <h2 id="notas-internas" className="tarjeta__titulo">Notas internas de Allianz</h2>
      <p className="etiqueta-privada etiqueta-privada--internas">Entre administradores de Allianz · No las ven la agencia ni el Jefe de área</p>
      {notas.length
        ? <ListaNotas notas={notas} nombreDe={nombreDe} cargoDe={cargoDe} />
        : <p className="texto-sec">Sin notas internas.</p>}
      <div className="campo">
        <label className="campo__etiqueta" htmlFor="nueva-nota">Nueva nota interna</label>
        <textarea id="nueva-nota" className="campo__input campo__input--area" rows={2} placeholder="Escribe una nota para tu equipo de Allianz" value={texto} onChange={(e) => setTexto(e.target.value)} />
      </div>
      <Boton variante="secundario" tamano="sm" disabled={!texto.trim()} cargando={guardando} textoCargando="Guardando…" onClick={guardar}>Guardar nota interna</Boton>
    </section>
  )
}
