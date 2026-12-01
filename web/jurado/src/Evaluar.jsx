import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { URL_SITIO } from '@shared/lib/urls.js'
import { pedir } from '@shared/lib/api.js'
// La app siempre trabaja contra la API propia (el modo demostración sin servidor quedó desactivado)
const modoDemo = false
import { RUBRICA_B } from '@shared/lib/rubrica.js'
import MapaColiseo from '@shared/components/MapaColiseo.jsx'
import { enColiseo, conNumero, enPlano, mesaVisible, lugarVisible, salaDeMesa } from '@shared/lib/mapa.js'
import './evaluar.css'
import { usePuestos } from '@shared/lib/puestos.js'

// ── Almacenamiento local (puede fallar en modo privado: siempre con try/catch) ──
const leer = (k, d) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d } catch { return d } }
const guardar = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)) } catch { /* sin almacenamiento */ } }
const K_TOKEN = 'geoexpo-token', K_COLA = 'geoexpo-cola', K_DEMO = 'geoexpo-demo-evals', K_GUARDADO = 'geoexpo-recorrido'

// ── Rúbrica por defecto (la misma que deja 006_modalidad_b.sql) ──
const RUBRICA_DEMO = RUBRICA_B
const PROYECTOS_DEMO = [
  [2, 'Cañón de Gauss', 'Física Mecánica', 'A', 'Pasillo norte', 1], [9, 'Piezoeléctrico', 'Física Eléctrica', 'A', 'Pasillo norte', 1],
  [16, 'Generador de Faraday', 'Física Eléctrica', 'B', 'Pasillo central', 2], [24, 'Reharmony', 'Física Calor y Ondas', 'C', 'Auditorio', 3],
  [32, 'Tu Bus', 'Hidrogeología', 'D', 'Patio', 4],
].map(([mesa, titulo, asignatura, zona_id, zona, zona_orden]) => ({ proyecto_id: mesa, mesa, titulo, asignatura, zona_id, zona, zona_orden, integrantes: 'Ejemplo', modalidad: 'A', recibidas: 0 }))

const notaValida = v => Number.isInteger(v) && v >= 1 && v <= 5

// Espejo de _calcular_porcentaje (006): nota → (nota − 1) ÷ 4, promedio de todos los criterios
export function calcularPorcentaje(rubrica, respuestas) {
  let suma = 0, n = 0
  for (const c of rubrica.criterios) {
    const nota = respuestas[c.id]
    if (notaValida(nota)) suma += (nota - 1) / 4
    n++
  }
  return n ? Math.round(suma / n * 10000) / 100 : 0
}
const fmt = n => n == null ? '—' : n.toLocaleString('es-CO', { maximumFractionDigits: 1 }) + ' %'
const plural = (n, uno, varios) => n + ' ' + (n === 1 ? uno : varios)

// Fila superior común a todas las pantallas: sello a la izquierda, contexto y acción a la derecha
function Barra({ volver, children }) {
  return (
    <div className="ev-barra">
      {volver
        ? <button className="enlace volver-a" onClick={volver.ir}>← {volver.texto}</button>
        : <a href={URL_SITIO} className="sello-logo mini"><img src="/assets/logo-geoexpo-2026-sello.webp" width="162" height="160" alt="Ir al sitio de Geo-ExpoFísica 2026" /></a>}
      {children && <div className="ev-barra-der">{children}</div>}
    </div>
  )
}

