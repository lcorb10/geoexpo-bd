import { useEffect, useRef } from 'react'

// Movimiento browniano en vivo al estilo de Perrin (Les Atomes, 1913):
// una posición cada 30 s de laboratorio, unidas por rectas, sobre cuadrícula de 3,2 µm.
export default function Browniano() {
  const lienzo = useRef(null)
  const reloj = useRef(null)

  useEffect(() => {
    const c = lienzo.current, x = c.getContext('2d'), W = c.width, H = c.height, cel = W / 16
    const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches
    const cols = ['#C8102E', '#2A0A12', '#F0592A']
    const g = () => Math.sqrt(-2 * Math.log(Math.random() + 1e-9)) * Math.cos(2 * Math.PI * Math.random())
    let parts, n
    const reiniciar = () => { n = 0; parts = cols.map((col, i) => ({ col, pts: [[W * (.28 + .22 * i), H * (.36 + .18 * (i % 2))]] })) }
    const dibujar = () => {
      x.fillStyle = '#FCE5D3'; x.fillRect(0, 0, W, H)
      x.strokeStyle = 'rgba(42,10,18,.16)'; x.lineWidth = 1.5
      for (let i = 0; i <= W; i += cel) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, H); x.stroke() }
      for (let j = 0; j <= H; j += cel) { x.beginPath(); x.moveTo(0, j); x.lineTo(W, j); x.stroke() }
      parts.forEach(p => {
        x.strokeStyle = p.col; x.fillStyle = p.col; x.lineWidth = 3.5; x.lineJoin = 'round'
        x.beginPath(); p.pts.forEach(([a, b], k) => k ? x.lineTo(a, b) : x.moveTo(a, b)); x.stroke()
        p.pts.forEach(([a, b], k) => { x.beginPath(); x.arc(a, b, k === p.pts.length - 1 ? 9 : 5.5, 0, 7); x.fill() })
      })
      if (reloj.current) reloj.current.textContent = 't = ' + (n * 30).toLocaleString('es-CO') + ' s'
    }
    const paso = () => {
      parts.forEach(p => {
        const [a, b] = p.pts[p.pts.length - 1]
        p.pts.push([Math.min(W - 14, Math.max(14, a + g() * cel * .75)), Math.min(H - 14, Math.max(14, b + g() * cel * .75))])
      })
      n++; if (n > 60) reiniciar(); dibujar()
    }
    reiniciar()
    if (quieto) { for (let i = 0; i < 40; i++) paso(); return }
    for (let i = 0; i < 12; i++) paso()
    // Solo anima mientras la figura está en pantalla y la pestaña visible: en el celular no gasta batería de fondo
    let id = null, enPantalla = false
    const ajustar = () => {
      const correr = enPantalla && !document.hidden
      if (correr && id == null) id = setInterval(paso, 650)
      if (!correr && id != null) { clearInterval(id); id = null }
    }
    const io = new IntersectionObserver(([e]) => { enPantalla = e.isIntersecting; ajustar() })
    io.observe(c)
    document.addEventListener('visibilitychange', ajustar)
    return () => { io.disconnect(); document.removeEventListener('visibilitychange', ajustar); clearInterval(id) }
  }, [])

  return (
    <figure className="lamina">
      <canvas ref={lienzo} width="1200" height="900" aria-label="Simulación del movimiento browniano sobre una cuadrícula" />
      <figcaption>
        <span><b>Fig. 1</b> — Una posición cada 30 s, cuadrícula de 3,2 µm. Según J. Perrin, <i>Les Atomes</i> (1913).</span>
        <span className="dato" ref={reloj}>t = 0 s</span>
      </figcaption>
    </figure>
  )
}
