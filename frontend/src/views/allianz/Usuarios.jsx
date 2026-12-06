import { useCallback, useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import Encabezado, { Pie } from '../../layout/Encabezado'
import Boton from '../../components/Boton'
import Selector from '../../components/Selector'
import { ModalExito } from '../../components/Modal'
import { Avatar, EtiquetaRol } from '../../components/Etiquetas'
import { ModalArea, ModalDesactivar, ModalTipo, ModalUsuario } from '../../components/usuarios/ModalesAdmin'
import { useSesion } from '../../auth/SesionContext'
import useEsMovil from '../../hooks/useEsMovil'
import { ROLES } from '../../data/catalogos'
import {
  cambiarEstadoArea, cambiarEstadoTipo, cambiarEstadoUsuario, listarAreasAdmin, listarCuentas, listarTiposAdmin,
} from '../../services/api'
import { ahora, fechaCorta, fechaHora } from '../../utils'
import './tablero.css'
import './detalle.css'
import '../jefe/jefe.css'
import './usuarios.css'

const PESTANAS = [['usuarios', 'Usuarios'], ['areas', 'Áreas'], ['tipos', 'Tipos de entregable']]
const FILTROS = { texto: '', rol: '', area: '', estado: '' }
const ESTADOS = [{ valor: 'activo', texto: 'Activo' }, { valor: 'desactivado', texto: 'Desactivado' }]

function EtiquetaActivo({ activo }) {
  return <span className={`etiqueta ${activo ? 'activo--si' : 'activo--no'}`}>{activo ? 'Activo' : 'Desactivado'}</span>
}

const acceso = (iso) => (iso ? fechaCorta(iso) : 'Nunca ha ingresado')

// V-10 · Usuarios (Administrador Allianz): cuentas, áreas y tipos de entregable. Nada se borra: se desactiva.
export default function Usuarios() {
  const { usuario } = useSesion()
  const esMovil = useEsMovil()
  const [params, setParams] = useSearchParams()
  const pestana = PESTANAS.some(([k]) => k === params.get('pestana')) ? params.get('pestana') : 'usuarios'
  const [cuentas, setCuentas] = useState(null)
  const [areas, setAreas] = useState(null)
  const [tipos, setTipos] = useState(null)
  const [filtros, setFiltros] = useState(FILTROS)
  const [verFiltros, setVerFiltros] = useState(false)
  const [modal, setModal] = useState(null)
  const [exito, setExito] = useState(null)

  const cargar = useCallback(() => {
    listarCuentas().then(setCuentas)
    listarAreasAdmin().then(setAreas)
    listarTiposAdmin().then(setTipos)
  }, [])
  useEffect(() => { cargar() }, [cargar])

  const cerrar = useCallback(() => setModal(null), [])
  const terminar = (mensaje) => () => { setModal(null); cargar(); if (mensaje) setExito(mensaje) }
  const elegirPestana = (k) => setParams(k === 'usuarios' ? {} : { pestana: k }, { replace: true })

  const visibles = useMemo(() => {
    const texto = filtros.texto.trim().toLowerCase()
    return (cuentas ?? []).filter((u) => {
      if (texto && !`${u.nombre} ${u.correo}`.toLowerCase().includes(texto)) return false
      if (filtros.rol && u.rol !== filtros.rol) return false
      if (filtros.area && u.area !== filtros.area) return false
      if (filtros.estado && (filtros.estado === 'activo') !== u.activo) return false
      return true
    }).sort((a, b) => Number(b.activo) - Number(a.activo) || a.nombre.localeCompare(b.nombre))
  }, [cuentas, filtros])
  const cambiar = (clave) => (e) => setFiltros((f) => ({ ...f, [clave]: e.target.value }))
  const hayFiltros = Object.values(filtros).some(Boolean)
  const nombreArea = (prefijo) => areas?.find((a) => a.prefijo === prefijo)?.nombre

  // Reactivar no pide confirmación; desactivar abre M-18.
  const reactivar = async (fn, mensaje) => { await fn(); cargar(); setExito(mensaje) }
  const desactivarUsuario = (u) => setModal({
    tipo: 'desactivar', titulo: 'Desactivar usuario', nombre: `${u.nombre} · ${u.correo}`, textoBoton: 'Desactivar usuario',
    consecuencias: [
      'Pierde el acceso de inmediato: al intentar ingresar verá el aviso de cuenta desactivada.',
      'Sus tareas, mensajes, revisiones e historial se conservan.',
      ...(u.rol === 'agencia' && !u.coordinacion ? ['Deja de aparecer como responsable al crear tareas.'] : []),
      ...(u.rol === 'revisor' ? ['Deja de aparecer al enviar entregas al Jefe de área.'] : []),
    ],
    accion: () => cambiarEstadoUsuario(u.id, false, usuario.id),
    exito: ['Usuario desactivado', `${u.nombre} ya no puede ingresar a TraceApp.`],
  })
  const desactivarArea = (a) => setModal({
    tipo: 'desactivar', titulo: 'Desactivar área', nombre: `${a.prefijo} · ${a.nombre}`, textoBoton: 'Desactivar área',
    consecuencias: [
      'Deja de aparecer al crear tareas y al crear usuarios.',
      `Sus ${a.tareas} ${a.tareas === 1 ? 'tarea se conserva' : 'tareas se conservan'} con su ID y su historial; el prefijo ${a.prefijo} queda reservado.`,
      ...(a.usuarios ? [`${a.usuarios} ${a.usuarios === 1 ? 'cuenta activa sigue' : 'cuentas activas siguen'} asignadas al área y conservan el acceso.`] : []),
    ],
    accion: () => cambiarEstadoArea(a.id, false),
    exito: ['Área desactivada', `${a.nombre} ya no aparece al crear tareas.`],
  })
  const desactivarTipo = (t) => setModal({
    tipo: 'desactivar', titulo: 'Desactivar tipo de entregable', nombre: t.nombre, textoBoton: 'Desactivar tipo',
    consecuencias: [
      'Deja de aparecer en el selector de Nueva tarea.',
      `${t.tareas ? `Sus ${t.tareas} ${t.tareas === 1 ? 'tarea conserva' : 'tareas conservan'}` : 'Las tareas existentes conservan'} el plazo de SLA de este tipo.`,
    ],
    accion: () => cambiarEstadoTipo(t.id, false),
    exito: ['Tipo desactivado', `«${t.nombre}» ya no aparece al crear tareas.`],
  })

  const boton = {
    usuarios: <Boton onClick={() => setModal({ tipo: 'usuario' })}><span aria-hidden="true">+</span> Nuevo usuario</Boton>,
    areas: <Boton onClick={() => setModal({ tipo: 'area' })}><span aria-hidden="true">+</span> Nueva área</Boton>,
    tipos: <Boton onClick={() => setModal({ tipo: 'tipo' })}><span aria-hidden="true">+</span> Nuevo tipo</Boton>,
  }[pestana]
  const conteo = { usuarios: cuentas?.length, areas: areas?.length, tipos: tipos?.length }

  const accionesUsuario = (u) => (
    <div className="acciones-fila">
      <button type="button" className="btn btn--enlace" onClick={() => setModal({ tipo: 'usuario', usuario: u })} aria-label={`Editar a ${u.nombre}`}>Editar</button>
      {u.activo
        ? u.id !== usuario.id && <button type="button" className="btn btn--enlace texto-peligro" onClick={() => desactivarUsuario(u)} aria-label={`Desactivar a ${u.nombre}`}>Desactivar</button>
        : <button type="button" className="btn btn--enlace texto-exito" onClick={() => reactivar(() => cambiarEstadoUsuario(u.id, true, usuario.id), ['Usuario reactivado', `${u.nombre} puede ingresar de nuevo con su correo y contraseña.`])} aria-label={`Reactivar a ${u.nombre}`}>Reactivar</button>}
    </div>
  )
  const accionesCatalogo = (item, editar, desactivar, reactivarFn, nombre) => (
    <div className="acciones-fila">
      <button type="button" className="btn btn--enlace" onClick={editar} aria-label={`Editar ${nombre}`}>Editar</button>
      {item.activo
        ? <button type="button" className="btn btn--enlace texto-peligro" onClick={desactivar} aria-label={`Desactivar ${nombre}`}>Desactivar</button>
        : <button type="button" className="btn btn--enlace texto-exito" onClick={reactivarFn} aria-label={`Reactivar ${nombre}`}>Reactivar</button>}
    </div>
  )
  const accionesArea = (a) => accionesCatalogo(a, () => setModal({ tipo: 'area', area: a }), () => desactivarArea(a),
    () => reactivar(() => cambiarEstadoArea(a.id, true), ['Área reactivada', `${a.nombre} vuelve a aparecer al crear tareas.`]), a.nombre)
  const accionesTipo = (t) => accionesCatalogo(t, () => setModal({ tipo: 'tipo', tipoEntregable: t }), () => desactivarTipo(t),
    () => reactivar(() => cambiarEstadoTipo(t.id, true), ['Tipo reactivado', `«${t.nombre}» vuelve a aparecer al crear tareas.`]), t.nombre)

  const filtrosUsuarios = (
    <div className="filtros filtros--usuarios" role="search" aria-label="Filtrar usuarios">
      <div className="campo filtros__buscar">
        <label className="campo__etiqueta" htmlFor="buscar-usuario">Buscar</label>
        <input id="buscar-usuario" className="campo__input" type="search" placeholder="Nombre o correo" value={filtros.texto} onChange={cambiar('texto')} />
      </div>
      <Selector etiqueta="Rol" placeholder="Todos" value={filtros.rol} onChange={cambiar('rol')} opciones={Object.entries(ROLES).map(([valor, r]) => ({ valor, texto: r.nombre }))} />
      <Selector etiqueta="Área" placeholder="Todas" value={filtros.area} onChange={cambiar('area')} opciones={(areas ?? []).map((a) => ({ valor: a.prefijo, texto: `${a.prefijo} · ${a.nombre}` }))} />
      <Selector etiqueta="Estado" placeholder="Todos" value={filtros.estado} onChange={cambiar('estado')} opciones={ESTADOS} />
      <p className="filtros__total" aria-live="polite">
        {visibles.length} {visibles.length === 1 ? 'usuario' : 'usuarios'}
        {hayFiltros && <button type="button" className="btn btn--enlace filtros__limpiar" onClick={() => setFiltros(FILTROS)}>Limpiar</button>}
      </p>
    </div>
  )

  const tablaUsuarios = esMovil ? (
    <ul className="tarjetas-admin">
      {visibles.map((u) => (
        <li key={u.id} className={`tarjeta tarjeta-admin ${u.activo ? '' : 'tarjeta-admin--inactiva'}`}>
          <div className="persona">
            <Avatar nombre={u.nombre} />
            <div className="persona__textos"><strong>{u.nombre}</strong><span className="tabla__sub">{u.correo}</span></div>
          </div>
          <p className="tarjeta-admin__etiquetas"><EtiquetaRol rol={u.rol} />{u.area && <span className="etiqueta etiqueta--area">{u.area}</span>}<EtiquetaActivo activo={u.activo} /></p>
          <p className="texto-pequeno">Último acceso: {acceso(u.ultimoAcceso)}</p>
          {accionesUsuario(u)}
        </li>
      ))}
    </ul>
  ) : (
    <div className="tabla-contenedor">
      <table className="tabla tabla--admin">
        <thead><tr><th>Usuario</th><th>Rol</th><th>Área</th><th>Estado</th><th>Último acceso</th><th><span className="sr-only">Acciones</span></th></tr></thead>
        <tbody>
          {visibles.map((u) => (
            <tr key={u.id} className={u.activo ? '' : 'fila--inactiva'}>
              <td>
                <div className="persona">
                  <Avatar nombre={u.nombre} />
                  <div className="persona__textos"><strong>{u.nombre}{u.id === usuario.id && <span className="texto-pequeno"> (tú)</span>}</strong><span className="tabla__sub">{u.correo}</span></div>
                </div>
              </td>
              <td><EtiquetaRol rol={u.rol} />{u.coordinacion && <span className="tabla__sub">Coordinación</span>}</td>
              <td>{u.area ? <><strong>{u.area}</strong><span className="tabla__sub">{nombreArea(u.area)}</span></> : <span className="texto-pequeno">—</span>}</td>
              <td><EtiquetaActivo activo={u.activo} /></td>
              <td className="texto-pequeno">{acceso(u.ultimoAcceso)}</td>
              <td>{accionesUsuario(u)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )

  const tablaAreas = () => (esMovil ? (
    <ul className="tarjetas-admin">
      {areas.map((a) => (
        <li key={a.id} className={`tarjeta tarjeta-admin ${a.activo ? '' : 'tarjeta-admin--inactiva'}`}>
          <p className="tarjeta-admin__titulo"><span className="prefijo">{a.prefijo}</span><strong>{a.nombre}</strong></p>
          <p className="tarjeta-admin__etiquetas"><EtiquetaActivo activo={a.activo} /></p>
          <p className="texto-pequeno">{a.usuarios} {a.usuarios === 1 ? 'usuario activo' : 'usuarios activos'} · {a.tareas} {a.tareas === 1 ? 'tarea' : 'tareas'}</p>
          {accionesArea(a)}
        </li>
      ))}
    </ul>
  ) : (
    <div className="tabla-contenedor">
      <table className="tabla tabla--admin">
        <thead><tr><th>Prefijo</th><th>Área</th><th>Usuarios activos</th><th>Tareas</th><th>Estado</th><th><span className="sr-only">Acciones</span></th></tr></thead>
        <tbody>
          {areas.map((a) => (
            <tr key={a.id} className={a.activo ? '' : 'fila--inactiva'}>
              <td><span className="prefijo">{a.prefijo}</span></td>
              <td><strong>{a.nombre}</strong><span className="tabla__sub">ID de tareas: {a.prefijo}-###</span></td>
              <td>{a.usuarios}</td>
              <td>{a.tareas}{a.tareas > 0 && <span className="tabla__sub">Prefijo fijo</span>}</td>
              <td><EtiquetaActivo activo={a.activo} /></td>
              <td>{accionesArea(a)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  ))

  const horas = (h) => `${h} h`
  const tablaTipos = () => (esMovil ? (
    <ul className="tarjetas-admin">
      {tipos.map((t) => (
        <li key={t.id} className={`tarjeta tarjeta-admin ${t.activo ? '' : 'tarjeta-admin--inactiva'}`}>
          <p className="tarjeta-admin__titulo"><strong>{t.nombre}</strong></p>
          <p className="tarjeta-admin__etiquetas"><EtiquetaActivo activo={t.activo} /></p>
          <p className="texto-pequeno">Entrega {horas(t.horasEntrega)} · Ajuste {horas(t.horasAjuste)} por ronda · Máx. {t.maxRondas} rondas · {t.tareas} {t.tareas === 1 ? 'tarea' : 'tareas'}</p>
          {accionesTipo(t)}
        </li>
      ))}
    </ul>
  ) : (
    <div className="tabla-contenedor">
      <table className="tabla tabla--admin">
        <thead><tr><th>Tipo de entregable</th><th>Plazo de entrega</th><th>Plazo por ronda de ajuste</th><th>Máx. rondas</th><th>Tareas</th><th>Estado</th><th><span className="sr-only">Acciones</span></th></tr></thead>
        <tbody>
          {tipos.map((t) => (
            <tr key={t.id} className={t.activo ? '' : 'fila--inactiva'}>
              <td><strong>{t.nombre}</strong></td>
              <td>{horas(t.horasEntrega)}<span className="tabla__sub">{t.horasEntrega / 24} días</span></td>
              <td>{horas(t.horasAjuste)}<span className="tabla__sub">{t.horasAjuste / 24} días</span></td>
              <td>{t.maxRondas}</td>
              <td>{t.tareas}</td>
              <td><EtiquetaActivo activo={t.activo} /></td>
              <td>{accionesTipo(t)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  ))

  const listo = { usuarios: cuentas && areas, areas, tipos }[pestana]
  const notas = {
    usuarios: 'El área se asigna al crear la cuenta (obligatoria para Jefe de área y Solicitante). Al desactivar un usuario pierde el acceso de inmediato; su historial se conserva.',
    areas: 'El prefijo forma el ID de las tareas del área y no se puede cambiar cuando el área ya tiene tareas. Un área desactivada deja de aparecer al crear tareas.',
    tipos: 'Los plazos de cada tipo se usan para calcular el SLA. Un tipo desactivado deja de aparecer en Nueva tarea; las tareas existentes conservan su plazo.',
  }[pestana]

  return (
    <>
      <Encabezado titulo="Usuarios" subtitulo="Administrador Allianz · Crear cuentas, asignar rol y área, y desactivar accesos" acciones={boton} />

      <div className="pestanas" role="tablist" aria-label="Administración">
        {PESTANAS.map(([clave, texto]) => (
          <button key={clave} type="button" role="tab" aria-selected={pestana === clave}
            className={`pestanas__enlace ${pestana === clave ? 'active' : ''}`} onClick={() => elegirPestana(clave)}>
            {texto}{conteo[clave] != null && <span className="pestanas__conteo">{conteo[clave]}</span>}
          </button>
        ))}
      </div>

      {pestana === 'usuarios' && (esMovil ? (
        <>
          <button type="button" className="btn btn--secundario btn--bloque" aria-expanded={verFiltros} onClick={() => setVerFiltros((v) => !v)}>
            Filtros{hayFiltros ? ' (activos)' : ''} {verFiltros ? '−' : '+'}
          </button>
          {verFiltros && filtrosUsuarios}
        </>
      ) : filtrosUsuarios)}

      {!listo ? (
        <p className="cargando" role="status">Cargando…</p>
      ) : pestana === 'usuarios' ? (
        visibles.length ? tablaUsuarios : <div className="vacio vacio--compacto">Ningún usuario coincide con los filtros.</div>
      ) : pestana === 'areas' ? (
        areas.length ? tablaAreas() : (
          <div className="vacio">
            <strong>Aún no hay áreas</strong>
            <p>Crea la primera área con su prefijo para poder registrar tareas y asignar Jefes de área y Solicitantes.</p>
          </div>
        )
      ) : (
        tipos.length ? tablaTipos() : (
          <div className="vacio">
            <strong>Aún no hay tipos de entregable</strong>
            <p>Crea un tipo con sus plazos para poder registrar tareas.</p>
          </div>
        )
      )}

      <p className="nota-admin">{notas}</p>

      {modal?.tipo === 'usuario' && (
        <ModalUsuario usuario={modal.usuario} areas={areas ?? []} adminId={usuario.id} alCerrar={cerrar}
          alGuardar={terminar(modal.usuario ? ['Cambios guardados', 'Los datos del usuario se actualizaron.'] : ['Usuario creado', 'La cuenta quedó activa con la contraseña temporal TraceApp2026.'])} />
      )}
      {modal?.tipo === 'area' && (
        <ModalArea area={modal.area} alCerrar={cerrar}
          alGuardar={terminar(modal.area ? ['Cambios guardados', 'El área se actualizó.'] : ['Área creada', 'Ya puedes usarla al crear tareas y usuarios.'])} />
      )}
      {modal?.tipo === 'tipo' && (
        <ModalTipo tipo={modal.tipoEntregable} alCerrar={cerrar}
          alGuardar={terminar(modal.tipoEntregable ? ['Cambios guardados', 'Los plazos del tipo se actualizaron.'] : ['Tipo creado', 'Ya aparece en el selector de Nueva tarea.'])} />
      )}
      {modal?.tipo === 'desactivar' && (
        <ModalDesactivar titulo={modal.titulo} nombre={modal.nombre} consecuencias={modal.consecuencias} textoBoton={modal.textoBoton}
          accion={modal.accion} alCerrar={cerrar} alHecho={terminar(modal.exito)} />
      )}
      {exito && (
        <ModalExito titulo={exito[0]} alCerrar={() => setExito(null)}>
          <p>{exito[1]}</p>
        </ModalExito>
      )}

      <Pie izquierda="Allianz · Administración de accesos" derecha={`Actualizado: ${fechaHora(ahora())}`} />
    </>
  )
}
