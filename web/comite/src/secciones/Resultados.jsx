import { useEffect, useMemo, useState } from 'react'
import { pedir, leer, crear, cambiar as cambiarApi, poner, borrar as borrarApi } from '@shared/lib/api.js'
import { mesaVisible } from '@shared/lib/mapa.js'
import { Paginador, Pestanas, usePaginas } from '../paginas.jsx'
import { aCSV, descargar, pct, motivo, SIN_EVALUAR } from '../util.js'

// % de una evaluación = promedio de (nota − 1) ÷ 4, así que la nota promedio sale directo del %
export const notaDe = p => p == null ? null : 1 + 4 * Number(p) / 100
const nota = n => n == null ? '—' : n.toLocaleString('es-CO', { minimumFractionDigits: 1, maximumFractionDigits: 1 })
const ordinal = n => n == null ? '—' : n + '.º'
const PUESTOS = Array.from({ length: 10 }, (_, i) => i + 1)

// Clasifica con reglas explícitas y explicables. Solo entran proyectos elegibles (mínimo de evaluaciones).
// Con «Elijo yo» el resultado y el puesto los marca el comité (premios: proyecto_id → { resultado, puesto }).
// Por ranking o umbral, el puesto de un ganador es su lugar en el grupo.
export function clasificar(filas, { grupo, regla, umbralG, umbralR, nG, nR }, premios = new Map()) {
  const grupos = {}
  for (const f of filas) (grupos[grupo === 'general' ? 'General' : (f[grupo] ?? 'Sin ' + grupo)] ??= []).push(f)
  return Object.entries(grupos).sort(([a], [b]) => a.localeCompare(b, 'es')).map(([nombre, fs]) => {
    const orden = [...fs].sort((a, b) => (b.elegible - a.elegible) || ((b.promedio ?? -1) - (a.promedio ?? -1)) || (b.destacados - a.destacados) || a.mesa - b.mesa)
    let puesto = 0
    return [nombre, orden.map(f => {
      const marca = premios.get(f.proyecto_id)
      if (regla === 'manual') {
        if (f.elegible) puesto++
        return { ...f, puesto: f.elegible ? puesto : null, resultado: marca?.resultado ?? (f.elegible ? 'Sin elegir' : 'No elegible'), lugar: marca?.puesto ?? null }
      }
      if (!f.elegible) return { ...f, resultado: 'No elegible' }
      puesto++
      const p = Number(f.promedio)
      const resultado = regla === 'umbral'
        ? (p >= umbralG ? 'Ganador' : p >= umbralR ? 'Reconocimiento' : 'No aplica')
        : (puesto <= nG ? 'Ganador' : puesto <= nG + nR ? 'Reconocimiento' : 'No aplica')
      return { ...f, puesto, resultado, lugar: resultado === 'Ganador' ? puesto : null }
    })]
  })
}
const CHIP = { Ganador: 'oro', Reconocimiento: 'plata', 'No aplica': 'pend', 'Sin elegir': 'pend', 'No elegible': 'aviso' }

// Lista final: por grupo, ganadores por puesto (los que no tienen puesto al final) y luego reconocimientos por nota
export function listaFinal(tabla) {
  return tabla.map(([g, fs]) => [g,
    fs.filter(f => f.resultado === 'Ganador').sort((a, b) => (a.lugar ?? 99) - (b.lugar ?? 99) || (b.promedio ?? -1) - (a.promedio ?? -1)),
    fs.filter(f => f.resultado === 'Reconocimiento').sort((a, b) => (b.promedio ?? -1) - (a.promedio ?? -1)),
  ]).filter(([, gan, rec]) => gan.length || rec.length)
}