// ═════════════════════ Ingreso ═════════════════════
function Ingreso({ alEntrar }) {
  const [evaluadores, setEvaluadores] = useState(null)
  const [elegido, setElegido] = useState(null)
  const [pin, setPin] = useState('')
  const [error, setError] = useState('')
  const [enviando, setEnviando] = useState(false)

  useEffect(() => {
    if (modoDemo) { setEvaluadores([{ id: 1, nombre: 'Evaluador de ejemplo' }]); return }
    pedir('/jurado/evaluadores').then(({ data, error }) => {
      if (error) setError('No se pudo cargar la lista de evaluadores. Revise su conexión y recargue la página.')
      setEvaluadores(data ?? [])
    })
  }, [])

  const entrar = async () => {
    if (pin.length < 4 || enviando) return
    setEnviando(true); setError('')
    if (modoDemo) { alEntrar('demo', elegido.nombre); return }
    const r = await pedir('/jurado/ingresar', { metodo: 'POST', cuerpo: { evaluador_id: elegido.id, pin } })
    // PIN incorrecto: la API responde 401 sin token (equivale al null de la función ingresar)
    const error = r.error?.status === 401 ? null : r.error
    const data = r.data?.token ?? null
    setEnviando(false)
    if (error?.message?.startsWith('bloqueado')) {
      const min = error.message.split(':')[1] || '10'
      setError(`Demasiados intentos con PIN incorrecto. Espere ${min} ${min === '1' ? 'minuto' : 'minutos'} o solicite al comité un PIN nuevo.`); setPin(''); return
    }
    if (error) { setError('No hay conexión. Intente de nuevo en un momento.'); return }
    if (!data) { setError('El PIN no coincide. Si no lo recuerda, solicítelo de nuevo al comité.'); setPin(''); return }
    alEntrar(data, elegido.nombre)
  }
  const tecla = d => setPin(p => (p + d).slice(0, 6))

  // Teclado físico (computador): dígitos, borrar y Enter
  useEffect(() => {
    if (!elegido) return
    const alTeclear = e => {
      if (/^\d$/.test(e.key)) tecla(e.key)
      else if (e.key === 'Backspace') setPin(p => p.slice(0, -1))
      else if (e.key === 'Enter') entrar()
    }
    window.addEventListener('keydown', alTeclear)
    return () => window.removeEventListener('keydown', alTeclear)
  })
  const puntos = Math.max(4, pin.length)

  return (
    <main className="ev ingreso">
      <Barra />
      <span className="etq">Jurado · XIII Geo-ExpoFísica</span>
      <h1 className="grito">{elegido ? 'Su PIN' : '¿Quién es usted?'}</h1>
      {modoDemo && <p className="aviso-demo">Modo demostración: datos de ejemplo, nada se guarda en el servidor. Use cualquier PIN de 4 dígitos.</p>}
      {!elegido ? (
        <div className="lista-nombres">
          {evaluadores === null && <p className="sutil">Cargando…</p>}
          {evaluadores?.length === 0 && !error && <p className="sutil">El comité todavía no ha registrado evaluadores.</p>}
          {evaluadores?.map(e => <button key={e.id} className="nombre" onClick={() => setElegido(e)}>{e.nombre}</button>)}
        </div>
      ) : (<>
        <p className="sutil">Hola, {elegido.nombre}. <button className="enlace" onClick={() => { setElegido(null); setPin('') }}>No soy yo</button></p>
        <div className="pin" aria-hidden="true">
          {Array.from({ length: puntos }, (_, i) => <i key={i} className={i < pin.length ? 'lleno' : ''} />)}
        </div>
        <p className="solo-lector" aria-live="polite">{plural(pin.length, 'dígito escrito', 'dígitos escritos')}</p>
        <div className="teclado">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map(d => <button key={d} onClick={() => tecla(d)}>{d}</button>)}
          <button onClick={() => setPin(p => p.slice(0, -1))} aria-label="Borrar">⌫</button>
          <button onClick={() => tecla('0')}>0</button>
          <button className="ok" disabled={pin.length < 4 || enviando} onClick={entrar}>{enviando ? '…' : 'Entrar'}</button>
        </div>
      </>)}
      {error && <p className="error" role="alert">{error}</p>}
    </main>
  )
}

