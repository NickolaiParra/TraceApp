import { useState } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { LogoMarca } from '../../components/Logo'
import Boton from '../../components/Boton'
import CampoTexto from '../../components/CampoTexto'
import Icono from '../../components/Icono'
import { useSesion } from '../../auth/SesionContext'
import { CLAVE_DEMO, DATOS_DEMO, cuentaDemo } from '../../services/api'
import { ROLES } from '../../data/catalogos'
import './login.css'

const DEMO = [
  { rol: 'administrador_allianz', texto: 'Allianz' },
  { rol: 'agencia', texto: 'Agencia' },
  { rol: 'revisor', texto: 'Jefe de área' },
  { rol: 'solicitante', texto: 'Solicitante' },
]

// V-01 · Inicio de sesión
export default function Login() {
  const { usuario, ingresar } = useSesion()
  const navegar = useNavigate()
  const ubicacion = useLocation()
  const [correo, setCorreo] = useState('')
  const [clave, setClave] = useState('')
  const [errores, setErrores] = useState({})
  const [errorCuenta, setErrorCuenta] = useState('')
  const [cargando, setCargando] = useState(false)
  const [ayudaClave, setAyudaClave] = useState(false)

  if (usuario) return <Navigate to={ROLES[usuario.rol].inicio} replace />

  async function enviar(c = correo, k = clave) {
    const faltan = {}
    if (!c.trim()) faltan.correo = 'Escribe tu correo corporativo.'
    if (!k) faltan.clave = 'Escribe tu contraseña.'
    setErrores(faltan)
    setErrorCuenta('')
    if (Object.keys(faltan).length) return
    setCargando(true)
    try {
      const u = await ingresar(c, k)
      const destino = ubicacion.state?.desde?.startsWith(ROLES[u.rol].inicio.split('/').slice(0, 2).join('/'))
        ? ubicacion.state.desde
        : ROLES[u.rol].inicio
      navegar(destino, { replace: true })
    } catch (e) {
      if (e.codigo === 'desactivada') setErrorCuenta(e.message)
      else setErrores({ clave: e.message })
      setCargando(false)
    }
  }

  function demo(cuenta, claveDemo = CLAVE_DEMO) {
    const c = cuentaDemo(cuenta)
    setCorreo(c)
    setClave(claveDemo)
    enviar(c, claveDemo)
  }

  return (
    <div className="login">
      <div className="login__centro">
        <form
          className="login__tarjeta"
          noValidate
          onSubmit={(e) => { e.preventDefault(); enviar() }}
        >
          <div className="login__marca">
            <LogoMarca tamano={40} />
            <p className="login__nombre">TraceApp</p>
            <p className="login__lema">Seguimiento de producción audiovisual</p>
          </div>

          <h1 className="login__titulo">Iniciar sesión</h1>

          {errorCuenta && (
            <div className="alerta alerta--error" role="alert">
              <Icono nombre="alerta" tamano={18} />
              <span>{errorCuenta}</span>
            </div>
          )}

          <CampoTexto
            etiqueta="Correo corporativo"
            tipo="email"
            placeholder="nombre@empresa.com"
            autoComplete="username"
            value={correo}
            onChange={(e) => setCorreo(e.target.value)}
            error={errores.correo}
            disabled={cargando}
          />
          <CampoTexto
            etiqueta="Contraseña"
            tipo="password"
            placeholder="••••••••••"
            autoComplete="current-password"
            value={clave}
            onChange={(e) => setClave(e.target.value)}
            error={errores.clave}
            disabled={cargando}
          />

          <Boton type="submit" bloque cargando={cargando} textoCargando="Ingresando…">Ingresar</Boton>

          <Boton variante="enlace" className="login__olvido" onClick={() => setAyudaClave((v) => !v)} aria-expanded={ayudaClave}>
            ¿Olvidaste tu contraseña?
          </Boton>
          {ayudaClave && (
            <p className="alerta alerta--info" role="status">
              Pide al Administrador de Allianz que restablezca tu contraseña.
            </p>
          )}

          <p className="login__legal">
            Tus datos personales se tratan conforme a la{' '}
            <a href="https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=49981" target="_blank" rel="noreferrer">
              Ley 1581 de 2012
            </a>
          </p>
        </form>

        {DATOS_DEMO && <section className="login__demo" aria-labelledby="titulo-demo">
          <h2 id="titulo-demo" className="login__demo-titulo">Acceso de demostración · Entrar como</h2>
          <div className="login__demo-roles">
            {DEMO.map((d) => (
              <Boton key={d.rol} variante="secundario" tamano="sm" disabled={cargando} onClick={() => demo(d.rol)}>
                {d.texto}
              </Boton>
            ))}
          </div>
          <div className="login__demo-estados">
            <Boton variante="enlace" disabled={cargando} onClick={() => demo('administrador_allianz', 'clave-incorrecta')}>
              Ver error de credenciales
            </Boton>
            <Boton variante="enlace" disabled={cargando} onClick={() => demo('desactivada')}>
              Ver cuenta desactivada
            </Boton>
          </div>
        </section>}
      </div>
    </div>
  )
}
