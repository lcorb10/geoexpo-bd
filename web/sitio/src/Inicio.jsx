import { useEffect, useMemo, useState } from 'react'
import Intro from './Intro.jsx'
import Browniano from './Browniano.jsx'
import Atomo from '@shared/components/Atomo.jsx'
import { hayServidor, leerProyectos } from './datos.js'
import MapaColiseo from '@shared/components/MapaColiseo.jsx'
import { SALAS, salaDeMesa, conNumero, esMesaDeSala, enPlano, lugarCorto, mesaVisible, lugarVisible } from '@shared/lib/mapa.js'
import { usePuestos } from '@shared/lib/puestos.js'

const AREAS = [
  ['Mecánica', 'N·m·s', 'a1'], ['Electromagnetismo', 'V·A·T', 'a2'], ['Calor y Ondas', 'K·Hz', 'a3'],
  ['Física Moderna', 'eV·h', 'a4'], ['Biofísica', 'mV·Pa', 'a5'], ['Geofísica', 'm/s²', 'a6'],
]
const MAX_CATALOGO = 10

// youtu.be/ID · watch?v=ID · shorts/ID · embed/ID
const idYouTube = url => (url || '').match(/(?:youtu\.be\/|[?&]v=|\/shorts\/|\/embed\/)([\w-]{11})/)?.[1] ?? null

// Video dentro de la ficha: primero solo la miniatura con el botón de play (no carga YouTube);
// al tocarla se reproduce ahí mismo.
function VideoFicha({ id, titulo }) {
  const [play, setPlay] = useState(false)
  if (play) return (
    <iframe className="video-p" src={`https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`} title={'Video: ' + titulo}
      allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen />
  )
  return (
    <button className="video-p" onClick={() => setPlay(true)} aria-label={'Reproducir el video de ' + titulo}>
      <img src={`https://i.ytimg.com/vi/${id}/hqdefault.jpg`} alt="" loading="lazy" decoding="async" />
      <svg viewBox="0 0 68 48" aria-hidden="true"><path className="play-f" d="M66.5 7.7a8.5 8.5 0 0 0-6-6C55.2.3 34 .3 34 .3s-21.2 0-26.5 1.4a8.5 8.5 0 0 0-6 6C.1 13 .1 24 .1 24s0 11 1.4 16.3a8.5 8.5 0 0 0 6 6C12.8 47.7 34 47.7 34 47.7s21.2 0 26.5-1.4a8.5 8.5 0 0 0 6-6C67.9 35 67.9 24 67.9 24s0-11-1.4-16.3z" /><path d="M27 34l18-10-18-10z" fill="#fff" /></svg>
    </button>
  )
}
// Mismas etiquetas que el menú de la portada
const SECCIONES = [['inicio', 'Inicio'], ['centenario', 'Centenario'], ['areas', 'Áreas'], ['proyectos', 'Proyectos'], ['mapa', 'Mapa'], ['programa', 'Programa']]

// Riel de secciones: lateral en escritorio, barra inferior en el celular.
// Toma el tono de la sección que está debajo (noche o día) para ir siempre con la página.
function Riel() {
  const [activa, setActiva] = useState('inicio')
  const [dia, setDia] = useState(false)
  useEffect(() => {
    const io = new IntersectionObserver(es => es.forEach(e => {
      if (!e.isIntersecting) return
      setActiva(e.target.id); setDia(e.target.classList.contains('dia'))
    }), { rootMargin: '-45% 0px -50% 0px' })
    SECCIONES.forEach(([id]) => { const s = document.getElementById(id); s && io.observe(s) })
    return () => io.disconnect()
  }, [])
  return (
    <nav className={'riel' + (dia ? ' sobre-dia' : '')} aria-label="Secciones">
      {SECCIONES.map(([id, t]) => <a key={id} href={'#' + id} className={(activa === id ? 'on ' : '') + 'r-' + id} aria-current={activa === id ? 'location' : undefined}>{t}</a>)}
    </nav>
  )
}