// ═════════════════════ Recorrido ═════════════════════
function Recorrido({ nombre, proyectos, cola, sinRed, sincronizando, alAbrir, alSalir, sincronizar }) {
  const [filtro, setFiltro] = useState('pendientes')
  const [buscar, setBuscar] = useState('')
  const enCola = new Set(cola.map(c => c.proyecto))
  const hechos = proyectos.filter(p => p.mi_porcentaje != null || enCola.has(p.proyecto_id)).length
  const lista = proyectos.filter(p => {
    const hecho = p.mi_porcentaje != null || enCola.has(p.proyecto_id)
    if (buscar) return String(p.mesa).startsWith(buscar)
    return filtro === 'todos' || (filtro === 'pendientes' ? !hecho : hecho)
  })
  const zonas = [...new Map(lista.map(p => [p.zona_id ?? '—', p.zona ?? 'Sin zona'])).entries()]
  const siguiente = proyectos.find(p => p.mi_porcentaje == null && !enCola.has(p.proyecto_id))

  return (
    <main className="ev recorrido">
      <Barra><span className="sutil">{nombre}</span><button className="enlace" onClick={alSalir}>Salir</button></Barra>
      <header className="ev-top">
        <h1 className="grito">Mi recorrido</h1>
        <div className="progreso"><span className="dato">{hechos} de {proyectos.length}</span><i><b style={{ transform: `scaleX(${proyectos.length ? hechos / proyectos.length : 0})` }} /></i></div>
        {cola.length > 0 && (
          <button className="cola" onClick={() => sincronizar(true)} disabled={sinRed || sincronizando}>
            {plural(cola.length, 'evaluación guardada', 'evaluaciones guardadas')} en este celular · {sincronizando ? 'Enviando…' : sinRed ? 'se enviarán al volver la señal' : 'Enviar ahora'}
          </button>
        )}
      </header>
      {siguiente && !buscar && filtro === 'pendientes' && <TarjetaSiguiente p={siguiente} alIr={() => alAbrir(siguiente)} />}
      <div className="herr">
        <div className="tabs" role="tablist">
          {[['pendientes', 'Pendientes'], ['hechos', 'Calificados'], ['todos', 'Todos']].map(([k, t]) => (
            <button key={k} role="tab" aria-selected={filtro === k} className={filtro === k ? 'on' : ''} onClick={() => { setFiltro(k); setBuscar('') }}>{t}</button>
          ))}
        </div>
        <input inputMode="numeric" placeholder="N.º de mesa" value={buscar} onChange={e => setBuscar(e.target.value.replace(/\D/g, ''))} aria-label="Buscar por número de mesa" />
      </div>
      {proyectos.length === 0 && <p className="sutil vacio-ev">Aún no tiene mesas asignadas. El comité las publicará antes de la feria.</p>}
      {proyectos.length > 0 && !siguiente && filtro === 'pendientes' && !buscar && (
        <div className="terminado">
          <span className="grito">Recorrido completo</span>
          <p>Calificó sus {proyectos.length} mesas. Gracias. Puede revisar o corregir cualquiera hasta el cierre de la feria.</p>
          <button className="enlace" onClick={() => setFiltro('hechos')}>Ver mis calificadas</button>
        </div>
      )}
      {zonas.map(([zid, znom]) => (
        <section key={zid} className="zona">
          <h2><span>Zona {zid}</span> {znom}</h2>
          {lista.filter(p => (p.zona_id ?? '—') === zid).map(p => {
            const porEnviar = enCola.has(p.proyecto_id), hecho = p.mi_porcentaje != null
            return (
              <button key={p.proyecto_id} className="item" onClick={() => alAbrir(p)}>
                <span className={'mesa-g grito dato' + (conNumero(p.mesa) ? '' : ' sigla')}>{mesaVisible(p.mesa)}</span>
                {p.imagen_url && <img className="mini-ev" src={p.imagen_url} alt="" loading="lazy" />}
                <span className="txt"><b>{p.titulo}</b><small>{p.asignatura ?? ''}</small></span>
                {porEnviar ? <span className="chip aviso">Por enviar</span> : hecho ? <span className="chip ok">{fmt(p.mi_porcentaje)}</span> : <span className="chip pend">Pendiente</span>}
              </button>
            )
          })}
        </section>
      ))}
      {buscar && lista.length === 0 && <p className="sutil vacio-ev">La mesa {buscar} no está en su recorrido. Si el comité le pidió cubrirla, solicite que se la asigne.</p>}
    </main>
  )
}

