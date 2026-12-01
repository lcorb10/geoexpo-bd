import { useEffect, useMemo, useRef, useState } from 'react'
import { pedir, leer, crear, cambiar as cambiarApi, poner, borrar as borrarApi } from '@shared/lib/api.js'
import { SALAS, mesasDelPlano, lugarVisible, salaDeMesa, enPlano, porUbicar, zonaDeMesa, libreEnSala, libreEnBanca } from '@shared/lib/mapa.js'
import { motivo, parsearNRCs, primerEnlace, AREAS, CATEGORIAS, ESTADOS } from '../util.js'

// Crear o editar un proyecto en una ventana. El lugar se elige entre opciones válidas (nunca una mesa ocupada):
// sin mesa, un puesto libre del plano del coliseo, un laboratorio o el Pasillo Externo (reciben el siguiente número libre).
const AYUDA_ESTADO = {
  confirmado: 'Sale en el sitio y entra al reparto de evaluadores.',
  'por confirmar': 'Sale en el sitio (con la marca «por confirmar») y entra al reparto.',
  'no confirmado': 'Queda oculto en el sitio y fuera del reparto.',
}
const VACIO = { titulo: '', integrantes: '', institucion: 'Universidad del Norte', asignatura_id: '', profesores: '', estado: 'confirmado',
  nrc: '', area: '', categoria: '', modalidad: '', video_url: '', requisitos: '' }
const lugarInicial = m => m == null || porUbicar(m) ? 'banca' : enPlano(m) ? 'plano' : salaDeMesa(m)?.id ?? 'banca'

