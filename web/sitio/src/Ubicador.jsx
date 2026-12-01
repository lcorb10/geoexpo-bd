import { useEffect, useMemo, useRef, useState } from 'react'
import { hayServidor, leerProyectos } from './datos.js'
import MapaColiseo from '@shared/components/MapaColiseo.jsx'
import { SALAS, salaDeMesa, conNumero, esMesaDeSala, enPlano, lugarCorto, mesaVisible } from '@shared/lib/mapa.js'
import './ubicador.css'
import { usePuestos } from '@shared/lib/puestos.js'

// /mapa · página aparte para ubicarse el día de la feria (celular, iPad de los asesores o PC).
// El buscador va fijo arriba y el plano ocupa todo el ancho; los resultados y la ficha se ponen encima
// del plano. Guarda la última lista en el equipo para seguir funcionando si la señal del coliseo se cae,
// y la vuelve a leer cada 2 minutos por si el comité mueve proyectos.
const GUARDADO = 'geoexpo-mapa'
const CADA = 120_000

const norm = s => (s ?? '').toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '')
const lugar = m => lugarCorto(m) ?? 'Por ubicar'

function leerGuardado() {
  try { return JSON.parse(localStorage.getItem(GUARDADO)) } catch { return null }
}

export default function Ubicador() {
  usePuestos()
  const [lista, setLista] = useState(() => leerGuardado()?.lista ?? null)
  const [sinSenal, setSinSenal] = useState(false)
  const [buscar, setBuscar] = useState('')
  const [abierto, setAbierto] = useState(false)
  const [sel, setSel] = useState(null)
  const marco = useRef(null)
  const salas = useRef(null)
  const cab = useRef(null)

  useEffect(() => {
    document.title = 'Mapa · Geo-ExpoFísica 2026'
    if (!hayServidor) { setLista(l => l ?? []); return }
    const leer = () => leerProyectos().then(d => {
      setLista(d ?? []); setSinSenal(false)
      try { localStorage.setItem(GUARDADO, JSON.stringify({ lista: d })) } catch { /* sin espacio o modo privado */ }
    }, () => { setSinSenal(true); setLista(l => l ?? []) })
    leer()
    const t = setInterval(leer, CADA)
    return () => clearInterval(t)
  }, [])

  // El sitio bloquea el desplazamiento lateral del body; aquí se libera para que la cabecera quede fija
  useEffect(() => {
    document.body.classList.add('en-ub')
    return () => document.body.classList.remove('en-ub')
  }, [])

  // Los resultados se cierran al tocar fuera del buscador
  useEffect(() => {
    if (!abierto) return
    const fuera = e => { if (!cab.current?.contains(e.target)) setAbierto(false) }
    document.addEventListener('pointerdown', fuera)
    return () => document.removeEventListener('pointerdown', fuera)
  }, [abierto])

  const porMesa = useMemo(() => Object.fromEntries((lista ?? []).map(p => [p.mesa, p])), [lista])
  const q = norm(buscar.trim())
  const encontrados = useMemo(() => !q ? [] : (lista ?? []).filter(p =>
    (conNumero(p.mesa) && String(p.mesa) === q) || norm(mesaVisible(p.mesa)) === q || [p.titulo, p.integrantes, p.institucion, p.asignaturas?.nombre].some(c => norm(c).includes(q))
  ), [lista, q])
  const resaltar = q ? new Set(encontrados.map(p => p.mesa)) : null
  const elegido = sel != null ? porMesa[sel] : null

  // Al elegir, la mesa queda en el centro de la pantalla (y el plano se corre de lado en el celular);
  // si el proyecto está en un laboratorio, se va a la lista de salas
  useEffect(() => {
    if (sel == null) return
    const el = enPlano(sel) ? marco.current?.querySelector('.mc-mesa.sel') : salas.current?.querySelector('li.resaltada')
    el?.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'center' })
  }, [sel])

  const elegir = m => { setSel(m); setAbierto(false) }

  return (
    <div className="ub">
      <header className="ub-cab" ref={cab}>
        <a className="ub-logo" href="/" aria-label="Ir al sitio de Geo-ExpoFísica 2026"><img src="/assets/logo-geoexpo-2026-sello.webp" width="54" height="53" alt="" /></a>
        <div className="ub-tit">
          <h1 className="grito">Mapa de la feria</h1>
          <p>Viernes 30 de octubre · Coliseo Los Fundadores</p>
        </div>
        <div className="ub-buscar">
          <input type="search" enterKeyHint="search" autoComplete="off" aria-label="Buscar proyecto" placeholder="Busca: nombre, título, colegio o mesa"
            value={buscar} onChange={e => { setBuscar(e.target.value); setAbierto(true) }} onFocus={() => q && setAbierto(true)}
            onKeyDown={e => { if (e.key === 'Escape') setAbierto(false); if (e.key === 'Enter' && encontrados.length === 1) elegir(encontrados[0].mesa) }} />
          {abierto && q && (
            <div className="ub-res" aria-live="polite">
              <p className="ub-nota">{encontrados.length ? `${encontrados.length} ${encontrados.length === 1 ? 'proyecto' : 'proyectos'} · en rojo en el plano` : `No encontramos «${buscar.trim()}». Prueba con otra palabra o con el número de mesa.`}</p>
              {encontrados.length > 0 && <ul>
                {encontrados.map(p => (
                  <li key={p.id}>
                    <button className={sel === p.mesa ? 'on' : ''} aria-pressed={sel === p.mesa} onClick={() => elegir(p.mesa)}>
                      <span className={'mesa grito dato' + (conNumero(p.mesa) ? '' : ' sigla')}>{mesaVisible(p.mesa)}</span>
                      <span className="ub-txt">
                        <b>{p.titulo}</b>
                        <small>{lugar(p.mesa)}{p.institucion ? ' · ' + p.institucion : ''}</small>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>}
            </div>
          )}
        </div>
      </header>

      {sinSenal && <p className="ub-aviso">Sin conexión: se muestra la última lista guardada en este equipo.</p>}

      <main className="ub-cuerpo">
        <div className="mapa-marco ub-marco" ref={marco}>
          <MapaColiseo porMesa={porMesa} resaltar={resaltar} seleccion={sel} alElegir={m => elegir(m === sel ? null : m)} />
        </div>
        <div className="mapa-ley"><span><i className="l-ocupada" />Con proyecto</span><span><i className="l-libre" />Libre</span>{resaltar && <span><i className="l-resaltada" />Tu búsqueda</span>}<span><i className="l-sel" />Seleccionada</span></div>
        <h2 className="salas-t">Laboratorios y Pasillo Externo</h2>
        <div className="salas" ref={salas}>{SALAS.map(s => {
          const ps = (lista ?? []).filter(p => salaDeMesa(p.mesa)?.id === s.id)
          return (
            <div key={s.id} className="sala">
              <h3>{s.nombre}</h3>
              {ps.length ? <ul>{ps.map(p => (
                <li key={p.id} className={resaltar?.has(p.mesa) || sel === p.mesa ? 'resaltada' : ''}>
                  <button className="ub-sala-p" onClick={() => elegir(p.mesa)}>{esMesaDeSala(p.mesa) && <b>{p.mesa} </b>}{p.titulo}</button>
                </li>
              ))}</ul> : <p className="vacia">{lista === null ? 'Cargando…' : 'Proyectos por confirmar.'}</p>}
            </div>
          )
        })}</div>
      </main>

      {sel != null && (
        <div className="mapa-ficha ub-ficha" aria-live="polite">
          <span className={'mesa grito dato' + (conNumero(sel) ? '' : ' sigla')}>{mesaVisible(sel)}</span>
          <div>
            <small>{lugar(sel)}</small>
            {elegido ? <>
              <h3>{elegido.titulo}</h3>
              <p>{[elegido.asignaturas?.nombre, elegido.area, elegido.institucion].filter(Boolean).join(' · ')}</p>
              {elegido.integrantes && <p>{elegido.integrantes}</p>}
            </> : <h3>Mesa libre</h3>}
          </div>
          <button className="cerrar" onClick={() => setSel(null)} aria-label="Cerrar">×</button>
        </div>
      )}
    </div>
  )
}
