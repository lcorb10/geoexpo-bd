import { useEffect, useState } from 'react'
import { supabase } from '@shared/lib/supabase.js'
import { RUBRICA_B } from '@shared/lib/rubrica.js'
import { motivo } from '../util.js'
import { Pestanas } from '../paginas.jsx'

// La rúbrica es configuración: el comité la ajusta aquí y la app del jurado la toma al instante.
// Modalidad B: cada criterio se califica de 1 a 5 y todos pesan lo mismo; aquí se editan los descriptores.
export default function Rubrica() {
  const [cfg, setCfg] = useState(null)
  const [anterior, setAnterior] = useState(false)     // la base todavía guarda la rúbrica de subítems sí/no
  const [hayEvaluaciones, setHay] = useState(false)
  const [msg, setMsg] = useState(null)
  const [error, setError] = useState(null)
  const [guardando, setGuardando] = useState(false)
  const [pestana, setPestana] = useState('reglas')

  const cargar = () => {
    supabase.from('rubrica').select('config').eq('id', 1).maybeSingle().then(({ data, error }) => {
      if (error) { setError(motivo(error)); return }
      setError(null)
      const c = data?.config
      const esEscala = c?.criterios?.every(x => Array.isArray(x.niveles))
      setAnterior(!esEscala)
      setCfg(esEscala ? c : { ...RUBRICA_B, minimo_evaluaciones: c?.minimo_evaluaciones ?? RUBRICA_B.minimo_evaluaciones })
    }, e => setError(motivo(e)))
    supabase.from('evaluaciones').select('id', { count: 'exact', head: true }).then(({ count }) => setHay((count ?? 0) > 0))
  }
  useEffect(cargar, [])

  const cab = boton => (
    <header className="cm-cab">
      <div><span className="etq">Criterios de evaluación</span><h1 className="grito">Rúbrica</h1></div>
      {boton}
    </header>
  )
  if (error) return <>{cab()}<div className="msg mal fila" role="alert" style={{ justifyContent: 'space-between' }}><span>No se pudo leer la rúbrica. {error}</span><button className="btn-c peq sec" onClick={cargar}>Reintentar</button></div></>
  if (!cfg) return <>{cab()}<p className="sub-n">Cargando…</p></>

  const peso = Math.round(100 / cfg.criterios.length * 10) / 10
  const vacios = cfg.criterios.some(c => !c.nombre.trim() || c.niveles.some(d => !d.trim()))
  const cambiar = (i, k, v) => setCfg(c => ({ ...c, criterios: c.criterios.map((x, j) => j === i ? { ...x, [k]: v } : x) }))
  const cambiarNivel = (i, n, v) => setCfg(c => ({ ...c, criterios: c.criterios.map((x, j) => j === i ? { ...x, niveles: x.niveles.map((t, m) => m === n ? v : t) } : x) }))
  const guardar = async () => {
    setGuardando(true)
    const limpio = { ...cfg, criterios: cfg.criterios.map(c => ({ ...c, nombre: c.nombre.trim(), niveles: c.niveles.map(d => d.trim()) })) }
    const { error } = await supabase.from('rubrica').update({ config: limpio, editada: new Date().toISOString() }).eq('id', 1)
    setGuardando(false)
    setMsg(error ? ['mal', 'No se pudo guardar la rúbrica. ' + motivo(error)] : ['ok', 'Rúbrica guardada. Los evaluadores la verán al abrir su próxima mesa.'])
  }
  const boton = <button className="btn-c" disabled={vacios || anterior || guardando} onClick={guardar}>{guardando ? 'Guardando…' : 'Guardar rúbrica'}</button>

  // Un solo aviso, el más importante primero: bloqueo > campos vacíos > evaluaciones ya registradas
  const aviso = anterior
    ? 'Esta es la rúbrica de la Modalidad B que usará el jurado. Todavía no se puede guardar: falta activarla en la base de datos (paso pendiente del equipo técnico).'
    : vacios ? 'Cada criterio necesita nombre y los 5 descriptores para poder guardar.'
    : hayEvaluaciones ? 'Ya hay evaluaciones registradas. Si cambias los descriptores ahora, las evaluaciones anteriores conservan su porcentaje original.'
    : null

  return (<>
    {cab(boton)}
    {msg && <p className={'msg ' + msg[0]} role="status">{msg[1]}</p>}
    {aviso && <p className="msg info">{aviso}</p>}

    <Pestanas etiqueta="Partes de la rúbrica" actual={pestana} alCambiar={setPestana}
      opciones={[['reglas', 'Reglas generales'], ...cfg.criterios.map(c => [c.id, `${c.id} · ${c.nombre}`])]} />

    {pestana === 'reglas' && <div className="panel">
      <h2>Reglas generales</h2>
      <div className="fila" style={{ gap: 24, alignItems: 'flex-end' }}>
        <label className="campo" style={{ width: 300 }}>Evaluaciones mínimas para clasificar<input type="number" min="1" max="5" value={cfg.minimo_evaluaciones ?? 2} onChange={e => setCfg(c => ({ ...c, minimo_evaluaciones: +e.target.value }))} /></label>
        <p>Cada criterio se califica de 1 a 5 y todos pesan lo mismo: <span className="dato">{peso} %</span> cada uno.<br /><span className="sub-n">Nota 1 → 0 % · 2 → 25 % · 3 → 50 % · 4 → 75 % · 5 → 100 % del criterio</span></p>
      </div>
    </div>}

    {cfg.criterios.map((c, i) => c.id === pestana && (
      <div key={c.id} className="panel">
        <div className="fila" style={{ gap: 16, alignItems: 'flex-end', marginBottom: 12 }}>
          <span className="crit-id">{c.id}</span>
          <label className="campo" style={{ flex: 1, minWidth: 200 }}>Criterio<input value={c.nombre} onChange={e => cambiar(i, 'nombre', e.target.value)} /></label>
          <span className="chip-dato dato" title="Todos los criterios pesan lo mismo">Peso {peso} %</span>
        </div>
        <div style={{ display: 'grid', gap: 8 }}>
          {c.niveles.map((d, n) => (
            <label key={n} className="campo">Nota {n + 1} · {n * 25} % del criterio<input value={d} onChange={e => cambiarNivel(i, n, e.target.value)} /></label>
          ))}
        </div>
      </div>
    ))}
    <div className="pie-guardar">{boton}</div>
  </>)
}
