import { useEffect, useState } from 'react'

// Pestañas y paginación del panel: cada sección se parte en pestañas y las tablas largas van por páginas.
// El tamaño de página (10 / 20 / 50 / Todos) se recuerda en este equipo para todas las tablas.
const K_TAM = 'geoexpo-comite-filas'
export const TAMANOS = [10, 20, 50, 0]                    // 0 = Todos
const leerTam = () => { try { const v = Number(localStorage.getItem(K_TAM)); return TAMANOS.includes(v) && localStorage.getItem(K_TAM) !== null ? v : 20 } catch { return 20 } }

// items: la lista ya filtrada · reinicio: lo que, al cambiar, vuelve a la página 1 (filtros, búsqueda)
export function usePaginas(items, reinicio = []) {
  const [tam, setTamEstado] = useState(leerTam)
  const [pag, setPag] = useState(0)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => setPag(0), reinicio)
  const total = items.length
  const n = tam ? Math.max(1, Math.ceil(total / tam)) : 1
  const actual = Math.min(pag, n - 1)
  const visibles = tam ? items.slice(actual * tam, actual * tam + tam) : items
  const setTam = v => { setTamEstado(v); setPag(0); try { localStorage.setItem(K_TAM, String(v)) } catch { /* sin almacenamiento */ } }
  return { visibles, pag: actual, n, total, tam, setPag, setTam, desde: total ? actual * (tam || total) + 1 : 0, hasta: tam ? Math.min(total, (actual + 1) * tam) : total }
}

// Números de página con «…»: 1 … 4 5 6 … 12
function numeros(pag, n) {
  const s = new Set([0, n - 1, pag - 1, pag, pag + 1].filter(i => i >= 0 && i < n))
  const orden = [...s].sort((a, b) => a - b), out = []
  orden.forEach((i, k) => { if (k && i - orden[k - 1] > 1) out.push('…' + i); out.push(i) })
  return out
}

// ancla: id del elemento al que se sube al cambiar de página (el inicio de la tabla)
export function Paginador({ p, ancla, nombre = 'filas' }) {
  const { pag, n, total, tam, setPag, setTam, desde, hasta } = p
  const ir = i => { setPag(i); if (ancla) document.getElementById(ancla)?.scrollIntoView({ behavior: 'smooth', block: 'start' }) }
  if (!total) return null
  return (
    <nav className="paginador" aria-label={'Páginas de ' + nombre}>
      <span className="sub-n">Mostrando <span className="dato">{desde}–{hasta}</span> de <span className="dato">{total}</span> {nombre}</span>
      {n > 1 && <div className="pg-num">
        <button className="pg" disabled={pag === 0} onClick={() => ir(pag - 1)}>‹ Anterior</button>
        {numeros(pag, n).map(i => typeof i === 'string'
          ? <span key={i} className="pg-sep" aria-hidden="true">…</span>
          : <button key={i} className={'pg' + (i === pag ? ' on' : '')} aria-current={i === pag ? 'page' : undefined} onClick={() => ir(i)}>{i + 1}</button>)}
        <button className="pg" disabled={pag === n - 1} onClick={() => ir(pag + 1)}>Siguiente ›</button>
      </div>}
      <label className="pg-tam">Filas
        <select value={tam} onChange={e => setTam(Number(e.target.value))}>
          {TAMANOS.map(t => <option key={t} value={t}>{t || 'Todas'}</option>)}
        </select>
      </label>
    </nav>
  )
}

// opciones: [[clave, texto, contador?]]
export function Pestanas({ actual, opciones, alCambiar, etiqueta }) {
  return (
    <div className="seg pestanas" role="tablist" aria-label={etiqueta}>
      {opciones.map(([k, t, c]) => (
        <button key={k} role="tab" aria-selected={actual === k} className={actual === k ? 'on' : ''} onClick={() => alCambiar(k)}>
          {t}{c != null && <span className="pt-n dato">{c}</span>}
        </button>
      ))}
    </div>
  )
}
