import { useRef, useState } from 'react'
import { ENTRADA, LATERAL_DESDE, LATERALES, PLANO, POR_LADO, PUESTO_ENTRADA, PUESTO_LATERAL, PUESTO_LATERAL_DER, RECINTO, SEPARADOR_LATERAL, SEPARADOR_LATERAL_DER, ZONAS_COLISEO, columnaZona, esLateral, esSinNumero, esNueva, etiquetaDe, numeroLateral, posicionMesa, mesasDelPlano, limitarAlPlano, ranuras, columnaZona as colZona, SEPARADOR_NORTE } from '../lib/mapa.js'
import { usePuestos } from '../lib/puestos.js'
import '../styles/mapa.css'

// Gradería a un lado de la cancha (lado 'izq' = oeste): una franja angosta para dejarle espacio a las mesas
function Graderia({ lado, nombre }) {
  const { ancho, gradas } = RECINTO
  const { arriba: a, abajo: b, ancho: w, margen } = gradas
  const c = (a + b) / 2
  const x = lado === 'der' ? ancho - margen - w : margen
  const tx = x + w / 2
  return (
    <g className={`mc-grada mc-grada-${lado}`}>
      <rect x={x} y={a} width={w} height={b - a} rx="10" />
      <text x={tx} y={c} textAnchor="middle" dominantBaseline="central" transform={`rotate(${lado === 'der' ? 90 : -90} ${tx} ${c})`}>{nombre}</text>
    </g>
  )
}

// Rosa de los vientos (norte arriba)
function Rosa({ x, y }) {
  const r = 26
  return (
    <g className="mc-rosa" transform={`translate(${x} ${y})`} aria-hidden="true">
      <circle r={r + 4} />
      <path className="n" d={`M0 ${-r} L7 0 L-7 0 Z`} />
      <path d={`M0 ${r} L7 0 L-7 0 Z`} />
      <path d={`M${-r} 0 L0 6 L0 -6 Z M${r} 0 L0 6 L0 -6 Z`} />
      <text className="n" y={-r - 10} textAnchor="middle">N</text>
      <text y={r + 20} textAnchor="middle">S</text>
      <text x={r + 16} y={5} textAnchor="middle">E</text>
      <text x={-r - 16} y={5} textAnchor="middle">O</text>
    </g>
  )
}

