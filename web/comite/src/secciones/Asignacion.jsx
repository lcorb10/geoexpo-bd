import { useEffect, useMemo, useState } from 'react'
import { supabase } from '@shared/lib/supabase.js'
import { porUbicar, salaDeMesa } from '@shared/lib/mapa.js'
import { Paginador, Pestanas, usePaginas } from '../paginas.jsx'
import { motivo, primerError, parsearNRCs, norm, SIN_EVALUAR } from '../util.js'
import AjusteManual from './AjusteManual.jsx'

// Reparto: primero los proyectos con menos candidatos posibles; a cada uno, los evaluadores con menos
// carga respecto a su cupo; en empate, quien ya tiene mesas en esa zona (camina menos). Nadie pasa de su cupo
// (vacío = sin límite) y quien no llega a su mínimo va primero. Las parejas con evaluación hecha no se tocan.
// Laboratorios: cada proyecto lo evalúa el asistente de ese laboratorio (evaluadores.laboratorio) o un profesor
// que lo apoya (evaluadores.apoyo_lab, hasta N proyectos de ese laboratorio; va primero para descargar al asistente).
// Los asistentes no reciben mesas del coliseo. Con un asistente por laboratorio, esos proyectos llevan 1 evaluador.
export const LABORATORIOS = { LM: 'Laboratorio de Mecánica', LC: 'Laboratorio de Calor y Ondas', LE: 'Laboratorio de Electricidad' }
export const labDe = p => { const s = salaDeMesa(p.mesa)?.id; return s in LABORATORIOS ? s : null }
export const apoyoEn = (e, lab) => (!e.laboratorio && e.apoyo_lab?.[lab]) || 0
export const metaLab = (lab, evaluadores, k) => Math.max(1, Math.min(k, evaluadores.filter(e => e.laboratorio === lab).length))
// ¿El texto de profesores del proyecto nombra a este evaluador? Primer nombre + algún apellido (sus 4 primeras letras)
export function loNombra(profesores, nombre) {
  const palabras = norm(profesores).split(/[^a-zñ]+/).filter(Boolean)
  const [primero, ...resto] = norm(nombre).replace(/\(.*?\)/g, '').split(/[^a-zñ]+/).filter(Boolean)
  if (!primero || !palabras.includes(primero)) return false
  return resto.filter(r => r.length >= 4).some(r => palabras.some(w => w.startsWith(r.slice(0, 4))))
}
// Propio = el proyecto es de un NRC que dicta el profesor, o lo nombra en «profesores» (nombre + un apellido,
// así «Juan C. Ortiz» o «Alvaro Gonzales» también cuentan); si no trae ni NRC ni profesores, se usa la asignatura
// como respaldo (un proyecto puede tener varios NRC: basta con que el profesor dicte uno)
export const esPropio = (p, e) =>
  (p.nrc && parsearNRCs(p.nrc).some(n => (e.nrcs ?? []).includes(n))) ||
  (p.profesores && loNombra(p.profesores, e.nombre)) ||
  (!p.nrc && !p.profesores && !!(p.asignatura_id && (e.asignaturas ?? []).includes(p.asignatura_id)))
