import { useMemo, useState } from 'react'
import { supabase } from '@shared/lib/supabase.js'
import { lugarVisible, mesaVisible, porUbicar } from '@shared/lib/mapa.js'
import { Paginador, usePaginas } from '../paginas.jsx'
import { motivo, norm } from '../util.js'
import { LABORATORIOS, labDe, esPropio, proponer, apoyoEn, metaLab } from './Asignacion.jsx'

// Ajustes después del reparto: agregar o quitar evaluadores de un proyecto sin tocar a los demás, y «Completar los
// que faltan» (propone solo lo nuevo, se puede editar y se guarda al confirmar). Las parejas con evaluación hecha no
// se pueden quitar. Un proyecto sin mesa no se asigna; si ya tenía evaluadores, queda «en pausa» (el jurado no lo ve).
const clave = (p, e) => p + ':' + e

export default function AjusteManual({ proyectos, todos, evaluadores, actuales, hechas, k, excluir, recargar, setMsg }) {
  const [buscar, setBuscar] = useState('')
  const [filtro, setFiltro] = useState('incompletos')
  const [quitando, setQuitando] = useState(null)        // clave de la pareja a confirmar
  const [trabajando, setTrabajando] = useState(false)
  const [propuesta, setPropuesta] = useState(null)      // [{ proyecto_id, evaluador_id }] solo nuevas

  const porProyecto = useMemo(() => {
    const m = {}
    for (const a of actuales) (m[a.proyecto_id] ??= []).push(a.evaluador_id)
    return m
  }, [actuales])
  const carga = useMemo(() => {
    const c = Object.fromEntries(evaluadores.map(e => [e.id, 0]))
    for (const a of actuales) if (a.evaluador_id in c) c[a.evaluador_id]++
    return c
  }, [actuales, evaluadores])
  const evPorId = useMemo(() => Object.fromEntries(evaluadores.map(e => [e.id, e])), [evaluadores])
  // Proyectos de cada laboratorio que ya tiene cada profesor de apoyo
  const enLab = useMemo(() => {
    const labDeId = Object.fromEntries((todos ?? proyectos).map(p => [p.id, labDe(p)]))
    const c = {}
    for (const a of actuales) { const l = labDeId[a.proyecto_id]; if (l) (c[a.evaluador_id] ??= {})[l] = (c[a.evaluador_id]?.[l] ?? 0) + 1 }
    return c
  }, [actuales, todos, proyectos])
  // Cuántos debe tener: los de laboratorio, sus asistentes (normalmente 1); el resto, k
  const meta = p => { const lab = labDe(p); return lab ? metaLab(lab, evaluadores, k) : k }
  // Por qué no conviene este evaluador para este proyecto (null = cumple todo)
  const regla = (p, e, cargaExtra = 0) => {
    const lab = labDe(p)
    if (lab && e.laboratorio !== lab && !apoyoEn(e, lab)) return `no es el asistente del ${LABORATORIOS[lab]}`
    if (lab && e.laboratorio !== lab && (enLab[e.id]?.[lab] ?? 0) + Math.min(cargaExtra, 0) >= apoyoEn(e, lab)) return `ya tiene sus ${apoyoEn(e, lab)} del ${LABORATORIOS[lab]}`
    if (!lab && e.laboratorio) return 'es asistente de laboratorio'
    if (excluir && esPropio(p, e)) return 'es su estudiante'
    if (e.cupo != null && carga[e.id] + cargaExtra >= e.cupo) return `ya tiene su cupo (${e.cupo})`
    return null
  }

  const lista = useMemo(() => {
    const q = norm(buscar)
    return proyectos.filter(p => {
      const n = (porProyecto[p.id] ?? []).length
      if (filtro === 'sin' && n > 0) return false
      if (filtro === 'incompletos' && n >= meta(p)) return false
      return !q || String(p.mesa) === q || norm(p.titulo).includes(q) || (porProyecto[p.id] ?? []).some(id => norm(evPorId[id]?.nombre).includes(q))
    })
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [proyectos, porProyecto, filtro, buscar, k, evaluadores])
  const pags = usePaginas(lista, [filtro, buscar])
  const enPausa = todos.filter(p => porUbicar(p.mesa) && porProyecto[p.id]?.length)
  const incompletos = proyectos.filter(p => (porProyecto[p.id] ?? []).length < meta(p)).length

  const agregar = async (p, idEv) => {
    if (!idEv) return
    setTrabajando(true)
    const { error } = await supabase.from('asignaciones').insert({ proyecto_id: p.id, evaluador_id: Number(idEv) })
    setTrabajando(false)
    setMsg(error ? ['mal', 'No se pudo asignar. ' + motivo(error)] : ['ok', `${evPorId[idEv]?.nombre} ahora evalúa «${p.titulo}». No cambió nada más.`])
    recargar()
  }
  const quitar = async (p, idEv) => {
    if (quitando !== clave(p.id, idEv)) { setQuitando(clave(p.id, idEv)); return }
    setQuitando(null); setTrabajando(true)
    const { error } = await supabase.from('asignaciones').delete().match({ proyecto_id: p.id, evaluador_id: idEv })
    setTrabajando(false)
    setMsg(error ? ['mal', 'No se pudo quitar. ' + motivo(error)] : ['ok', `${evPorId[idEv]?.nombre} ya no evalúa «${p.titulo}».`])
    recargar()
  }

  // «Completar los que faltan»: el reparto parte de TODO lo asignado (nada se mueve) y solo agrega lo que falta
  const proponerFaltantes = () => {
    const prop = proponer({ proyectos, evaluadores, fijas: actuales, k, excluirPropios: excluir })
    const ya = new Set(actuales.map(a => clave(a.proyecto_id, a.evaluador_id)))
    setPropuesta(prop.pares.filter(x => !ya.has(clave(x.proyecto_id, x.evaluador_id))))
  }
  const guardarPropuesta = async () => {
    const filas = propuesta.filter(x => x.evaluador_id)
    if (!filas.length) { setPropuesta(null); return }
    setTrabajando(true)
    const { error } = await supabase.from('asignaciones').upsert(filas, { onConflict: 'proyecto_id,evaluador_id', ignoreDuplicates: true })
    setTrabajando(false)
    if (error) { setMsg(['mal', 'No se guardó. ' + motivo(error)]); return }
    setMsg(['ok', `Se agregaron ${filas.length} asignaciones. Las que ya existían no cambiaron.`]); setPropuesta(null); recargar()
  }
  const pPorId = useMemo(() => Object.fromEntries(proyectos.map(p => [p.id, p])), [proyectos])

  const opciones = (p, excluidos, cargaExtra) => evaluadores.filter(e => !excluidos.includes(e.id))
    .map(e => ({ e, r: regla(p, e, cargaExtra?.[e.id] ?? 0) }))
    .sort((a, b) => (a.r ? 1 : 0) - (b.r ? 1 : 0) || carga[a.e.id] - carga[b.e.id] || a.e.nombre.localeCompare(b.e.nombre))
  const textoOpcion = ({ e, r }) => `${e.nombre} · ${carga[e.id]}${e.cupo != null ? '/' + e.cupo : ''} mesas${r ? ' · ⚠ ' + r : ''}`

  return (<>
    <div className="panel">
      <h2>Completar los que faltan</h2>
      <p>Propone evaluadores solo para los proyectos que tienen menos de {k} (los de laboratorio, su asistente). <b>No cambia ninguna asignación que ya exista.</b> Antes de guardar puede revisar y cambiar cada sugerencia.</p>
      <div className="fila">
        <button className="btn-c" disabled={trabajando || !incompletos} onClick={proponerFaltantes}>{incompletos ? `Proponer para ${incompletos} ${incompletos === 1 ? 'proyecto' : 'proyectos'}` : 'Todos están completos'}</button>
        {propuesta && <button className="btn-c sec" onClick={() => setPropuesta(null)}>Descartar propuesta</button>}
      </div>
      {propuesta && (propuesta.length === 0
        ? <p className="msg info" style={{ marginTop: 12 }}>No hay a quién proponer: faltan evaluadores con cupo que cumplan las reglas. Asígnelos a mano abajo.</p>
        : <>
          <div className="tabla-c" style={{ marginTop: 14 }}><table>
            <thead><tr><th>Mesa</th><th>Proyecto</th><th>Evaluador propuesto</th><th><span className="sr">Quitar</span></th></tr></thead>
            <tbody>{propuesta.map((x, i) => {
              const p = pPorId[x.proyecto_id]
              const otros = [...(porProyecto[x.proyecto_id] ?? []), ...propuesta.filter((y, j) => j !== i && y.proyecto_id === x.proyecto_id).map(y => y.evaluador_id)]
              return (
                <tr key={i}><td><span className="mesa-c dato">{mesaVisible(p.mesa)}</span></td><td>{p.titulo}</td>
                  <td><select className="sel-ev" value={x.evaluador_id ?? ''} onChange={e => setPropuesta(ps => ps.map((y, j) => j === i ? { ...y, evaluador_id: Number(e.target.value) || null } : y))}>
                    <option value="">— Nadie —</option>
                    {opciones(p, otros).map(o => <option key={o.e.id} value={o.e.id}>{textoOpcion(o)}</option>)}
                  </select></td>
                  <td><button className="btn-c peq sec" onClick={() => setPropuesta(ps => ps.filter((_, j) => j !== i))}>Quitar</button></td></tr>
              )
            })}</tbody>
          </table></div>
          <div className="fila" style={{ marginTop: 12 }}>
            <button className="btn-c" disabled={trabajando || !propuesta.some(x => x.evaluador_id)} onClick={guardarPropuesta}>{trabajando ? 'Guardando…' : `Confirmar y guardar ${propuesta.filter(x => x.evaluador_id).length} asignaciones nuevas`}</button>
          </div>
        </>)}
    </div>

    <div className="panel" id="ajuste-lista">
      <h2>Evaluadores por proyecto</h2>
      <p>Agregue o quite evaluadores de un proyecto: no cambia nada más. Si alguien no cumple una regla, la lista lo marca con ⚠ y dice por qué (igual se puede elegir). Los que ya calificaron no se pueden quitar.</p>
      <div className="fila" style={{ gap: 10, marginBottom: 12, alignItems: 'flex-end' }}>
        <label className="campo" style={{ flex: 1, minWidth: 220 }}>Buscar<input type="search" value={buscar} onChange={e => setBuscar(e.target.value)} placeholder="Título, mesa o evaluador" /></label>
        <div className="seg" role="group" aria-label="Mostrar">{[['incompletos', `Incompletos (${incompletos})`], ['sin', 'Sin ninguno'], ['todos', 'Todos']].map(([kk, t]) => <button key={kk} className={filtro === kk ? 'on' : ''} aria-pressed={filtro === kk} onClick={() => setFiltro(kk)}>{t}</button>)}</div>
      </div>
      {lista.length === 0 ? <div className="vacio-c">{filtro === 'incompletos' ? 'Todos los proyectos tienen sus evaluadores completos.' : 'Ningún proyecto cumple el filtro.'}</div> : (
        <div className="tabla-c"><table>
          <thead><tr><th>Mesa</th><th>Proyecto</th><th>Evaluadores</th><th>Agregar</th></tr></thead>
          <tbody>{pags.visibles.map(p => {
            const evs = porProyecto[p.id] ?? []
            return (
              <tr key={p.id}>
                <td><span className="mesa-c dato">{mesaVisible(p.mesa)}</span></td>
                <td><b>{p.titulo}</b><br /><span className="sub-n">{lugarVisible(p.mesa)} · {evs.length}/{meta(p)}</span></td>
                <td><div className="evs">{evs.length === 0 && <span className="chip mal">Sin evaluador</span>}
                  {evs.map(id => {
                    const hecha = hechas.has(clave(p.id, id)), r = evPorId[id] && regla(p, evPorId[id], -1)
                    return (
                      <span key={id} className={'ev-chip' + (r ? ' aviso' : '')} title={r ? '⚠ ' + r : ''}>
                        {evPorId[id]?.nombre ?? 'Evaluador inactivo'}{r && ' ⚠'}
                        {hecha ? <small> · calificó</small>
                          : <button disabled={trabajando} className={quitando === clave(p.id, id) ? 'confirma' : ''} aria-label={'Quitar a ' + (evPorId[id]?.nombre ?? '')} onClick={() => quitar(p, id)} onBlur={() => setQuitando(null)}>{quitando === clave(p.id, id) ? '¿Quitar?' : '×'}</button>}
                      </span>
                    )
                  })}</div></td>
                <td><select className="sel-ev" value="" disabled={trabajando} onChange={e => agregar(p, e.target.value)} aria-label={'Agregar evaluador a ' + p.titulo}>
                  <option value="">+ Agregar evaluador…</option>
                  {opciones(p, evs).map(o => <option key={o.e.id} value={o.e.id}>{textoOpcion(o)}</option>)}
                </select></td>
              </tr>
            )
          })}</tbody>
        </table></div>
      )}
      <Paginador p={pags} ancla="ajuste-lista" nombre="proyectos" />
    </div>

    {enPausa.length > 0 && <div className="panel">
      <h2>En pausa (sin mesa)</h2>
      <p>Tienen evaluadores, pero no tienen mesa: el jurado no los ve. Cuando se les ponga mesa en el Mapa, vuelven a aparecer con los mismos evaluadores.</p>
      <ul className="lista-ubicar">{enPausa.map(p => <li key={p.id}><span>{p.titulo}</span><span className="sub-n">{porProyecto[p.id].map(id => evPorId[id]?.nombre ?? '¿?').join(' · ')}</span></li>)}</ul>
    </div>}
  </>)
}