// Mapa para llegar a la mesa: solo se marca la del proyecto y nada se puede tocar.
// Abierto mientras no ha calificado nada; después queda plegado para no estorbar.
function ComoLlegar({ mesa, abierto }) {
  const marco = useRef(null)
  useEffect(() => {
    // En el celular el plano es más ancho que la pantalla: se corre para dejar la mesa a la vista
    const m = marco.current, el = m?.querySelector('.mc-mesa.destino')
    if (!m || !el) return
    const a = m.getBoundingClientRect(), b = el.getBoundingClientRect()
    m.scrollLeft += b.left + b.width / 2 - (a.left + a.width / 2)
  }, [mesa])
  if (!enPlano(mesa)) {
    const sala = salaDeMesa(mesa)
    return sala ? <p className="llegar-sala">Este proyecto está en el <b>{sala.nombre}</b>, no en el coliseo.</p> : null
  }
  return (
    <details className="llegar" open={abierto}>
      <summary>Cómo llegar: {lugarVisible(mesa)}</summary>
      <div className="mapa-marco" ref={marco}><MapaColiseo destino={mesa} etiqueta={'Plano del coliseo con su mesa marcada: ' + lugarVisible(mesa)} /></div>
    </details>
  )
}

function TarjetaSiguiente({ p, alIr }) {
  return (
    <button className="siguiente" onClick={alIr}>
      <span className={'mesa-g grito dato' + (conNumero(p.mesa) ? '' : ' sigla')}>{mesaVisible(p.mesa)}</span>
      <span><small>Siguiente · {p.zona ?? 'sin zona'}</small><b>{p.titulo}</b></span>
      <span className="ir">Evaluar</span>
    </button>
  )
}