export function proponer({ proyectos, evaluadores, fijas, k, excluirPropios }) {
  const carga = Object.fromEntries(evaluadores.map(e => [e.id, 0]))
  const zonasDe = Object.fromEntries(evaluadores.map(e => [e.id, {}]))
  const porProyecto = {}
  for (const f of fijas) {
    (porProyecto[f.proyecto_id] ??= []).push(f.evaluador_id)
    if (f.evaluador_id in carga) carga[f.evaluador_id]++
  }
  const zonaDe = Object.fromEntries(proyectos.map(p => [p.id, p.zona_id]))
  for (const f of fijas) if (zonasDe[f.evaluador_id]) zonasDe[f.evaluador_id][zonaDe[f.proyecto_id]] = (zonasDe[f.evaluador_id][zonaDe[f.proyecto_id]] ?? 0) + 1
  // Proyectos de cada laboratorio que ya tiene cada profesor de apoyo
  const enLab = Object.fromEntries(evaluadores.map(e => [e.id, {}]))
  const labDeId = Object.fromEntries(proyectos.map(p => [p.id, labDe(p)]))
  for (const f of fijas) { const l = labDeId[f.proyecto_id]; if (l && enLab[f.evaluador_id]) enLab[f.evaluador_id][l] = (enLab[f.evaluador_id][l] ?? 0) + 1 }
  const elegibles = p => {
    const lab = labDe(p)
    return lab ? evaluadores.filter(e => e.laboratorio === lab || (apoyoEn(e, lab) && !(excluirPropios && esPropio(p, e))))
      : evaluadores.filter(e => !e.laboratorio && !(excluirPropios && esPropio(p, e)))
  }
  const cuantos = p => labDe(p) ? metaLab(labDe(p), evaluadores, k) : k
  const orden = [...proyectos].sort((a, b) => elegibles(a).length - elegibles(b).length || a.mesa - b.mesa)
  // Sin cupo cuenta como el cupo promedio de los demás, para que la proporción sea comparable
  const conCupo = evaluadores.filter(e => e.cupo != null)
  const cupoMedio = conCupo.length ? Math.max(1, conCupo.reduce((s, e) => s + e.cupo, 0) / conCupo.length) : 1
  const uso = e => carga[e.id] / (e.cupo ?? cupoMedio)
  const hayCupo = (e, lab) => (e.cupo == null || carga[e.id] < e.cupo) && (!lab || e.laboratorio === lab || (enLab[e.id][lab] ?? 0) < apoyoEn(e, lab))
  const bajoMinimo = e => e.minimo != null && carga[e.id] < e.minimo ? 1 : 0
  const conflictos = []
  for (const p of orden) {
    const ya = porProyecto[p.id] ??= []
    const lab = labDe(p)
    const cands = elegibles(p).filter(e => !ya.includes(e.id))
      .map(e => ({ e, azar: Math.random(), apoyo: lab && e.laboratorio !== lab ? 1 : 0 }))
      .sort((a, b) => b.apoyo - a.apoyo || bajoMinimo(b.e) - bajoMinimo(a.e) || uso(a.e) - uso(b.e) || carga[a.e.id] - carga[b.e.id] || (zonasDe[b.e.id][p.zona_id] ?? 0) - (zonasDe[a.e.id][p.zona_id] ?? 0) || a.azar - b.azar)
    const meta = cuantos(p)
    while (ya.length < meta && cands.length) {
      const { e } = cands.shift()
      if (!hayCupo(e, lab)) continue
      ya.push(e.id); carga[e.id]++; zonasDe[e.id][p.zona_id] = (zonasDe[e.id][p.zona_id] ?? 0) + 1
      if (lab) enLab[e.id][lab] = (enLab[e.id][lab] ?? 0) + 1
    }
    if (ya.length < meta) conflictos.push({ p, tiene: ya.length, lab: labDe(p) })
  }
  const pares = Object.entries(porProyecto).flatMap(([pid, evs]) => evs.map(eid => ({ proyecto_id: +pid, evaluador_id: eid })))
  return { pares, carga, conflictos, porProyecto, porLab: enLab }
}