export default function Resultados() {
  const [filas, setFilas] = useState(null)
  const [criterios, setCriterios] = useState([])
  const [premios, setPremios] = useState(new Map())
  const [cfg, setCfg] = useState({ grupo: 'asignatura', regla: 'manual', umbralG: 85, umbralR: 65, nG: 2, nR: 3 })
  const [final, setFinal] = useState(false)
  const [error, setError] = useState(null)
  const [aviso, setAviso] = useState(null)
  const [calculando, setCalculando] = useState(false)
  const [grupoSel, setGrupoSel] = useState(null)
  const cargar = async () => {
    try {
      const [r, e, c, p, d] = await Promise.all([
        leer('/resultados'),
        leer('/evaluaciones'),
        leer('/rubrica'),
        leer('/premios'),
        leer('/proyectos'),
      ])
      const fallo = [r, e, c, p, d].find(x => x.error)
      if (fallo) { setError(motivo(fallo.error)); return }
      // Nota promedio de cada criterio (1–5), a partir de las respuestas de cada evaluación
      const suma = {}
      for (const ev of e.data ?? []) for (const [k, v] of Object.entries(ev.respuestas ?? {})) {
        if (typeof v !== 'number') continue
        const s = ((suma[ev.proyecto_id] ??= {})[k] ??= [0, 0]); s[0] += v; s[1]++
      }
      const datos = new Map((d.data ?? []).map(x => [x.id, x]))
      setError(null)
      setCriterios(c.data?.criterios ?? [])
      setPremios(new Map((p.data ?? []).map(x => [x.proyecto_id, { resultado: x.resultado, puesto: x.puesto }])))
      setFilas((r.data ?? []).filter(f => f.asignatura !== SIN_EVALUAR).map(f => ({
        ...f, nota: notaDe(f.promedio),
        integrantes: datos.get(f.proyecto_id)?.integrantes ?? '', profesores: datos.get(f.proyecto_id)?.profesores ?? '',
        porCriterio: Object.fromEntries(Object.entries(suma[f.proyecto_id] ?? {}).map(([k, [t, n]]) => [k, t / n])),
      })))
    } catch (e) { setError(motivo(e)) }
  }
  useEffect(() => { cargar() }, [])

  // marca = { resultado, puesto } o null para quitarla. El puesto solo aplica a «Ganador».
  const elegir = async (id, marca) => {
    const antes = premios
    if (marca && marca.resultado !== 'Ganador') marca = { ...marca, puesto: null }
    setPremios(m => { const n = new Map(m); marca ? n.set(id, marca) : n.delete(id); return n })
    const { error } = marca
      ? await poner(`/premios/${id}`, { resultado: marca.resultado, puesto: marca.puesto ?? null })
      : await borrarApi(`/premios/${id}`)
    if (error) { setPremios(antes); setError('No se guardó la elección. ' + motivo(error)) }
  }

  const tabla = useMemo(() => filas ? clasificar(filas, cfg, premios) : [], [filas, cfg, premios])
  const lista = useMemo(() => listaFinal(tabla), [tabla])
  const grupoActual = tabla.find(([g]) => g === grupoSel) ?? tabla[0]
  const pags = usePaginas(grupoActual?.[1] ?? [], [grupoActual?.[0], cfg.grupo])
  const todos = tabla.flatMap(([g, fs]) => fs.map(f => ({ ...f, grupo: g })))
  const cuenta = r => todos.filter(f => f.resultado === r).length
  const set = (k, v) => setCfg(c => ({ ...c, [k]: v }))
  const manual = cfg.regla === 'manual'
  const coma = n => n == null ? '' : String(Math.round(n * 100) / 100).replace('.', ',')
  const exportar = () => descargar(`resultados-geoexpo-2026.csv`, aCSV(todos, [
    ['grupo', 'Grupo'], ['puesto', 'Lugar por nota'], [f => mesaVisible(f.mesa), 'Mesa'], ['titulo', 'Proyecto'], ['asignatura', 'Asignatura'], ['categoria', 'Categoría'],
    [f => coma(f.nota), 'Nota (1-5)'], [f => coma(f.promedio), 'Promedio %'],
    ...criterios.map(c => [f => coma(f.porCriterio[c.id]), `${c.id} ${c.nombre}`]),
    ['evaluaciones', 'Evaluaciones'], ['destacados', 'Destacados'], ['resultado', 'Resultado'], [f => f.lugar ?? '', 'Puesto'],
  ]))
  const exportarFinal = () => descargar(`ganadores-geoexpo-2026.csv`, aCSV(
    lista.flatMap(([g, gan, rec]) => [...gan, ...rec].map(f => ({ ...f, grupo: g }))), [
      ['grupo', 'Grupo'], ['resultado', 'Resultado'], [f => f.resultado === 'Ganador' ? ordinal(f.lugar) : '', 'Puesto'],
      ['titulo', 'Proyecto'], ['integrantes', 'Integrantes'], ['profesores', 'Profesor'], [f => mesaVisible(f.mesa), 'Mesa'],
      [f => coma(f.nota), 'Nota (1-5)'], [f => coma(f.promedio), 'Promedio %'],
    ]))

  // Regla acordada: los 3 mejores promedios de toda la feria. La calcula la base (procedimiento finalizar_resultados)
  const calcularTop3 = async () => {
    setCalculando(true); setAviso(null); setError(null)
    const { data, error } = await crear('/resultados/finalizar')
    setCalculando(false)
    if (error) { setError('No se calcularon los ganadores. ' + motivo(error)); return }
    setCfg(c => ({ ...c, grupo: 'general', regla: 'manual' }))
    setAviso('Ganadores de la feria (top 3 general): ' + data.lista.map(g => `${g.puesto}.º mesa ${g.mesa} · ${g.titulo} (${coma(g.promedio)} %)`).join(' · '))
    cargar()
  }

  const cab = (
    <header className="cm-cab">
      <div><span className="etq">Clasificación</span><h1 className="grito">Resultados</h1></div>
      <div className="fila" style={{ gap: 10 }}>
        <button className="btn-c sec" onClick={cargar}>Actualizar</button>
        <button className="btn-c sec" disabled={!todos.length} onClick={exportar}>Exportar a Excel (CSV)</button>
        <button className="btn-c sec" disabled={calculando} onClick={calcularTop3}>{calculando ? 'Calculando…' : 'Calcular top 3'}</button>
        <button className="btn-c" disabled={!todos.length} onClick={() => { setFinal(true); scrollTo(0, 0) }}>Finalizar resultados</button>
      </div>
    </header>
  )
  if (!filas && error) return <>{cab}<div className="msg mal fila" role="alert" style={{ justifyContent: 'space-between' }}><span>No se pudieron leer los resultados. {error}</span><button className="btn-c peq sec" onClick={cargar}>Reintentar</button></div></>
  if (!filas) return <>{cab}<p className="sub-n">Cargando…</p></>

  if (final) return (<>
    <header className="cm-cab">
      <div><span className="etq">XIII Geo-ExpoFísica 2026</span><h1 className="grito">Ganadores</h1></div>
      <div className="fila no-imprimir" style={{ gap: 10 }}>
        <button className="btn-c sec" onClick={() => setFinal(false)}>← Volver a editar</button>
        <button className="btn-c sec" disabled={!lista.length} onClick={exportarFinal}>Exportar a Excel (CSV)</button>
        <button className="btn-c" disabled={!lista.length} onClick={() => print()}>Imprimir</button>
      </div>
    </header>
    <div className="kpis">
      <div className="kpi"><b className="dato">{cuenta('Ganador')}</b><span>Ganadores</span></div>
      <div className="kpi"><b className="dato">{cuenta('Reconocimiento')}</b><span>Reconocimientos</span></div>
    </div>
    {!lista.length && <div className="panel"><div className="vacio-c">Aún no hay ganadores ni reconocimientos. Vuelva a editar y márquelos en la columna «Resultado».</div></div>}
    {lista.map(([g, gan, rec]) => {
      const repetidos = new Set(gan.map(f => f.lugar).filter((l, i, a) => l != null && a.indexOf(l) !== i))
      const sinPuesto = gan.filter(f => f.lugar == null).length
      const fila = f => (
        <tr key={f.proyecto_id}>
          <td>{f.resultado === 'Ganador'
            ? <span className={'chip ' + (f.lugar == null || repetidos.has(f.lugar) ? 'aviso' : 'oro')}>{f.lugar == null ? 'Sin puesto' : ordinal(f.lugar) + ' puesto'}</span>
            : <span className="chip plata">Reconocimiento</span>}</td>
          <td><b>{f.titulo}</b>{f.integrantes && <div className="sub-n" style={{ margin: '2px 0 0' }}>{f.integrantes}</div>}</td>
          <td>{f.profesores || '—'}</td>
          <td><span className="mesa-c dato">{mesaVisible(f.mesa)}</span></td>
          <td className="n dato"><b>{nota(f.nota)}</b></td><td className="n dato">{pct(f.promedio)}</td>
        </tr>)
      return (
        <div key={g} className="panel" style={{ breakInside: 'avoid' }}>
          <h2>{g}</h2>
          {(repetidos.size > 0 || sinPuesto > 0) && <p className="msg aviso no-imprimir">
            {repetidos.size > 0 && `Puesto repetido: ${[...repetidos].map(ordinal).join(', ')}. `}
            {sinPuesto > 0 && `${sinPuesto} ganador${sinPuesto > 1 ? 'es' : ''} sin puesto. `}
            Puede dejarlo así (empate) o corregirlo en «Volver a editar».</p>}
          <div className="tabla-c"><table>
            <thead><tr><th>Resultado</th><th>Proyecto</th><th>Profesor</th><th>Mesa</th><th className="n">Nota</th><th className="n">%</th></tr></thead>
            <tbody>{gan.map(fila)}{rec.map(fila)}</tbody>
          </table></div>
        </div>)
    })}
  </>)

  return (<>
    {cab}
    {error && <div className="msg mal" role="alert">{error}</div>}
    {aviso && <div className="msg ok" role="status">{aviso}</div>}

    <div className="panel">
      <h2>Reglas</h2>
      <p>{manual
        ? 'El comité marca a mano quién es Ganador (con su puesto) o Reconocimiento, mirando la nota y el porcentaje de cada proyecto. La marca se guarda al instante. Al terminar, «Finalizar resultados» arma la lista de ganadores.'
        : 'El resultado sale de estas reglas, aplicadas a los proyectos con el mínimo de evaluaciones. Empates: más «Destacar», luego número de mesa.'}
        {' '}Nota de 1 a 5 = promedio de los evaluadores; el % es la misma nota en escala de 0 a 100 (1 = 0 %, 5 = 100 %). Los colegios invitados no aparecen.</p>
      <div className="fila" style={{ gap: 22, alignItems: 'flex-end' }}>
        <div><div className="campo" id="grupo-t" style={{ marginBottom: 6 }}>Agrupar por</div>
          <div className="seg" role="group" aria-labelledby="grupo-t">{[['asignatura', 'Asignatura'], ['categoria', 'Categoría'], ['general', 'General']].map(([k, t]) => <button key={k} className={cfg.grupo === k ? 'on' : ''} aria-pressed={cfg.grupo === k} onClick={() => set('grupo', k)}>{t}</button>)}</div></div>
        <div><div className="campo" id="regla-t" style={{ marginBottom: 6 }}>Quién elige</div>
          <div className="seg" role="group" aria-labelledby="regla-t">{[['manual', 'Elijo yo'], ['umbral', 'Por umbral'], ['ranking', 'Por ranking']].map(([k, t]) => <button key={k} className={cfg.regla === k ? 'on' : ''} aria-pressed={cfg.regla === k} onClick={() => set('regla', k)}>{t}</button>)}</div></div>
        {cfg.regla === 'umbral' && (<>
          <label className="campo" style={{ width: 200 }}>Ganador desde (%)<input type="number" min="0" max="100" value={cfg.umbralG} onChange={e => set('umbralG', +e.target.value)} /></label>
          <label className="campo" style={{ width: 250 }}>Reconocimiento desde (%)<input type="number" min="0" max="100" value={cfg.umbralR} onChange={e => set('umbralR', +e.target.value)} /></label>
        </>)}
        {cfg.regla === 'ranking' && (<>
          <label className="campo" style={{ width: 220 }}>Ganadores por grupo<input type="number" min="0" value={cfg.nG} onChange={e => set('nG', +e.target.value)} /></label>
          <label className="campo" style={{ width: 270 }}>Reconocimientos por grupo<input type="number" min="0" value={cfg.nR} onChange={e => set('nR', +e.target.value)} /></label>
        </>)}
      </div>
    </div>

    <div className="kpis">
      {['Ganador', 'Reconocimiento', manual ? 'Sin elegir' : 'No aplica', 'No elegible'].map(r => <div key={r} className={'kpi' + (r === 'No elegible' && cuenta(r) ? ' alerta' : '')}><b className="dato">{cuenta(r)}</b><span>{r}</span></div>)}
    </div>

    {todos.length === 0 && <div className="panel"><div className="vacio-c">Aún no hay proyectos ni evaluaciones.</div></div>}
    {tabla.length > 1 && <Pestanas etiqueta="Grupos" actual={grupoActual?.[0]} alCambiar={setGrupoSel} opciones={tabla.map(([g, fs]) => [g, g, fs.length])} />}
    {grupoActual && [grupoActual].map(([g]) => (
      <div key={g} className="panel" id="tabla-resultados">
        <h2>{g}</h2>
        <div className="tabla-c"><table>
          <thead><tr><th className="n">#</th><th>Mesa</th><th>Proyecto</th><th className="n">Nota</th><th className="n">%</th>
            {criterios.map(c => <th key={c.id} className="n" title={c.nombre}>{c.id}</th>)}
            <th className="n">Evals.</th><th className="n"><span aria-hidden="true">★</span><span className="sr">Destacados</span></th><th>Resultado</th></tr></thead>
          <tbody>{pags.visibles.map(f => {
            const marca = premios.get(f.proyecto_id)
            return (
              <tr key={f.proyecto_id} className={f.elegible ? '' : 'atenua'}>
                <td className="n dato">{f.puesto ?? '—'}</td><td><span className="mesa-c dato">{mesaVisible(f.mesa)}</span></td><td>{f.titulo}</td>
                <td className="n dato"><b>{nota(f.nota)}</b></td><td className="n dato">{pct(f.promedio)}</td>
                {criterios.map(c => <td key={c.id} className="n dato">{nota(f.porCriterio[c.id])}</td>)}
                <td className="n dato">{f.evaluaciones}</td><td className="n dato">{f.destacados || ''}</td>
                <td>{manual
                  ? <div className="fila" style={{ gap: 6, flexWrap: 'nowrap' }}>
                      <select aria-label={'Resultado de ' + f.titulo} value={marca?.resultado ?? ''} onChange={e => elegir(f.proyecto_id, e.target.value ? { resultado: e.target.value, puesto: marca?.puesto } : null)}>
                        <option value="">—</option><option>Ganador</option><option>Reconocimiento</option>
                      </select>
                      {marca?.resultado === 'Ganador' &&
                        <select aria-label={'Puesto de ' + f.titulo} value={marca.puesto ?? ''} onChange={e => elegir(f.proyecto_id, { resultado: 'Ganador', puesto: e.target.value ? +e.target.value : null })}>
                          <option value="">Puesto</option>{PUESTOS.map(n => <option key={n} value={n}>{ordinal(n)}</option>)}
                        </select>}
                    </div>
                  : <span className={'chip ' + CHIP[f.resultado]}>{f.resultado === 'Ganador' ? `Ganador · ${ordinal(f.lugar)}` : f.resultado}</span>}</td>
              </tr>)
          })}</tbody>
        </table></div>
        <Paginador p={pags} ancla="tabla-resultados" nombre="proyectos" />
      </div>
    ))}
  </>)
}