// ═════════════════════ Evaluación ═════════════════════
function Evaluacion({ proyecto, rubrica, previa, alEnviar, alVolver }) {
  const crits = rubrica.criterios
  const inicial = previa?.respuestas ?? proyecto.mis_respuestas ?? {}
  const [resp, setResp] = useState(() => Object.fromEntries(crits.map(c => [c.id, notaValida(inicial[c.id]) ? inicial[c.id] : null])))
  const [destacar, setDestacar] = useState(previa?.destacar ?? proyecto.mi_destacar ?? false)
  const [paso, setPaso] = useState(0)                 // 0 … n−1 = un criterio; n = revisar y enviar
  const [desdeRevision, setDesdeRevision] = useState(false)   // vino a corregir un criterio: vuelve directo a la revisión
  const [enviando, setEnviando] = useState(false)
  const revisar = paso === crits.length
  const c = crits[paso]
  const faltan = crits.filter(x => resp[x.id] == null)
  const elegir = nota => setResp(r => ({ ...r, [c.id]: nota }))
  // Flechas dentro del grupo de notas (patrón radiogroup): mueven la selección y el foco
  const flechas = e => {
    const d = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key]
    if (!d) return
    e.preventDefault()
    const nota = Math.min(5, Math.max(1, (resp[c.id] ?? (d > 0 ? 0 : 6)) + d))
    elegir(nota)
    e.currentTarget.querySelector(`[data-nota="${nota}"]`)?.focus()
  }

  return (
    <main className="ev evaluacion">
      <Barra volver={{ texto: 'Mi recorrido', ir: alVolver }} />
      <header className="ev-top">
        <div className="mesa-t"><span className={'grito dato' + (conNumero(proyecto.mesa) ? '' : ' sigla')}>{mesaVisible(proyecto.mesa)}</span><small>{lugarVisible(proyecto.mesa, proyecto.zona_id)}</small></div>
        <h1 className="grito">{proyecto.titulo}</h1>
        {proyecto.imagen_url && <img className="foto-ev" src={proyecto.imagen_url} alt={'Foto del grupo de la mesa ' + proyecto.mesa + ': confirme que está en el stand correcto'} />}
        <p className="sutil">{[proyecto.asignatura, proyecto.nrc && 'NRC ' + proyecto.nrc, proyecto.modalidad && 'Modalidad ' + proyecto.modalidad].filter(Boolean).join(' · ')}</p>
        {proyecto.integrantes && <p className="sutil peq">{proyecto.integrantes}</p>}
        <ComoLlegar mesa={proyecto.mesa} abierto={crits.every(x => resp[x.id] == null)} />
      </header>
      <div className="pasos">
        {crits.map((x, i) => <button key={x.id} aria-label={'Ir a ' + x.nombre + (resp[x.id] != null ? ' (calificado)' : '')} aria-current={i === paso ? 'step' : undefined} className={'paso' + (resp[x.id] != null ? ' hecho' : '') + (i === paso ? ' actual' : '')} onClick={() => setPaso(i)} />)}
      </div>
      <p className="sutil peq">{revisar ? 'Revisión' : `Criterio ${paso + 1} de ${crits.length}`}</p>

      {!revisar && (
        // key por criterio: cada criterio monta botones nuevos y la nota anterior no se ve «arrastrada»
        <section key={c.id} className="escala" role="radiogroup" aria-labelledby="crit-t" onKeyDown={flechas}>
          <h2 id="crit-t" className="crit-t">{c.nombre}</h2>
          {c.niveles.map((d, i) => {
            const nota = i + 1, on = resp[c.id] === nota
            const enfocable = on || (resp[c.id] == null && nota === 1)
            return (
              <button key={nota} data-nota={nota} role="radio" aria-checked={on} tabIndex={enfocable ? 0 : -1} className={'nivel' + (on ? ' on' : '')} onClick={() => elegir(nota)}>
                <span className="n grito dato">{nota}</span><span>{d}</span>
              </button>
            )
          })}
        </section>
      )}

      {revisar && (
        <section className="revision" aria-labelledby="rev-t">
          <h2 id="rev-t" className="crit-t">Revise antes de enviar</h2>
          {crits.map((x, i) => (
            <button key={x.id} className={'fila-rev' + (resp[x.id] == null ? ' falta' : '')} onClick={() => { setDesdeRevision(true); setPaso(i) }}>
              <span className="txt"><span>{x.nombre}</span><small>{resp[x.id] != null ? x.niveles[resp[x.id] - 1] : 'Sin calificar · toque para calificar'}</small></span>
              <b className="grito dato">{resp[x.id] ?? '—'}</b>
            </button>
          ))}
          <label className="destacar"><input type="checkbox" checked={destacar} onChange={e => setDestacar(e.target.checked)} /><span className="caja" aria-hidden="true">★</span><span>Destacar como posible ganador<small>Por favor, márquelo solo si considera que este proyecto merece estar entre los ganadores. En caso de empate, esta marca ayuda a decidir.</small></span></label>
          {faltan.length > 0 && <p className="falta-aviso">Para enviar, falta calificar: {faltan.map(x => x.nombre).join(', ')}.</p>}
        </section>
      )}

      <footer className="ev-pie">
        <button className="btn linea" disabled={paso === 0} onClick={() => setPaso(paso - 1)}>Anterior</button>
        {revisar
          ? <button className="btn" disabled={enviando || faltan.length > 0} onClick={async () => { setEnviando(true); await alEnviar(resp, destacar); setEnviando(false) }}>{enviando ? 'Enviando…' : 'Enviar evaluación'}</button>
          : resp[c.id] == null
            ? <button className="btn linea saltar" onClick={() => setPaso(desdeRevision ? crits.length : paso + 1)}>Saltar por ahora</button>
            : desdeRevision
              ? <button className="btn" onClick={() => setPaso(crits.length)}>Volver a la revisión</button>
              : <button className="btn" onClick={() => setPaso(paso + 1)}>{paso === crits.length - 1 ? 'Revisar y enviar' : 'Siguiente'}</button>}
      </footer>
    </main>
  )
}

