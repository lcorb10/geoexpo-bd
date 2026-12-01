import { useEffect, useMemo, useState } from 'react'
import { supabase } from '@shared/lib/supabase.js'
import { motivo, primerError } from '../util.js'
import { Paginador, Pestanas, usePaginas } from '../paginas.jsx'

const horaCorta = h => h?.toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit', second: '2-digit' })

// Seguimiento en vivo: se actualiza cada 20 s. Primero el resumen, luego lo que requiere atención.
// Si se cae la conexión se conservan las últimas cifras y se avisa desde cuándo no se actualizan.
export default function Resumen({ ir }) {
  const [d, setD] = useState(null)
  const [hora, setHora] = useState(null)
  const [error, setError] = useState(null)
  const [intento, setIntento] = useState(0)

  useEffect(() => {
    let vivo = true
    const cargar = async () => {
      let r, a, cfg
      try {
        [r, a, cfg] = await Promise.all([
          supabase.from('resultados').select('*').order('mesa'),
          supabase.from('avance_evaluadores').select('*').order('nombre'),
          supabase.from('rubrica').select('config').eq('id', 1).maybeSingle(),
        ])
      } catch (e) { if (vivo) setError(motivo(e)); return }
      if (!vivo) return
      const err = primerError(r, a)
      if (err) { setError(motivo(err)); return }
      setError(null)
      setD({ proyectos: r.data ?? [], evaluadores: a.data ?? [], minimo: cfg.data?.config?.minimo_evaluaciones ?? 2 })
      setHora(new Date())
    }
    cargar(); const id = setInterval(cargar, 20000)
    return () => { vivo = false; clearInterval(id) }
  }, [intento])

  const cab = (
    <header className="cm-cab">
      <div><span className="etq">Seguimiento en vivo</span><h1 className="grito">Resumen</h1></div>
      <span className="sub-n">{hora ? `Actualizado ${horaCorta(hora)} · cada 20 s` : error ? '' : 'Cargando…'}</span>
    </header>
  )
  const aviso = error && (
    <div className="msg mal fila" role="alert" style={{ justifyContent: 'space-between' }}>
      <span>{d ? `Sin datos nuevos desde las ${horaCorta(hora)}: las cifras pueden no estar al día. ` : ''}{error}</span>
      <button className="btn-c peq sec" onClick={() => setIntento(n => n + 1)}>Reintentar</button>
    </div>
  )
  const rezagadosTodo = useMemo(() => !d ? [] : d.proyectos.filter(p => p.evaluaciones < d.minimo).sort((a, b) => a.evaluaciones - b.evaluaciones || a.mesa - b.mesa), [d])
  const pags = usePaginas(rezagadosTodo, [rezagadosTodo.length])
  if (!d) return <>{cab}{aviso}</>
  const { proyectos, evaluadores, minimo } = d
  const asignadas = evaluadores.reduce((s, e) => s + e.asignadas, 0)
  const hechas = evaluadores.reduce((s, e) => s + e.hechas, 0)
  const dist = [0, 1, 2, 3].map(k => proyectos.filter(p => k < 3 ? p.evaluaciones === k : p.evaluaciones >= 3).length)
  const sinAsignar = proyectos.filter(p => p.asignados === 0).length
  const rezagados = rezagadosTodo
  const total = proyectos.length || 1
  const colores = ['#FBE1E4', '#FFF1D6', '#E8D9C4', '#7A1A2C']

  return (<>
    {cab}
    {aviso}

    <div className="kpis">
      <div className="kpi"><b className="dato">{asignadas ? Math.round(hechas / asignadas * 100) + ' %' : '—'}</b><span>{asignadas ? `avance: ${hechas} de ${asignadas} evaluaciones` : 'avance: aún no hay mesas asignadas'}</span></div>
      <div className="kpi"><b className="dato">{proyectos.length}</b><span>proyectos registrados</span></div>
      <div className="kpi"><b className="dato">{evaluadores.filter(e => e.activo).length}</b><span>evaluadores activos</span></div>
      <div className={'kpi' + (rezagados.length ? ' alerta' : '')}><b className="dato">{rezagados.length}</b><span>proyectos con menos de {minimo} evaluaciones</span></div>
      {sinAsignar > 0 && <div className="kpi alerta"><b className="dato">{sinAsignar}</b><span>proyectos sin evaluadores asignados</span></div>}
    </div>

    {proyectos.length === 0 ? (
      <div className="panel"><div className="vacio-c">
        <p>Aún no hay proyectos. Empieza por cargar la lista y crear a los evaluadores.</p>
        <div className="fila" style={{ justifyContent: 'center', marginTop: 14 }}>
          <button className="btn-c" onClick={() => ir('proyectos')}>Cargar proyectos</button>
          <button className="btn-c sec" onClick={() => ir('evaluadores')}>Crear evaluadores</button>
        </div>
      </div></div>
    ) : (<>
      <div className="panel">
        <h2>Evaluaciones por proyecto</h2>
        <p>Desde {minimo} evaluaciones el proyecto entra a la clasificación.</p>
        <div className="barra-dist" role="img" aria-label={`0 evaluaciones: ${dist[0]}; 1: ${dist[1]}; 2: ${dist[2]}; 3 o más: ${dist[3]}`}>
          {dist.map((n, k) => n > 0 && <div key={k} style={{ width: n / total * 100 + '%', background: colores[k], color: k === 3 ? '#fff' : 'var(--vino)' }}>{n}</div>)}
        </div>
        <div className="ley">{['0 evaluaciones', '1', '2', '3 o más'].map((t, k) => <span key={k}><i style={{ background: colores[k] }} />{t}</span>)}</div>
      </div>

      <div className="dos">
        <div className="panel" id="rezagados">
          <h2>Requieren atención</h2>
          <p>Ordenados por prioridad: primero los que no tienen ninguna evaluación.</p>
          {rezagados.length === 0 ? <p className="msg ok">Todos los proyectos tienen al menos {minimo} evaluaciones.</p> : (
            <div className="tabla-c"><table>
              <thead><tr><th>Mesa</th><th>Proyecto</th><th>Zona</th><th className="n">Recibidas</th><th className="n">Asignados</th></tr></thead>
              <tbody>{pags.visibles.map(p => (
                <tr key={p.proyecto_id}>
                  <td><span className="mesa-c dato">{p.mesa}</span></td>
                  <td>{p.titulo}</td><td>{p.zona_id ?? '—'}</td>
                  <td className="n">{p.evaluaciones === 0 ? <span className="chip mal">0</span> : <span className="chip aviso">{p.evaluaciones}</span>}</td>
                  <td className="n">{p.asignados}</td>
                </tr>))}</tbody>
            </table></div>
          )}
          <Paginador p={pags} ancla="rezagados" nombre="proyectos" />
        </div>
        <div className="panel">
          <h2>Por evaluador</h2>
          <p>Quién va atrasado, para redistribuir mesas.</p>
          <div className="tabla-c"><table>
            <thead><tr><th>Evaluador</th><th>Avance</th><th className="n">Última</th></tr></thead>
            <tbody>{evaluadores.map(e => (
              <tr key={e.evaluador_id} className={e.activo ? '' : 'atenua'}>
                <td>{e.nombre}</td>
                <td><span className="carga"><i><b style={{ width: e.asignadas ? e.hechas / e.asignadas * 100 + '%' : 0 }} /></i><span className="dato">{e.hechas}/{e.asignadas}</span></span></td>
                <td className="n">{e.ultima ? new Date(e.ultima).toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' }) : '—'}</td>
              </tr>))}</tbody>
          </table></div>
        </div>
      </div>
    </>)}
  </>)
}