function Proyectos() {
  const [lista, setLista] = useState(null)
  const [area, setArea] = useState('Todas')
  const [buscar, setBuscar] = useState('')
  useEffect(() => {
    if (!hayServidor) { setLista([]); return }
    leerProyectos().then(d => setLista(d ?? []), () => setLista([]))
  }, [])
  const visibles = useMemo(() => {
    const q = buscar.trim().toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '')
    const norm = s => (s ?? '').toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '')
    return (lista ?? []).filter(p => (area === 'Todas' || p.area === area) &&
      (!q || (conNumero(p.mesa) && String(p.mesa) === q) || norm(mesaVisible(p.mesa)) === q || norm(p.titulo).includes(q) || norm(p.integrantes).includes(q) || norm(p.institucion).includes(q)))
  }, [lista, area, buscar])
  // Con más de 100 proyectos, sin búsqueda se muestran solo los primeros 10; el resto se encuentra buscando
  const mostrados = buscar.trim() ? visibles : visibles.slice(0, MAX_CATALOGO)
  const [mesaSel, setMesaSel] = useState(null)
  const porMesa = useMemo(() => Object.fromEntries((lista ?? []).map(p => [p.mesa, p])), [lista])
  // Lo que se busca o filtra en el catálogo se ilumina en el mapa
  const resaltar = buscar.trim() || area !== 'Todas' ? new Set(visibles.map(p => p.mesa)) : null
  const verEnMapa = m => { setMesaSel(m); document.getElementById('mapa')?.scrollIntoView({ behavior: 'smooth', block: 'start' }) }
  const elegido = mesaSel != null ? porMesa[mesaSel] : null
  const lugar = m => lugarCorto(m) ?? ''

  return (<>
    <section className="dia" id="proyectos" style={{ paddingTop: 20 }}><div className="wrap">
      <span className="etq">Catálogo de la feria</span>
      <h2 className="grito titular" style={{ color: 'var(--vino)' }}>Proyectos</h2>
      {lista && lista.length > 0 ? (<>
        <label className="buscar-mesa">
          <span>Encuentra tu mesa</span>
          <input type="search" placeholder="Tu nombre, el título del proyecto o el número de mesa" value={buscar} onChange={e => setBuscar(e.target.value)} />
        </label>
        <div className="filtros" role="group" aria-label="Filtrar por área">
          {['Todas', ...AREAS.map(a => a[0])].map(a => (
            <button key={a} aria-pressed={area === a} className={'filtro' + (area === a ? ' on' : '')} onClick={() => setArea(a)}>{a}</button>
          ))}
        </div>
        <div className="catalogo">
          {mostrados.map(p => (
            <article key={p.id} className={'ficha-p' + (p.imagen_url || idYouTube(p.video_url) ? ' con-foto' : '')}>
              {idYouTube(p.video_url) && <VideoFicha id={idYouTube(p.video_url)} titulo={p.titulo} />}
              {p.imagen_url && <img className="foto-p" src={p.imagen_url} alt={'Grupo del proyecto ' + p.titulo} loading="lazy" decoding="async" />}
              <span className={'mesa grito dato' + (conNumero(p.mesa) ? '' : ' sigla')}>{mesaVisible(p.mesa)}</span>
              <div>
                <h3>{p.titulo}</h3>
                <p>{[p.asignaturas?.nombre, p.area, p.modalidad && 'Modalidad ' + p.modalidad].filter(Boolean).join(' · ')}</p>
                {(enPlano(p.mesa) || salaDeMesa(p.mesa)) && <p className="zona-p">{lugarVisible(p.mesa, p.zonas?.id)}</p>}
                {p.institucion && <p className="inst">{p.institucion}</p>}
                {buscar && p.integrantes && <p className="inst">{p.integrantes}</p>}
                {(enPlano(p.mesa) || salaDeMesa(p.mesa)) && <button className="ver-mapa" onClick={() => verEnMapa(p.mesa)}>Ver en el mapa</button>}
              </div>
            </article>
          ))}
        </div>
        {visibles.length > mostrados.length && <p className="vacio">Mostramos {mostrados.length} de {visibles.length} proyectos. Busca por nombre, título o número de mesa para encontrar el tuyo.</p>}
        {visibles.length === 0 && <p className="vacio">No encontramos «{buscar}». Prueba con otra palabra o con el número de mesa.</p>}
      </>) : (
        <div className="vacio">
          <p className="vacio-t">{lista === null ? 'Cargando proyectos…' : 'Los proyectos se publicarán aquí cuando el comité cierre la lista.'}</p>
          {lista !== null && <p>Cada proyecto tendrá su mesa, área y modalidad para que puedas encontrarlo en la feria.</p>}
        </div>
      )}
    </div></section>

    <section className="dia" id="mapa" style={{ paddingTop: 20 }}><div className="wrap">
      <span className="etq">Viernes 30 de octubre · Coliseo Los Fundadores</span>
      <h2 className="grito titular" style={{ color: 'var(--vino)' }}>Mapa</h2>
      <p className="mapa-intro">Tres filas de mesas, 16 a cada lado del pasillo. {resaltar ? 'En rojo, las mesas de tu búsqueda.' : 'Busca tu proyecto arriba y su mesa se ilumina aquí; toca una mesa para ver qué hay.'}</p>
      <div className="mapa-marco"><MapaColiseo porMesa={porMesa} resaltar={resaltar} seleccion={mesaSel} alElegir={m => setMesaSel(m === mesaSel ? null : m)} /></div>
      <div className="mapa-ley"><span><i className="l-ocupada" />Con proyecto</span><span><i className="l-libre" />Libre</span>{resaltar && <span><i className="l-resaltada" />Tu búsqueda</span>}<span><i className="l-sel" />Seleccionada</span></div>
      <a className="btn abrir-mapa" href="/mapa" target="_blank" rel="noopener">Abrir el mapa con buscador ↗</a>
      {mesaSel != null && (
        <div className="mapa-ficha" aria-live="polite">
          <span className="mesa grito dato">{mesaSel}</span>
          <div>
            <small>{lugar(mesaSel)}</small>
            {elegido ? <><h3>{elegido.titulo}</h3><p>{[elegido.asignaturas?.nombre, elegido.area, elegido.institucion].filter(Boolean).join(' · ')}</p></> : <h3>Mesa libre</h3>}
          </div>
          <button className="cerrar" onClick={() => setMesaSel(null)} aria-label="Cerrar">×</button>
        </div>
      )}
      <h3 className="salas-t">Laboratorios y Pasillo Externo</h3>
      <div className="salas">{SALAS.map(s => {
        const ps = (lista ?? []).filter(p => salaDeMesa(p.mesa)?.id === s.id)
        return (
          <div key={s.id} className="sala">
            <h3>{s.nombre}</h3>
            {ps.length ? <ul>{ps.map(p => <li key={p.id} className={resaltar?.has(p.mesa) || mesaSel === p.mesa ? 'resaltada' : ''}>{esMesaDeSala(p.mesa) && <b>{p.mesa} </b>}{p.titulo}</li>)}</ul> : <p className="vacia">Proyectos por confirmar.</p>}
          </div>
        )
      })}</div>
    </div></section>
  </>)
}