export default function Asignacion({ ir }) {
  const [datos, setDatos] = useState(null)
  const [k, setK] = useState(2)
  const [excluir, setExcluir] = useState(true)
  const [prop, setProp] = useState(null)
  const [confirmar, setConfirmar] = useState(false)
  const [msg, setMsg] = useState(null)
  const [errorCarga, setErrorCarga] = useState(null)
  const [guardando, setGuardando] = useState(false)
  const [vista, setVista] = useState('previa')
  const [soloSin, setSoloSin] = useState(false)
  const [modo, setModo] = useState('reparto')      // reparto · ajustar

  const cargar = async () => {
    let p, e, a, ev
    try {
      [p, e, a, ev] = await Promise.all([
        supabase.from('proyectos').select('id, mesa, titulo, asignatura_id, zona_id, nrc, profesores, estado, asignaturas(nombre)').order('mesa'),
        supabase.from('evaluadores').select('id, nombre, asignaturas, nrcs, cupo, minimo, laboratorio, apoyo_lab').eq('activo', true).order('nombre'),
        supabase.from('asignaciones').select('*'),
        supabase.from('evaluaciones').select('proyecto_id, evaluador_id'),
      ])
    } catch (x) { setErrorCarga(motivo(x)); return }
    // Sin datos completos no se propone nada: un reparto con datos a medias podría borrar asignaciones buenas
    const err = primerError(p, e, a, ev)
    if (err) { setErrorCarga(motivo(err)); return }
    setErrorCarga(null)
    const hechas = new Set((ev.data ?? []).map(x => x.proyecto_id + ':' + x.evaluador_id))
    // Colegios invitados, proyectos no confirmados y los que no tienen lugar en la feria no se reparten
    const fuera = x => x.asignaturas?.nombre === SIN_EVALUAR || x.estado === 'no confirmado' || porUbicar(x.mesa)
    setDatos({ proyectos: (p.data ?? []).filter(x => !fuera(x)), todos: p.data ?? [], hechas, excluidos: (p.data ?? []).filter(fuera).length, evaluadores: e.data ?? [], actuales: a.data ?? [], fijas: (a.data ?? []).filter(x => hechas.has(x.proyecto_id + ':' + x.evaluador_id)) })
    setProp(null)
  }
  useEffect(() => { cargar() }, [])

  const nombre = useMemo(() => Object.fromEntries((datos?.evaluadores ?? []).map(e => [e.id, e.nombre])), [datos])
  const filasPrevia = useMemo(() => (datos?.proyectos ?? []).filter(p => !soloSin || (prop?.porProyecto[p.id] ?? []).length === 0), [datos, prop, soloSin])
  const pags = usePaginas(filasPrevia, [prop, soloSin])
  const cab = (extra) => (
    <header className="cm-cab">
      <div><span className="etq">Reparto de mesas</span><h1 className="grito">Asignación</h1></div>
      {extra}
    </header>
  )
  if (errorCarga) return <>{cab()}<div className="msg mal fila" role="alert" style={{ justifyContent: 'space-between' }}><span>No se pudieron leer los datos para repartir. {errorCarga}</span><button className="btn-c peq sec" onClick={cargar}>Reintentar</button></div></>
  if (!datos) return cab(<span className="sub-n">Cargando…</span>)
  const { proyectos, excluidos, evaluadores, actuales, fijas } = datos
  const deLab = proyectos.filter(labDe)
  const profes = evaluadores.filter(e => !e.laboratorio)
  const labsSinAsistente = Object.keys(LABORATORIOS).filter(l => deLab.some(p => labDe(p) === l) && !evaluadores.some(e => e.laboratorio === l))
  const enColiseo = proyectos.length - deLab.length
  const generar = () => { setConfirmar(false); setMsg(null); setProp(proponer({ proyectos, evaluadores, fijas, k, excluirPropios: excluir })) }
  const guardar = async () => {
    if (!confirmar) { setConfirmar(true); return }
    setGuardando(true); setConfirmar(false)
    const borrables = actuales.filter(a => !fijas.some(f => f.proyecto_id === a.proyecto_id && f.evaluador_id === a.evaluador_id))
    for (const b of borrables) {
      const { error } = await supabase.from('asignaciones').delete().match(b)
      if (error) { setGuardando(false); setMsg(['mal', 'Se detuvo a mitad del reemplazo. ' + motivo(error) + ' Vuelve a generar y guardar la propuesta.']); cargar(); return }
    }
    const nuevos = prop.pares.filter(p => !fijas.some(f => f.proyecto_id === p.proyecto_id && f.evaluador_id === p.evaluador_id))
    const { error } = await supabase.from('asignaciones').upsert(nuevos, { onConflict: 'proyecto_id,evaluador_id', ignoreDuplicates: true })
    setGuardando(false)
    if (error) { setMsg(['mal', 'No se pudo guardar la asignación. ' + motivo(error)]); cargar(); return }
    setMsg(['ok', `Asignación guardada: ${prop.pares.length} evaluaciones repartidas entre ${evaluadores.length} evaluadores. Ya la ven en su recorrido.`]); cargar()
  }
  const cargas = prop ? Object.values(prop.carga) : []
  const maxC = Math.max(1, ...cargas)

  return (<>
    {cab(<span className="sub-n">{proyectos.length} proyectos por evaluar{excluidos > 0 && ` (${excluidos} sin evaluador: colegios invitados, no confirmados o sin lugar)`} · {evaluadores.length} evaluadores activos · {actuales.length} asignaciones actuales</span>)}
    {msg && <p className={'msg ' + msg[0]} role="status">{msg[1]}</p>}

    <Pestanas etiqueta="Modo de asignación" actual={modo} alCambiar={m => { setModo(m); setMsg(null) }}
      opciones={[['reparto', 'Reparto automático'], ['ajustar', 'Ajustar a mano', actuales.length || null]]} />

    {modo === 'ajustar' && <AjusteManual proyectos={proyectos} todos={datos.todos} evaluadores={evaluadores} actuales={actuales}
      hechas={datos.hechas} k={k} excluir={excluir} recargar={cargar} setMsg={setMsg} />}

    {modo === 'reparto' && <>
    {actuales.length > 0 && <p className="msg info">Ya hay {actuales.length} asignaciones. Para agregar un proyecto nuevo o cambiar un evaluador sin tocar a los demás, use «Ajustar a mano». Guardar un reparto nuevo reemplaza todas las que aún no tienen evaluación.</p>}
    <div className="panel">
      <h2>Configuración</h2>
      <div className="fila" style={{ gap: 24, alignItems: 'flex-start', margin: '8px 0 16px' }}>
        <div><div className="campo" id="k-t" style={{ marginBottom: 6 }}>Evaluadores por proyecto</div>
          <div className="seg" role="group" aria-labelledby="k-t">{[1, 2, 3].map(n => <button key={n} className={k === n ? 'on' : ''} aria-pressed={k === n} onClick={() => { setK(n); setProp(null) }}>{n} {n === 1 ? 'evaluador' : 'evaluadores'}</button>)}</div></div>
        <label className="check"><input type="checkbox" checked={excluir} onChange={e => { setExcluir(e.target.checked); setProp(null) }} /><span>No evaluar a sus propios estudiantes <span className="sub-n">Por NRC o por el profesor que aparece en el proyecto; si no trae ninguno, por asignatura.</span></span></label>
      </div>
      <p>Con {k} por proyecto: <span className="dato">{enColiseo * k}</span> evaluaciones fuera de los laboratorios, unas <span className="dato">{profes.length ? Math.ceil(enColiseo * k / profes.length) : 0}</span> por profesor.
        {' '}Los <span className="dato">{deLab.length}</span> proyectos de laboratorio los evalúa su asistente o un profesor que apoya ese laboratorio (los asistentes no evalúan el coliseo). Los invitados no reciben evaluador.
        {fijas.length > 0 && <> Se conservan {fijas.length} asignaciones que ya tienen evaluación.</>}</p>
      {labsSinAsistente.length > 0 && <p className="msg info">Falta marcar el asistente de: {labsSinAsistente.map(l => LABORATORIOS[l]).join(', ')}. Se marca en Evaluadores → «Asistente de laboratorio».</p>}
      {evaluadores.some(e => e.cupo != null) && (() => {
        const sinCupo = evaluadores.filter(e => e.cupo == null).length
        const total = evaluadores.reduce((s, e) => s + (e.cupo ?? 0), 0)
        const falta = proyectos.length * k - total
        return <p>Suma de cupos: <span className="dato">{total}</span>{sinCupo > 0 ? ` (más ${sinCupo} sin límite)` : ''}.
          {!sinCupo && falta > 0 && <span className="chip mal" style={{ marginLeft: 8 }}>Faltan {falta} evaluaciones de cupo</span>}</p>
      })()}
      <div className="fila">
        <button className="btn-c" disabled={!proyectos.length || evaluadores.length < k} onClick={generar}>{prop ? 'Generar otra propuesta' : 'Generar propuesta'}</button>
        {prop && <button className={'btn-c ' + (confirmar ? 'peligro' : '')} disabled={guardando} onClick={guardar}>{guardando ? 'Guardando…' : confirmar ? `Reemplazar las ${actuales.length - fijas.length} asignaciones actuales · Confirmar` : 'Guardar esta asignación'}</button>}
      </div>
      {(evaluadores.length < k || !proyectos.length) && (
        <div className="msg info fila" style={{ justifyContent: 'space-between' }}>
          <span>{!proyectos.length ? 'Primero carga los proyectos de la feria.' : `Para repartir con ${k} por proyecto se necesitan al menos ${k} evaluadores activos (hay ${evaluadores.length}).`}</span>
          <button className="btn-c peq sec" onClick={() => ir(!proyectos.length ? 'proyectos' : 'evaluadores')}>{!proyectos.length ? 'Ir a Proyectos' : 'Ir a Evaluadores'}</button>
        </div>
      )}
    </div>

    {prop && (<>
      <Pestanas etiqueta="Resultado de la propuesta" actual={vista} alCambiar={setVista}
        opciones={[['previa', 'Vista previa', proyectos.length], ['carga', 'Carga por evaluador', evaluadores.length]]} />
      {vista === 'previa' && <div className="panel" id="vista-previa">
        <h2>Vista previa</h2>
        <label className="check" style={{ marginBottom: 10 }}><input type="checkbox" checked={soloSin} onChange={e => setSoloSin(e.target.checked)} /><span>Solo los que quedaron sin evaluadores</span></label>
        {prop.conflictos.some(c => !c.lab) && <p className="msg mal">{prop.conflictos.filter(c => !c.lab).length} proyectos quedan con menos de {k} evaluadores porque no hay suficientes profesores con cupo libre que no dicten su NRC o asignatura: {prop.conflictos.filter(c => !c.lab).map(c => 'mesa ' + c.p.mesa).join(', ')}.</p>}
        {prop.conflictos.some(c => c.lab) && <p className="msg mal">{prop.conflictos.filter(c => c.lab).length} proyectos de laboratorio quedan sin evaluador: falta su asistente o no le queda cupo.</p>}
        <div className="tabla-c"><table>
          <thead><tr><th>Mesa</th><th>Proyecto</th><th>Lugar</th><th>Evaluadores</th></tr></thead>
          <tbody>{pags.visibles.map(p => (
            <tr key={p.id}><td><span className="mesa-c dato">{p.mesa}</span></td><td>{p.titulo}</td><td>{labDe(p) ? LABORATORIOS[labDe(p)].replace('Laboratorio', 'Lab') : p.zona_id ?? '—'}</td>
              <td>{(prop.porProyecto[p.id] ?? []).map(id => nombre[id] ?? '¿?').join(' · ') || <span className="chip mal">Sin evaluadores</span>}</td></tr>
          ))}</tbody>
        </table></div>
        <Paginador p={pags} ancla="vista-previa" nombre="proyectos" />
      </div>}
      {vista === 'carga' && <div className="panel">
        <h2>Carga por evaluador</h2>
        <p>Diferencia entre el que más y el que menos: <span className="dato">{Math.max(...cargas) - Math.min(...cargas)}</span> mesas.</p>
        <table><thead><tr><th>Evaluador</th><th>Mesas asignadas</th></tr></thead><tbody>{evaluadores.map(e => (
          <tr key={e.id}><td>{e.nombre}{e.laboratorio && <><br /><span className="sub-n">Asistente · {LABORATORIOS[e.laboratorio].replace('Laboratorio', 'Lab')}</span></>}
            {!e.laboratorio && Object.keys(LABORATORIOS).some(l => apoyoEn(e, l)) && <><br /><span className="sub-n">Apoya · {Object.keys(LABORATORIOS).filter(l => apoyoEn(e, l)).map(l => `${LABORATORIOS[l].replace('Laboratorio de ', '')} ${prop.porLab?.[e.id]?.[l] ?? 0}/${apoyoEn(e, l)}`).join(' · ')}</span></>}
            {e.minimo != null && prop.carga[e.id] < e.minimo && <><br /><span className="chip mal">No llega a su mínimo ({e.minimo})</span></>}</td>
            <td style={{ width: '55%' }}><span className="carga"><i><b style={{ width: prop.carga[e.id] / maxC * 100 + '%' }} /></i><span className="dato">{prop.carga[e.id]}{e.cupo != null && ` / ${e.cupo}`}{e.minimo != null && ` (mín. ${e.minimo})`}</span></span></td></tr>
        ))}</tbody></table>
      </div>}
    </>)}
    </>}
  </>)
}