export default function FichaProyecto({ proyecto, lista, asig, alCerrar, alGuardar }) {
  const nuevo = !proyecto
  const [f, setF] = useState(() => nuevo ? VACIO : Object.fromEntries(Object.keys(VACIO).map(k => [k, proyecto[k] ?? ''])))
  const [lugar, setLugar] = useState(() => lugarInicial(proyecto?.mesa))
  const [puesto, setPuesto] = useState(() => proyecto && enPlano(proyecto.mesa) ? String(proyecto.mesa) : '')
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState(null)
  const primero = useRef(null)
  const fijar = (k, v) => setF(x => ({ ...x, [k]: v }))

  useEffect(() => {
    primero.current?.focus()
    const esc = e => { if (e.key === 'Escape') alCerrar() }
    window.addEventListener('keydown', esc)
    return () => window.removeEventListener('keydown', esc)
  }, [alCerrar])

  // Mesas ocupadas por otros proyectos (la propia cuenta como libre)
  const ocupadas = useMemo(() => new Set(lista.filter(p => p.id !== proyecto?.id).map(p => p.mesa)), [lista, proyecto])
  const libresPlano = useMemo(() => mesasDelPlano().filter(m => !ocupadas.has(m)).sort((a, b) => a - b), [ocupadas])
  const instituciones = useMemo(() => [...new Set(lista.map(p => p.institucion).filter(Boolean))].sort(), [lista])

  // Número de mesa que quedará según el lugar elegido
  const mesaFinal = () => {
    const actual = proyecto?.mesa
    if (lugar === 'plano') return puesto ? Number(puesto) : null
    if (lugar === 'banca') return actual != null && porUbicar(actual) ? actual : libreEnBanca(ocupadas)
    const sala = SALAS.find(s => s.id === lugar)
    return actual != null && salaDeMesa(actual)?.id === lugar ? actual : libreEnSala(sala, ocupadas)
  }
  const destino = mesaFinal()
  const faltaTitulo = !f.titulo.trim()
  const faltaPuesto = lugar === 'plano' && !puesto

  const guardar = async e => {
    e.preventDefault()
    if (faltaTitulo || faltaPuesto || destino == null) return
    setGuardando(true); setError(null)
    const texto = v => (typeof v === 'string' ? v.trim() : v) || null
    const fila = {
      titulo: f.titulo.trim(), integrantes: texto(f.integrantes), institucion: texto(f.institucion),
      asignatura_id: f.asignatura_id ? Number(f.asignatura_id) : null, profesores: texto(f.profesores), estado: f.estado,
      nrc: parsearNRCs(f.nrc).join(', ') || null, area: f.area || null, categoria: f.categoria || null, modalidad: f.modalidad || null,
      video_url: primerEnlace(f.video_url) || null, requisitos: texto(f.requisitos),
      mesa: destino, zona_id: zonaDeMesa(destino),
    }
    // Visible en el sitio: los no confirmados se ocultan; al confirmarlo vuelve a verse
    if (nuevo || f.estado !== proyecto.estado) fila.publicado = f.estado !== 'no confirmado'
    const { error } = nuevo
      ? await crear('/proyectos', fila)
      : await cambiarApi(`/proyectos/${proyecto.id}`, fila)
    setGuardando(false)
    if (error) { setError(error.code === '23505' ? 'Ese número de mesa acaba de ocuparse. Elija otro lugar.' : 'No se guardó. ' + motivo(error)); return }
    alGuardar(nuevo ? `«${fila.titulo}» creado · ${lugarVisible(destino)}.` : `Cambios guardados en «${fila.titulo}».`)
  }

  return (
    <div className="modal" role="dialog" aria-modal="true" aria-labelledby="ficha-t" onMouseDown={e => e.target === e.currentTarget && alCerrar()}>
      <form className="modal-caja ficha" onSubmit={guardar}>
        <header className="ficha-cab">
          <div><span className="etq">{nuevo ? 'Nuevo' : 'Editar'}</span><h2 id="ficha-t" className="grito">{nuevo ? 'Crear proyecto' : f.titulo || 'Proyecto'}</h2></div>
          <button type="button" className="cerrar-x" aria-label="Cerrar" onClick={alCerrar}>×</button>
        </header>

        <fieldset>
          <legend>1 · Lo básico</legend>
          <label className="campo">Título del proyecto *<input ref={primero} value={f.titulo} onChange={e => fijar('titulo', e.target.value)} placeholder="Ej.: Generador de Faraday" /></label>
          <label className="campo">Integrantes<textarea className="corto" value={f.integrantes} onChange={e => fijar('integrantes', e.target.value)} placeholder="Nombres separados por coma" /></label>
          <div className="ficha-2">
            <label className="campo">Institución<input list="ficha-inst" value={f.institucion} onChange={e => fijar('institucion', e.target.value)} /><datalist id="ficha-inst">{instituciones.map(i => <option key={i} value={i} />)}</datalist></label>
            <label className="campo">Asignatura<select value={f.asignatura_id} onChange={e => fijar('asignatura_id', e.target.value)}><option value="">— Sin asignatura —</option>{asig.map(a => <option key={a.id} value={a.id}>{a.nombre}</option>)}</select></label>
          </div>
          <label className="campo">Profesor(es)<input value={f.profesores} onChange={e => fijar('profesores', e.target.value)} placeholder="Ej.: Tomás Rada, Octavio Ruiz" /></label>
          <div className="campo" id="ficha-estado">Estado</div>
          <div className="seg" role="group" aria-labelledby="ficha-estado">{ESTADOS.map(s => <button type="button" key={s} className={f.estado === s ? 'on' : ''} aria-pressed={f.estado === s} onClick={() => fijar('estado', s)}>{s[0].toUpperCase() + s.slice(1)}</button>)}</div>
          <p className="sub-n ficha-ayuda">{AYUDA_ESTADO[f.estado]}{f.asignatura_id && asig.find(a => String(a.id) === String(f.asignatura_id))?.nombre === 'Colegio invitado' ? ' Como es colegio invitado, no recibe evaluador.' : ''}</p>
        </fieldset>

        <fieldset>
          <legend>2 · Dónde está</legend>
          <div className="lugares" role="radiogroup" aria-label="Lugar">
            {[['banca', 'Sin mesa por ahora'], ['plano', 'Puesto del coliseo'], ...SALAS.map(s => [s.id, s.nombre])].map(([k, txt]) => (
              <label key={k} className={'lugar-op' + (lugar === k ? ' on' : '')}><input type="radio" name="lugar" checked={lugar === k} onChange={() => setLugar(k)} />{txt}</label>
            ))}
          </div>
          {lugar === 'plano' && (
            <label className="campo">Puesto libre<select value={puesto} onChange={e => setPuesto(e.target.value)}>
              <option value="">— Elija un puesto ({libresPlano.length} libres) —</option>
              {libresPlano.map(m => <option key={m} value={m}>{lugarVisible(m)}{m === proyecto?.mesa ? " (actual)" : ""}</option>)}
            </select></label>
          )}
          <p className="sub-n ficha-ayuda">{destino == null ? (lugar === 'plano' ? 'Elija uno de los puestos libres de la lista.' : 'Ese lugar no tiene números libres.')
            : lugar === 'banca' ? 'Queda en «Por ubicar»; luego se le pone mesa desde aquí o desde el Mapa.'
            : `Quedará en: ${lugarVisible(destino)}${lugar !== 'plano' ? ` · número ${destino} (${destino === proyecto?.mesa ? 'el actual' : 'automático, el siguiente libre'})` : ''}.`}</p>
        </fieldset>

        <details className="ficha-mas">
          <summary>3 · Más datos (opcional)</summary>
          <div className="ficha-2">
            <label className="campo">NRC<input value={f.nrc} onChange={e => fijar('nrc', e.target.value)} placeholder="Ej.: 2093, 2095" /></label>
            <label className="campo">Área<select value={f.area} onChange={e => fijar('area', e.target.value)}><option value="">—</option>{AREAS.map(a => <option key={a}>{a}</option>)}</select></label>
            <label className="campo">Categoría<select value={f.categoria} onChange={e => fijar('categoria', e.target.value)}><option value="">—</option>{CATEGORIAS.map(a => <option key={a}>{a}</option>)}</select></label>
            <label className="campo">Modalidad<select value={f.modalidad} onChange={e => fijar('modalidad', e.target.value)}><option value="">—</option><option>A</option><option>B</option></select></label>
          </div>
          <label className="campo">Video (enlace de YouTube o Drive)<input value={f.video_url} onChange={e => fijar('video_url', e.target.value)} placeholder="https://…" /></label>
          <label className="campo">Requisitos del puesto<input value={f.requisitos} onChange={e => fijar('requisitos', e.target.value)} placeholder="Ej.: computador, toma eléctrica, puesto grande" /></label>
          <p className="sub-n ficha-ayuda">La foto se sube desde la lista, con el botón «Subir foto» de cada proyecto.</p>
        </details>

        {error && <p className="msg mal" role="alert">{error}</p>}
        <footer className="ficha-pie">
          <button type="button" className="btn-c sec" onClick={alCerrar}>Cancelar</button>
          <button className="btn-c" disabled={guardando || faltaTitulo || faltaPuesto || destino == null}>{guardando ? 'Guardando…' : nuevo ? 'Crear proyecto' : 'Guardar cambios'}</button>
        </footer>
        {(faltaTitulo || faltaPuesto) && <p className="sub-n" style={{ textAlign: 'right', marginTop: 6 }}>{faltaTitulo ? 'Falta el título.' : 'Falta elegir el puesto.'}</p>}
      </form>
    </div>
  )
}