export default function Inicio() {
  usePuestos()
  return (<>
    <Intro />
    <Riel />
    <header className="hero" id="inicio">
      <img className="perrin" src="/assets/perrin.webp" fetchPriority="high" decoding="async" alt="Retrato ilustrado de Jean Perrin, Nobel de Física 1926" />
      <div className="barra">
        <span className="sello-logo"><img src="/assets/logo-geoexpo-2026-sello.webp" width="162" height="160" alt="Geo-ExpoFísica 2026" /></span>
        <nav aria-label="Principal"><a href="#centenario">Centenario</a><a href="#proyectos">Proyectos</a><a href="#programa">Programa</a></nav>
        <a className="btn" href="#proyectos">Encuentra tu mesa</a>
      </div>
      <div className="afiche">
        <span className="etq kick">XIII edición · Uninorte · 2026</span>
        <h1 className="titulo" aria-label="Geo-ExpoFísica">
          <span className="l1"><span className="grito t-geo">Geo</span><span className="grito t-expo">Expo</span></span>
          <span className="grito t-fis">Física</span>
        </h1>
        <div className="sello13"><div><b>13</b><span>años de feria</span></div></div>
      </div>
      <div className="bajada">
        <p>En 1926 <b>Jean Perrin</b> ganó el Nobel por probar que los átomos existen. Cien años después, estudiantes de todo Colombia traen proyectos que ponen la física a trabajar.</p>
        <div className="acciones"><a className="btn con-atomo" href="#proyectos">Ver proyectos<Atomo /></a><a className="btn linea" href="#programa">Programa</a></div>
      </div>
      <blockquote className="cita">«Explicar lo visible complicado por lo invisible simple.»<small>Jean Perrin · Les Atomes, 1913</small></blockquote>
      <div className="banda"><b>Viernes 30 de octubre · Coliseo Los Fundadores</b><span>Feria híbrida · Departamento de Física y Geociencias · GEIFA · Universidad del Norte</span></div>
    </header>

    <section className="cent" id="centenario"><div className="wrap">
      <div className="top">
        <div className="grito cien">100</div>
        <div><span className="etq">Centenario del Nobel · 1926–2026</span><h2 style={{ marginTop: 14 }}>años desde que Perrin <em>vio moverse</em> los átomos.</h2></div>
      </div>
      <div className="grito avog dato">6,022 140 76 × 10<sup>23</sup></div>
      <div className="avog-pie">
        <p><b>Partículas por mol.</b> Perrin fue de los primeros en medir el número de Avogadro siguiendo al microscopio granos suspendidos en agua, y le dio su nombre.</p>
        <p>Conferencia: <b>«100 años del Número de Avogadro: del Movimiento Browniano a la Realidad Atómica»</b>, Dr. Erick Tuirán, PhD Johannes Gutenberg Universität Mainz.</p>
      </div>
      <div className="tray">
        <Browniano />
        <div><h3 className="grito">Puntos cada 30 segundos</h3><p>Así registró Perrin el zigzag de partículas suspendidas en agua: una posición cada medio minuto, unidas con líneas rectas. Ese camino sin rumbo es la huella de millones de moléculas chocando. Míralo moverse en vivo.</p></div>
      </div>
    </div></section>

    <section className="dia" id="areas"><div className="wrap">
      <span className="etq">Seis áreas</span>
      <h2 className="grito titular contorno">Áreas</h2>
      <div className="nube">
        {AREAS.map(([n, u, c]) => <span key={n} className={'area ' + c}>{n}<sup>{u}</sup></span>)}
      </div>
      <div className="mods">
        <div><b>A</b><span>Demostrar una ley física y comprobarla de forma experimental.</span></div>
        <div><b>B</b><span>Resolver un problema cotidiano aplicando la física.</span></div>
      </div>
    </div></section>

    <Proyectos />

    <section className="dia" id="programa" style={{ paddingTop: 20 }}><div className="wrap">
      <span className="etq">Programa de cierre · Salón Magistral 21K</span>
      <h2 className="grito titular" style={{ color: 'var(--rojo)' }}>Programa</h2>
      <div className="cartelera">
        <div className="cartel"><span className="hora pc grito">Realizada</span><div><h3>100 años del Número de Avogadro</h3><p>Conferencia · Dr. Erick Tuirán</p></div><span className="lugar">Salón Magistral 21K</span></div>
        <div className="cartel"><span className="hora grito dato">4:30 pm</span><div><h3>Premio Maestro de Maestros Sommerfeld</h3><p>Al Prof. Dr. Carlos Barrera Rodríguez</p></div><span className="lugar">Bloque K · piso 2</span></div>
        <div className="cartel"><span className="hora grito dato">5:00 pm</span><div><h3>Premiación de proyectos</h3><p>Mejores proyectos de primaria y bachillerato de Colombia</p></div><span className="lugar">Bloque K · piso 2</span></div>
      </div>
      <p className="aviso">La feria es el viernes 30 de octubre en el Coliseo Los Fundadores de la Universidad del Norte.</p>
    </div></section>

    <footer><div className="wrap">
      <img src="/assets/logo-geifa-claro.webp" alt="GEIFA" />
      <p>Departamento de Física y Geociencias · División de Ciencias Básicas · Universidad del Norte</p>
      <div className="dir"><a href="mailto:geifa@uninorte.edu.co">geifa@uninorte.edu.co</a><br /><a href="mailto:alvarogonzalez@uninorte.edu.co">alvarogonzalez@uninorte.edu.co</a></div>
    </div></footer>
  </>)
}
