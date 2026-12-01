import { useCallback, useEffect, useState } from 'react'
import { pedir, sesionComite } from '@shared/lib/api.js'
import { URL_SITIO, URL_JURADO } from '@shared/lib/urls.js'
import Resumen from './secciones/Resumen.jsx'
import Proyectos from './secciones/Proyectos.jsx'
import Evaluadores from './secciones/Evaluadores.jsx'
import Asignacion from './secciones/Asignacion.jsx'
import Resultados from './secciones/Resultados.jsx'
import Rubrica from './secciones/Rubrica.jsx'
import Mapa from './secciones/Mapa.jsx'

const SECCIONES = [
  ['resumen', 'Resumen', Resumen], ['proyectos', 'Proyectos', Proyectos], ['evaluadores', 'Evaluadores', Evaluadores],
  ['asignacion', 'Asignación', Asignacion], ['mapa', 'Mapa', Mapa], ['resultados', 'Resultados', Resultados], ['rubrica', 'Rúbrica', Rubrica],
]

function Ingreso({ error: errorInicial }) {
  const [email, setEmail] = useState('')
  const [clave, setClave] = useState('')
  const [error, setError] = useState(errorInicial || '')
  const [enviando, setEnviando] = useState(false)
  const entrar = async e => {
    e.preventDefault(); setEnviando(true); setError('')
    const { data, error } = await pedir('/auth/login', { metodo: 'POST', cuerpo: { email: email.trim().toLowerCase(), clave } })
    setEnviando(false)
    if (!error) { sesionComite.guardar({ token: data.token, user: data.usuario }); return }
    setError(error.status === 401 ? 'Correo o contraseña incorrectos. Revisa que estén bien escritos.'
      : `No se pudo entrar. Revisa la conexión y vuelve a intentar (${error.message}).`)
  }
  return (
    <main className="cm-login">
      <form onSubmit={entrar}>
        <a href={URL_SITIO} className="sello-logo"><img src="/assets/logo-geoexpo-2026-sello.webp" width="162" height="160" alt="Geo-ExpoFísica 2026" /></a>
        <span className="etq">Comité organizador</span>
        <h1 className="grito">Panel</h1>
        <label className="campo">Correo<input type="email" autoComplete="username" required value={email} onChange={e => setEmail(e.target.value)} /></label>
        <label className="campo">Contraseña<input type="password" autoComplete="current-password" required value={clave} onChange={e => setClave(e.target.value)} /></label>
        <button className="btn-c" disabled={enviando}>{enviando ? 'Entrando…' : 'Entrar'}</button>
        {error && <p className="msg mal" role="alert">{error}</p>}
        <p style={{ fontSize: 14, color: 'var(--crema-t)' }}>¿Eres evaluador? Tu acceso está en <a href={URL_JURADO} style={{ color: 'var(--dorado)' }}>la app del jurado</a>.</p>
      </form>
    </main>
  )
}

export default function Comite() {
  const [sesion, setSesion] = useState(() => sesionComite.actual())
  const [seccion, setSeccion] = useState(() => location.hash.slice(1) || 'resumen')

  useEffect(() => sesionComite.escuchar(setSesion), [])
  // Al abrir el panel se comprueba que el token guardado siga vigente (si no, la API cierra la sesión)
  useEffect(() => { if (sesion) pedir('/auth/yo') }, [])
  // Cada sección queda en el historial: el botón Atrás del navegador vuelve a la anterior
  const ir = useCallback(id => { setSeccion(id); if (location.hash !== '#' + id) history.pushState(null, '', '#' + id); window.scrollTo(0, 0) }, [])
  useEffect(() => {
    const alCambiar = () => setSeccion(location.hash.slice(1) || 'resumen')
    window.addEventListener('popstate', alCambiar)
    return () => window.removeEventListener('popstate', alCambiar)
  }, [])
  // En la franja superior (tablet/celular) la sección activa se desliza a la vista
  useEffect(() => { document.querySelector('.cm-lado nav .on')?.scrollIntoView({ block: 'nearest', inline: 'nearest' }) }, [seccion, sesion])

  if (!sesion) return <Ingreso />

  const Actual = (SECCIONES.find(s => s[0] === seccion) ?? SECCIONES[0])[2]
  return (
    <div className="cm">
      <aside className="cm-lado">
        <div className="cm-marca">
          <a href={URL_SITIO} className="sello-logo"><img src="/assets/logo-geoexpo-2026-sello.webp" width="162" height="160" alt="Geo-ExpoFísica 2026 · ir al sitio" /></a>
          <span className="etq">Comité</span>
        </div>
        <nav aria-label="Secciones del panel">
          {SECCIONES.map(([id, t]) => <button key={id} className={'grito' + (seccion === id ? ' on' : '')} aria-current={seccion === id ? 'page' : undefined} onClick={() => ir(id)}>{t}</button>)}
        </nav>
        <div className="yo">
          <span className="yo-ini" aria-hidden="true">{sesion.user.email[0]}</span>
          <span className="yo-txt"><small>Sesión</small><span className="correo" title={sesion.user.email}>{sesion.user.email.split('@')[0]}<wbr /><span className="dom">@{sesion.user.email.split('@')[1]}</span></span></span>
          <button className="salir" onClick={() => sesionComite.cerrar()}>Salir</button>
        </div>
      </aside>
      <main className="cm-main"><Actual ir={ir} /></main>
    </div>
  )
}