// Plano del coliseo dibujado en SVG con la paleta de la marca (tema día), al estilo de los mapas de concierto:
// graderías a los lados, escenario y entrada. porMesa: { [mesa]: proyecto } · resaltar: Set de mesas que se
// iluminan · seleccion: mesa elegida · alElegir(mesa): si llega, las mesas se pueden tocar (y usar con teclado) ·
// destino: modo del jurado; solo esa mesa se ve, marcada con «Aquí», y las demás quedan apagadas ·
// alSoltar(mesa, x, y): modo «Editar plano» del comité; cualquier puesto se arrastra (o se mueve con las flechas)
// y al soltarlo se avisa la nueva posición. Un toque sin arrastrar sigue siendo «elegir».
// iman: al soltar, el puesto encaja en la cuadrícula del croquis original (las columnas de las zonas y el paso entre
// filas, prolongados por todo el plano, también sobre la pared norte) sin quedar encima de otro; sin imán queda donde se suelte.
const REJILLA = 5
const ajustar = v => Math.round(v / REJILLA) * REJILLA
const centro = r => ({ cx: r.x + r.w / 2, cy: r.y + r.h / 2 })
const choca = (a, b) => a.x < b.x + b.w + 2 && a.x + a.w + 2 > b.x && a.y < b.y + b.h + 2 && a.y + a.h + 2 > b.y
// Puntos libres de la cuadrícula donde cabe m (con su tamaño) sin tocar ningún otro puesto
function puntosLibres(m) {
  const { w, h } = posicionMesa(m)
  const otros = mesasDelPlano().filter(n => n !== m).map(posicionMesa)
  const rs = ranuras()
  const xs = new Set(rs.map(s => s.x + s.w / 2))
  // Pasillos entre filas: entre E y D, y entre C y B
  const z = id => colZona(ZONAS_COLISEO.find(q => q.id === id)).x
  xs.add((z('E') + z('D')) / 2); xs.add((z('C') + z('B')) / 2)
  const ys = new Set(rs.map(s => s.y + s.h / 2))
  for (let k = -12; k <= 24; k++) ys.add(PLANO.arriba + PLANO.mesaH / 2 + k * PLANO.paso)
  // En el pasillo norte, además, un puesto cada 60 a lo ancho
  const xsNorte = new Set(xs)
  for (let cx = 31; cx <= 940; cx += 60) xsNorte.add(cx)
  const out = []
  for (const cy of ys) for (const cx of cy < SEPARADOR_NORTE ? xsNorte : xs) {
    const r = { x: Math.round(cx - w / 2), y: Math.round(cy - h / 2), w, h }
    const l = limitarAlPlano(r.x, r.y, w, h)
    if (l.x === r.x && l.y === r.y && !otros.some(o => choca(r, o))) out.push(r)
  }
  return out
}
// Dónde encaja m si se suelta con su esquina en (x, y): el punto libre más cercano
function encaje(m, x, y) {
  const { w, h } = posicionMesa(m)
  const c = { cx: x + w / 2, cy: y + h / 2 }
  let mejor = null
  for (const r of puntosLibres(m)) {
    const k = centro(r), d = Math.hypot(k.cx - c.cx, k.cy - c.cy)
    if (!mejor || d < mejor.d) mejor = { d, x: r.x, y: r.y }
  }
  return mejor
}
// Con imán y flechas: el punto libre siguiente en esa dirección (prefiere los que están en línea)
function vecino(m, a, b) {
  const c = centro(posicionMesa(m))
  let mejor = null
  for (const r of puntosLibres(m)) {
    const k = centro(r), dx = k.cx - c.cx, dy = k.cy - c.cy
    const avance = dx * a + dy * b, lado = Math.abs(dx * b - dy * a)
    if (avance < 4) continue
    const d = avance + lado * 3
    if (!mejor || d < mejor.d) mejor = { d, x: r.x, y: r.y }
  }
  return mejor
}
// Puestos del croquis original que quedaron vacíos (se dibujan punteados con el imán)
const ranurasVacias = () => {
  const todos = mesasDelPlano().map(posicionMesa)
  return ranuras().filter(s => !todos.some(o => choca(s, o)))
}
export default function MapaColiseo({ porMesa = {}, resaltar, seleccion, alElegir, destino, alSoltar, iman = false, etiqueta = 'Plano del Coliseo Los Fundadores' }) {
  usePuestos()
  const { mesaW, mesaH, arriba, paso } = PLANO
  const { ancho, alto, recinto: s, cancha: k, escenario: e, entradas: n, mesas: o } = RECINTO
  const fondo = arriba + (POR_LADO - 1) * paso + mesaH
  const svg = useRef(null)
  const [arrastre, setArrastre] = useState(null)   // { m, dx, dy, x, y, sx, sy, movio }
  // Punto del puntero en coordenadas de las mesas (el grupo de mesas está desplazado por RECINTO.mesas)
  const aPlano = ev => {
    const p = svg.current.createSVGPoint(); p.x = ev.clientX; p.y = ev.clientY
    const q = p.matrixTransform(svg.current.getScreenCTM().inverse())
    return { x: q.x - o.x, y: q.y - o.y }
  }
  const soltar = (m, x, y) => {
    if (iman) { const t = encaje(m, x, y); if (t) alSoltar(m, t.x, t.y); return }
    const { w, h } = posicionMesa(m); const l = limitarAlPlano(Math.round(x), Math.round(y), w, h); alSoltar(m, l.x, l.y)
  }
  const fantasma = alSoltar && iman && arrastre?.movio ? encaje(arrastre.m, arrastre.x, arrastre.y) : null
  const libresVista = alSoltar && iman ? ranurasVacias() : []
  return (
    <svg ref={svg} className={'mc' + (alSoltar ? ' editando' : '')} viewBox={`0 0 ${ancho} ${alto}`} role="group" aria-label={etiqueta}>
      {/* Recinto, graderías y cancha */}
      <rect className="mc-recinto" x={s.x} y={s.y} width={s.w} height={s.h} rx={s.r} />
      <text className="mc-punto" x={ancho / 2} y={s.y + 42} textAnchor="middle">Norte</text>
      <Graderia lado="izq" nombre="Gradería occidental" />
      <Graderia lado="der" nombre="Gradería oriental" />
      <rect className="mc-cancha" x={k.x} y={k.y} width={k.w} height={k.h} rx="22" />
      <Rosa x={70} y={62} />

      {/* Escenario: en el centro del lado sur, entre las entradas */}
      <g className="mc-escenario">
        <rect x={e.x} y={e.y} width={e.w} height={e.h} rx="8" />
        {[0.15, 0.35, 0.65, 0.85].map(f => <circle key={f} cx={e.x + e.w * f} cy={e.y + 9} r="3.5" />)}
        <text x={e.x + e.w / 2} y={e.y + e.h / 2 + 12} textAnchor="middle">Escenario</text>
      </g>

      {/* Entradas: dos huecos en el muro sur */}
      {n.xs.map((x, i) => (
        <g key={x} className="mc-entrada">
          <rect className="hueco" x={x - n.w / 2} y={s.y + s.h - 8} width={n.w} height="16" />
          <line x1={x} y1={s.y + s.h + 32} x2={x} y2={s.y + s.h - 34} markerEnd="url(#mc-entra)" />
          <text x={i ? x + 20 : x - 20} y={s.y + s.h + 40} textAnchor={i ? 'start' : 'end'}>Entrada</text>
        </g>
      ))}
      <text className="mc-punto" x={ancho / 2} y={s.y + s.h + 78} textAnchor="middle">Sur</text>

      <defs>
        <marker id="mc-punta" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
          <path d="M0 0 L10 5 L0 10 z" className="mc-punta" />
        </marker>
        <marker id="mc-entra" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="4" markerHeight="4" orient="auto">
          <path d="M0 0 L10 5 L0 10 z" className="mc-entra-punta" />
        </marker>
      </defs>

      <g transform={`translate(${o.x} ${o.y})`}>
        {/* Pasillos centrales de cada fila */}
        {[0, 1, 2].map(f => {
          const { centro } = columnaZona(ZONAS_COLISEO[f * 2])
          return <line key={f} className="mc-eje" x1={centro} y1={arriba - 14} x2={centro} y2={fondo + 14} />
        })}
        {/* Letra de cada zona y flecha con el sentido de la numeración */}
        {ZONAS_COLISEO.map(z => {
          const { x } = columnaZona(z)
          const sube = z.lado === 'der'
          const fx = sube ? x + mesaW / 2 + 16 : x - mesaW / 2 - 16
          return (
            <g key={z.id}>
              <text className="mc-zona" x={x} y={arriba - 28} textAnchor="middle">{z.id}</text>
              <text className="mc-rango" x={x} y={fondo + 40} textAnchor="middle">{z.desde}–{z.desde + POR_LADO - 1}</text>
              <line className="mc-flecha" x1={fx} y1={sube ? fondo - 6 : arriba + 6} x2={fx} y2={sube ? arriba + 18 : fondo - 18} markerEnd="url(#mc-punta)" />
            </g>
          )
        })}
        {/* Puestos grandes laterales (sin mesa) y el puesto del pasillo externo, entre las entradas */}
        {/* Columna propia, separada de la F: puestos grandes sin mesa */}
        <line className="mc-sep" x1={SEPARADOR_LATERAL} y1={arriba - 50} x2={SEPARADOR_LATERAL} y2={fondo + 46} />
        <text className="mc-zona mc-zona-lat" x={PUESTO_LATERAL.x + PUESTO_LATERAL.w / 2} y={arriba - 28} textAnchor="middle">LT</text>
        <text className="mc-rango" x={PUESTO_LATERAL.x + PUESTO_LATERAL.w / 2} y={fondo + 40} textAnchor="middle">{LATERAL_DESDE}–{LATERALES.at(-1)}</text>
        {/* Lateral derecho, junto a la zona A */}
        <line className="mc-sep" x1={SEPARADOR_LATERAL_DER} y1={arriba - 50} x2={SEPARADOR_LATERAL_DER} y2={fondo + 46} />
        <text className="mc-zona mc-zona-lat" x={PUESTO_LATERAL_DER.x + PUESTO_LATERAL_DER.w / 2} y={arriba - 28} textAnchor="middle">LT</text>
        <text className="mc-afuera" x={PUESTO_ENTRADA.x + PUESTO_ENTRADA.w + 10} y={PUESTO_ENTRADA.y + 10}><tspan>Pasillo Externo</tspan><tspan x={PUESTO_ENTRADA.x + PUESTO_ENTRADA.w + 10} dy="17">del Coliseo</tspan></text>
        {/* Con imán: puestos del croquis que quedaron vacíos y dónde va a encajar el que se arrastra */}
        {libresVista.map(s => <rect key={'r' + s.m} className="mc-ranura" x={s.x} y={s.y} width={s.w} height={s.h} rx="4" />)}
        {fantasma && <rect className="mc-fantasma" x={fantasma.x} y={fantasma.y} width={posicionMesa(arrastre.m).w} height={posicionMesa(arrastre.m).h} rx="4" />}
        {/* Pasillo superior junto a la pared norte (sin nombre): una línea lo separa de las zonas */}
        <line className="mc-sep" x1={k.x - o.x + 14} y1={SEPARADOR_NORTE} x2={k.x + k.w - o.x - 14} y2={SEPARADOR_NORTE} />
        {/* Mesas */}
        {mesasDelPlano().map(m => {
          const pos = posicionMesa(m)
          const { w, h } = pos
          const { x, y } = arrastre?.m === m ? arrastre : pos
          const p = porMesa[m]
          const sn = esSinNumero(m) || !!etiquetaDe(m)
          const estado = destino != null ? (m === destino ? ' destino' : ' apagada') : (p ? ' ocupada' : ' libre') + (resaltar?.has(m) ? ' resaltada' : '') + (seleccion === m ? ' sel' : '')
          const clase = 'mc-mesa' + (esLateral(m) || sn ? ' lateral' : '') + (sn ? ' sin-numero' : '') + (esNueva(m) ? ' nueva' : '') + (arrastre?.m === m ? ' arrastrando' : '') + estado
          const nombre = (m === ENTRADA ? `Puesto ${m}, Pasillo Externo del Coliseo` : esNueva(m) ? etiquetaDe(m) ?? `Puesto ${m}` : sn ? `Lateral ${numeroLateral(m)}` : esLateral(m) ? `Puesto lateral ${m}` : `Mesa ${m}`) + (p ? `: ${p.titulo}` : ': libre')
          const tocar = alElegir && (() => alElegir(m))
          const flechas = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }
          const teclas = ev => {
            if ((ev.key === 'Enter' || ev.key === ' ') && tocar) { ev.preventDefault(); tocar() }
            else if (alSoltar && flechas[ev.key]) {
              ev.preventDefault(); const [a, b] = flechas[ev.key]
              if (iman) { const t = vecino(m, a, b); if (t) alSoltar(m, t.x, t.y) }
              else { const l = limitarAlPlano(ajustar(pos.x + a * REJILLA * (ev.shiftKey ? 4 : 1)), ajustar(pos.y + b * REJILLA * (ev.shiftKey ? 4 : 1)), pos.w, pos.h); alSoltar(m, l.x, l.y) }
            }
          }
          const arrastrar = alSoltar ? {
            onPointerDown: ev => { if (ev.button) return; ev.preventDefault(); ev.currentTarget.focus(); const q = aPlano(ev); ev.currentTarget.setPointerCapture(ev.pointerId); setArrastre({ m, dx: q.x - pos.x, dy: q.y - pos.y, x: pos.x, y: pos.y, sx: ev.clientX, sy: ev.clientY, movio: false }) },
            onPointerMove: ev => { if (arrastre?.m !== m) return; const q = aPlano(ev); const movio = arrastre.movio || Math.hypot(ev.clientX - arrastre.sx, ev.clientY - arrastre.sy) > 4; setArrastre({ ...arrastre, movio, x: q.x - arrastre.dx, y: q.y - arrastre.dy }) },
            onPointerUp: () => { if (arrastre?.m !== m) return; if (arrastre.movio) soltar(m, arrastre.x, arrastre.y); else tocar?.(); setArrastre(null) },
            onPointerCancel: () => setArrastre(null),
          } : { onClick: tocar }
          return (
            <g key={m} className={clase} transform={`translate(${x} ${y})`}
              {...(tocar || alSoltar ? { role: 'button', tabIndex: 0, 'aria-label': nombre + (alSoltar ? '. Arrástrelo o use las flechas para moverlo' : ''), 'aria-pressed': seleccion === m, onKeyDown: teclas, ...arrastrar } : {})}>
              <title>{nombre}</title>
              <rect width={w} height={h} rx="4" />
              <text x={w / 2} y={h / 2 + 5} textAnchor="middle">{etiquetaDe(m) ?? (esSinNumero(m) ? `Lateral ${numeroLateral(m)}` : m)}</text>
            </g>
          )
        })}
        {destino != null && mesasDelPlano().includes(destino) && (() => {
          const { x, y, w, h } = posicionMesa(destino)
          return (
            <g className="mc-aqui" aria-hidden="true">
              <rect className="anillo" x={x - 7} y={y - 7} width={w + 14} height={h + 14} rx="9" />
              <path d={`M${x + w / 2} ${y - 10} l-9 -14 h18 z`} />
              <rect className="globo" x={x + w / 2 - 34} y={y - 48} width="68" height="26" rx="6" />
              <text x={x + w / 2} y={y - 29} textAnchor="middle">Aquí</text>
            </g>
          )
        })()}
      </g>
    </svg>
  )
}