function Listo({ resultado, siguiente, alSeguir, alVolver }) {
  return (
    <main className="ev listo">
      <Barra volver={{ texto: 'Mi recorrido', ir: alVolver }} />
      <div className="listo-cuerpo">
        <div className="check" aria-hidden="true">✓</div>
        <h1 className="grito">{resultado.offline ? 'Guardada sin señal' : 'Evaluación registrada'}</h1>
        <p>{enColiseo(resultado.mesa) ? 'Mesa ' + resultado.mesa : lugarVisible(resultado.mesa)} · resultado {fmt(resultado.pct)}</p>
        <p className="sutil">{resultado.offline ? 'Se enviará sola cuando vuelva la conexión. No cierre la sesión.' : 'Puede corregirla hasta el cierre de la feria.'}</p>
      </div>
      {siguiente ? <TarjetaSiguiente p={siguiente} alIr={alSeguir} /> : <p className="fin">Terminó su recorrido. Gracias.</p>}
    </main>
  )
}

// Diálogo de salida con evaluaciones sin enviar: foco en «Quedarme», Escape cierra
function ConfirmarSalida({ n, alQuedarse, alSalir }) {
  useEffect(() => {
    const esc = e => { if (e.key === 'Escape') alQuedarse() }
    window.addEventListener('keydown', esc)
    return () => window.removeEventListener('keydown', esc)
  }, [alQuedarse])
  return (
    <div className="confirmar" role="alertdialog" aria-modal="true" aria-labelledby="conf-t" aria-describedby="conf-d">
      <div>
        <h2 id="conf-t" className="grito">¿Salir sin enviar?</h2>
        <p id="conf-d">Tiene {plural(n, 'evaluación guardada', 'evaluaciones guardadas')} en este celular que aún no {n === 1 ? 'llega' : 'llegan'} al servidor. Si sale ahora, se {n === 1 ? 'perderá' : 'perderán'}.</p>
        <div className="acc"><button className="btn" autoFocus onClick={alQuedarse}>Quedarme</button><button className="enlace" onClick={alSalir}>Salir igual</button></div>
      </div>
    </div>
  )
}

