import { useCallback, useEffect, useState } from 'react'
import { supabase } from '@shared/lib/supabase.js'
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
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim().toLowerCase(), password: clave })
    setEnviando(false)
    if (!error) return
    const motivo = {
      email_not_confirmed: 'Tu cuenta aún no está confirmada. Pídele al administrador del panel que la confirme.',
      invalid_credentials: 'Correo o contraseña incorrectos. Revisa que estén bien escritos.',
      email_provider_disabled: 'El ingreso con correo está desactivado. Avísale al administrador del panel.',
      over_request_rate_limit: 'Demasiados intentos seguidos. Espera un minuto y vuelve a probar.',
    }[error.code]
    // El código técnico queda al final, entre paréntesis, para que el administrador sepa qué revisar
    setError(motivo ? `${motivo} (${error.code})` : `No se pudo entrar. Revisa la conexión y vuelve a intentar (${error.code || error.status || 'error'}).`)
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
  const [sesion, setSesion] = useState(undefined)   // undefined = cargando
  const [autorizado, setAutorizado] = useState(null)
  const [seccion, setSeccion] = useState(() => location.hash.slice(1) || 'resumen')

  useEffect(() => {
    if (!supabase) { setSesion(null); return }
    supabase.auth.getSession().then(({ data }) => setSesion(data.session))
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSesion(s))
    return () => data.subscription.unsubscribe()
  }, [])
  useEffect(() => {
    if (!sesion) { setAutorizado(null); return }
    supabase.rpc('es_comite').then(({ data }) => setAutorizado(!!data))
  }, [sesion])
  // Cada sección queda en el historial: el botón Atrás del navegador vuelve a la anterior
  const ir = useCallback(id => { setSeccion(id); if (location.hash !== '#' + id) history.pushState(null, '', '#' + id); window.scrollTo(0, 0) }, [])
  useEffect(() => {
    const alCambiar = () => setSeccion(location.hash.slice(1) || 'resumen')
    window.addEventListener('popstate', alCambiar)
    return () => window.removeEventListener('popstate', alCambiar)
  }, [])
  // En la franja superior (tablet/celular) la sección activa se desliza a la vista
  useEffect(() => { document.querySelector('.cm-lado nav .on')?.scrollIntoView({ block: 'nearest', inline: 'nearest' }) }, [seccion, autorizado])

  if (!supabase) return <main className="cm-login"><p className="msg mal">Falta configurar Supabase en el archivo .env.</p></main>
  if (sesion === undefined) return <main className="cm-login"><p>Cargando…</p></main>
  if (!sesion) return <Ingreso />
  if (autorizado === false) {
    return (
      <main className="cm-login"><div style={{ maxWidth: 460 }}>
        <h1 className="grito" style={{ fontSize: 52 }}>Sin acceso</h1>
        <p style={{ margin: '12px 0 20px' }}>El correo {sesion.user.email} no está en la lista del comité. Pídele al administrador del panel que lo agregue y vuelve a entrar.</p>
        <button className="btn-c" onClick={() => supabase.auth.signOut()}>Salir</button>
      </div></main>
    )
  }
  if (autorizado === null) return <main className="cm-login"><p>Verificando acceso…</p></main>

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
          <button className="salir" onClick={() => supabase.auth.signOut()}>Salir</button>
        </div>
      </aside>
      <main className="cm-main"><Actual ir={ir} /></main>
    </div>
  )
}
