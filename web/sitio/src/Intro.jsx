import { useEffect, useRef, useState } from 'react'

const LOGO = '/assets/logo-geoexpo-2026.webp'
const REBOTE = 'cubic-bezier(.34,1.56,.64,1)'
const SALIDA = 'cubic-bezier(.22,1,.36,1)'
// [id, inicio ms, duración ms, transformación inicial, origen]
const GUION = [
  ['i-geo', 0, 560, 'translateY(-70px) scale(.92)', '36% 18%'],
  ['i-expo', 160, 560, 'translateX(-90px) scale(.95)', '40% 45%'],
  ['i-fisica', 320, 600, 'translateY(80px) scale(.94)', '50% 82%'],
  ['i-molec', 640, 620, 'scale(.6) rotate(-8deg)', '56% 73%'],
  ['i-atomo', 860, 640, 'scale(0) rotate(-200deg)', '68% 16%'],
  ['i-anios', 1040, 460, 'scale(1.7) rotate(14deg)', '13% 13%'],
]

// Se muestra una vez por sesión del navegador; se omite con «reducir movimiento».
function debeMostrarse() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return false
  if (new URLSearchParams(location.search).has('intro')) return true   // ?intro: volver a verla
  try { return !sessionStorage.getItem('geoexpo-intro') } catch { return true }
}

export default function Intro() {
  const [visible, setVisible] = useState(debeMostrarse)
  const telon = useRef(null)
  const cerrado = useRef(false)

  useEffect(() => {
    if (!visible) return
    document.body.classList.add('con-intro')
    const cerrar = () => {
      if (cerrado.current) return
      cerrado.current = true
      try { sessionStorage.setItem('geoexpo-intro', '1') } catch { /* sin almacenamiento */ }
      const anim = telon.current?.animate([{ transform: 'translateY(0)' }, { transform: 'translateY(-100%)' }],
        { duration: 720, easing: SALIDA, fill: 'forwards' })
      const fin = () => { document.body.classList.remove('con-intro'); setVisible(false) }
      anim ? anim.finished.then(fin, fin) : fin()
    }
    telon.current.cerrar = cerrar
    const img = new Image()
    let t1, t2
    img.onload = () => {
      GUION.forEach(([id, t, d, desde, origen]) => {
        const el = document.getElementById(id)
        if (!el) return
        el.style.transformOrigin = origen
        el.animate([{ transform: desde }, { transform: 'none' }], { delay: t, duration: d, easing: REBOTE, fill: 'both' })
        el.animate([{ opacity: 0 }, { opacity: 1 }], { delay: t, duration: 220, easing: 'linear', fill: 'both' })
      })
      document.getElementById('i-completo')?.animate([{ opacity: 0 }, { opacity: 1 }], { delay: 1560, duration: 160, easing: SALIDA, fill: 'both' })
      t1 = setTimeout(cerrar, 2350)
    }
    img.onerror = cerrar
    img.src = LOGO
    t2 = setTimeout(() => { if (!img.complete) cerrar() }, 4000)
    return () => { clearTimeout(t1); clearTimeout(t2); document.body.classList.remove('con-intro') }
  }, [visible])

  if (!visible) return null
  return (
    <div className="intro" ref={telon} aria-hidden="true">
      <div className="escena">
        {['i-geo', 'i-expo', 'i-fisica', 'i-molec', 'i-atomo', 'i-anios'].map(id => (
          <img key={id} id={id} className="parte" src={LOGO} alt="" />
        ))}
        <img id="i-completo" src={LOGO} alt="" />
      </div>
      <button className="saltar" onClick={() => telon.current?.cerrar?.()}>Saltar intro</button>
    </div>
  )
}