// ═════════════════════ Contenedor ═════════════════════
export default function Evaluar() {
  usePuestos()
  const [sesion, setSesion] = useState(() => leer(K_TOKEN, null))     // {token, nombre}
  // Copia local del recorrido y la rúbrica: permite abrir y evaluar aunque se recargue sin señal
  const copia = (() => { const c = leer(K_GUARDADO, null), t = leer(K_TOKEN, null); return c && t && c.token === t.token ? c : null })()
  const [rubrica, setRubrica] = useState(copia?.rubrica ?? RUBRICA_DEMO)
  const [proyectos, setProyectos] = useState(copia?.proyectos ?? [])
  const [sinRed, setSinRed] = useState(() => typeof navigator !== 'undefined' && navigator.onLine === false)
  const [cola, setCola] = useState(() => leer(K_COLA, []))
  const [vista, setVista] = useState({ tipo: 'recorrido' })
  const [aviso, setAviso] = useState('')
  const [confirmarSalida, setConfirmarSalida] = useState(false)
  const [sincronizando, setSincronizando] = useState(false)

  const cargar = useCallback(async () => {
    if (!sesion) return
    if (modoDemo) {
      const ev = leer(K_DEMO, {})
      setProyectos(PROYECTOS_DEMO.map(p => ev[p.proyecto_id] ? { ...p, mi_porcentaje: ev[p.proyecto_id].pct, mis_respuestas: ev[p.proyecto_id].respuestas } : p))
      return
    }
    let r, data, error
    try {
      [{ data: r }, { data, error }] = await Promise.all([
        pedir('/rubrica').then(x => ({ data: x.data ? { config: x.data } : null })),
        pedir('/jurado/recorrido', { token: sesion.token }),
      ])
    } catch { setSinRed(true); return }          // sin red: se queda con la copia guardada
    if (error?.message?.includes('sesion_invalida')) { guardar(K_TOKEN, null); guardar(K_GUARDADO, null); setSesion(null); return }
    if (error || !data) { setSinRed(true); return }
    setSinRed(false)
    if (r?.config) setRubrica(r.config)
    setProyectos(data)
  }, [sesion])

  // Mantener la copia local al día (cada cambio de recorrido o rúbrica)
  useEffect(() => {
    if (sesion && !modoDemo && proyectos.length) guardar(K_GUARDADO, { token: sesion.token, proyectos, rubrica, t: Date.now() })
  }, [sesion, proyectos, rubrica])
  useEffect(() => {
    const on = () => { setSinRed(false); cargar() }, off = () => setSinRed(true)
    window.addEventListener('online', on); window.addEventListener('offline', off)
    return () => { window.removeEventListener('online', on); window.removeEventListener('offline', off) }
  }, [cargar])

  // manual = el profesor tocó «Enviar ahora»: solo entonces se avisa si no se pudo
  const sincronizar = useCallback(async (manual = false) => {
    const pendientes = leer(K_COLA, [])
    if (!pendientes.length || modoDemo || !sesion) return
    setSincronizando(true)
    const quedan = []
    for (const c of pendientes) {
      let error
      try { ({ error } = await pedir('/jurado/evaluaciones', { metodo: 'POST', token: sesion.token, cuerpo: { proyecto_id: c.proyecto, respuestas: c.respuestas, destacar: c.destacar } })) }
      catch (e) { error = e }
      if (error && !error.message?.includes('proyecto_no_asignado')) quedan.push(c)
    }
    guardar(K_COLA, quedan); setCola(quedan); setSincronizando(false)
    if (!quedan.length) { setAviso('Se enviaron las evaluaciones guardadas.'); cargar() }
    else if (manual === true || quedan.length < pendientes.length) {
      setAviso(quedan.length < pendientes.length
        ? `Se enviaron algunas; ${plural(quedan.length, 'queda', 'quedan')} pendiente${quedan.length === 1 ? '' : 's'}. Se reintentará sola.`
        : 'No se pudo enviar todavía. Se reintentará sola al volver la señal.')
      if (quedan.length < pendientes.length) cargar()
    }
  }, [sesion, cargar])

  useEffect(() => { cargar() }, [cargar])
  useEffect(() => {
    const auto = () => sincronizar()
    auto()
    window.addEventListener('online', auto)
    return () => window.removeEventListener('online', auto)
  }, [sincronizar])
  useEffect(() => { if (!aviso) return; const t = setTimeout(() => setAviso(''), 3500); return () => clearTimeout(t) }, [aviso])

  const ordenSiguiente = (desde) => {
    const enCola = new Set(leer(K_COLA, []).map(c => c.proyecto))
    const pend = proyectos.filter(p => p.proyecto_id !== desde?.proyecto_id && p.mi_porcentaje == null && !enCola.has(p.proyecto_id))
    return pend[0] ?? null
  }

  const enviar = async (proyecto, respuestas, destacar) => {
    const pct = calcularPorcentaje(rubrica, respuestas)
    if (modoDemo) {
      const ev = leer(K_DEMO, {}); ev[proyecto.proyecto_id] = { pct, respuestas }; guardar(K_DEMO, ev)
      setProyectos(ps => ps.map(p => p.proyecto_id === proyecto.proyecto_id ? { ...p, mi_porcentaje: pct, mis_respuestas: respuestas } : p))
      setVista({ tipo: 'listo', resultado: { mesa: proyecto.mesa, pct }, desde: proyecto }); return
    }
    const r = await pedir('/jurado/evaluaciones', { metodo: 'POST', token: sesion.token, cuerpo: { proyecto_id: proyecto.proyecto_id, respuestas, destacar } })
    const { error } = r, data = r.data?.porcentaje
    if (error && (error.message?.includes('sesion_invalida'))) { setAviso('Su sesión venció. Vuelva a ingresar con su PIN; la evaluación quedó guardada.') }
    if (error && error.message?.includes('proyecto_no_asignado')) { setAviso(error.message.includes('sin_mesa') ? 'Este proyecto está en pausa: todavía no tiene mesa. Siga con otro y vuelva más tarde.' : 'Este proyecto ya no está asignado a usted.'); return }
    if (error) {
      const nueva = [...leer(K_COLA, []).filter(c => c.proyecto !== proyecto.proyecto_id), { proyecto: proyecto.proyecto_id, respuestas, destacar, t: Date.now() }]
      guardar(K_COLA, nueva); setCola(nueva)
      setVista({ tipo: 'listo', resultado: { mesa: proyecto.mesa, pct, offline: true }, desde: proyecto }); return
    }
    setProyectos(ps => ps.map(p => p.proyecto_id === proyecto.proyecto_id ? { ...p, mi_porcentaje: data, mis_respuestas: respuestas, mi_destacar: destacar } : p))
    setVista({ tipo: 'listo', resultado: { mesa: proyecto.mesa, pct: data }, desde: proyecto })
  }

  if (!sesion) return <Ingreso alEntrar={(token, nombre) => { const s = { token, nombre }; guardar(K_TOKEN, s); setSesion(s) }} />

  const salir = async (forzar = false) => {
    if (cola.length && !forzar) { setConfirmarSalida(true); return }
    if (!modoDemo) await pedir('/jurado/salir', { metodo: 'POST', token: sesion.token })
    guardar(K_TOKEN, null); guardar(K_COLA, []); guardar(K_GUARDADO, null); setCola([]); setSesion(null); setProyectos([]); setConfirmarSalida(false)
  }

  return (<>
    {aviso && <div className="toast" role="status">{aviso}</div>}
    {sinRed && <div className="sin-red" role="status">Sin conexión · puede seguir evaluando; se enviará cuando vuelva la señal</div>}
    {confirmarSalida && <ConfirmarSalida n={cola.length} alQuedarse={() => setConfirmarSalida(false)} alSalir={() => salir(true)} />}
    {vista.tipo === 'recorrido' && <Recorrido nombre={sesion.nombre} proyectos={proyectos} cola={cola} sinRed={sinRed} sincronizando={sincronizando} sincronizar={sincronizar} alSalir={() => salir()} alAbrir={p => setVista({ tipo: 'evaluar', proyecto: p })} />}
    {vista.tipo === 'evaluar' && <Evaluacion key={vista.proyecto.proyecto_id} proyecto={vista.proyecto} rubrica={rubrica}
      previa={cola.find(c => c.proyecto === vista.proyecto.proyecto_id)}
      alVolver={() => setVista({ tipo: 'recorrido' })} alEnviar={(r, d) => enviar(vista.proyecto, r, d)} />}
    {vista.tipo === 'listo' && (() => { const s = ordenSiguiente(vista.desde); return <Listo resultado={vista.resultado} siguiente={s} alSeguir={() => setVista({ tipo: 'evaluar', proyecto: s })} alVolver={() => setVista({ tipo: 'recorrido' })} /> })()}
  </>)
}
