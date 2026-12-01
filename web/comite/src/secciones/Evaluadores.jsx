import { useCallback, useEffect, useMemo, useState } from 'react'
import { supabase } from '@shared/lib/supabase.js'
import { URL_JURADO } from '@shared/lib/urls.js'
import { pinAleatorio, parsearNRCs, motivo, primerError, norm } from '../util.js'
import { LABORATORIOS } from './Asignacion.jsx'
import { Paginador, Pestanas, usePaginas } from '../paginas.jsx'

// El cupo más bajo que se puede poner
const CUPO_MINIMO = 1

// Los PIN se guardan cifrados: solo se pueden ver en el momento de crearlos o cambiarlos.
export default function Evaluadores() {
  const [lista, setLista] = useState(null)
  const [asig, setAsig] = useState([])
  const [nombres, setNombres] = useState('')
  const [tarjetas, setTarjetas] = useState([])
  const [msg, setMsg] = useState(null)
  const [trabajando, setTrabajando] = useState(false)

  const [errorCarga, setErrorCarga] = useState(null)
  const [pestana, setPestana] = useState('lista')
  const [buscar, setBuscar] = useState('')
  const [estado, setEstado] = useState('')       // '' · activos · inactivos · asistentes

  const cargar = useCallback(async () => {
    let e, a, av
    try {
      [e, a, av] = await Promise.all([
        supabase.from('evaluadores').select('id, nombre, activo, asignaturas, nrcs, cupo, minimo, laboratorio, apoyo_lab, correo').order('nombre'),
        supabase.from('asignaturas').select('*').order('nombre'),
        supabase.from('avance_evaluadores').select('evaluador_id, asignadas, hechas'),
      ])
    } catch (x) { setErrorCarga(motivo(x)); return }
    const err = primerError(e, a)
    if (err) { setErrorCarga(motivo(err)); return }
    setErrorCarga(null)
    const avance = Object.fromEntries((av.data ?? []).map(x => [x.evaluador_id, x]))
    setLista((e.data ?? []).map(x => ({ ...x, ...avance[x.id] }))); setAsig(a.data ?? [])
  }, [])
  useEffect(() => { cargar() }, [cargar])

  const filtrada = useMemo(() => (lista ?? []).filter(v =>
    (!buscar || [v.nombre, v.correo, (v.nrcs ?? []).join(' ')].some(c => norm(c).includes(norm(buscar)))) &&
    (!estado || (estado === 'activos' ? v.activo : estado === 'inactivos' ? !v.activo : !!v.laboratorio))), [lista, buscar, estado])
  const pags = usePaginas(filtrada, [buscar, estado])

  // entradas: [{ nombre, nrcs? }] — si trae NRC, se guardan al crear
  const crearPines = async entradas => {
    setTrabajando(true); setMsg(null)
    const usados = new Set(), nuevas = [], fallos = []
    for (const { nombre, nrcs } of entradas) {
      const pin = pinAleatorio(usados); usados.add(pin)
      const { error } = await supabase.rpc('fijar_pin', { p_nombre: nombre, p_pin: pin })
      if (error) { fallos.push(`${nombre}: ${motivo(error)}`); continue }
      if (nrcs?.length) await supabase.from('evaluadores').update({ nrcs }).eq('nombre', nombre)
      nuevas.push({ nombre, pin })
    }
    setTarjetas(t => [...t.filter(x => !nuevas.some(n => n.nombre === x.nombre)), ...nuevas])
    setMsg(fallos.length ? ['mal', 'No se pudo: ' + fallos.join(' · ')] : ['info', 'Imprime o anota las tarjetas ahora: por seguridad, los PIN no se vuelven a mostrar.'])
    setTrabajando(false); cargar()
  }
  const agregar = e => {
    e.preventDefault()
    const vistos = new Set()
    const ns = nombres.split('\n').map(l => l.trim()).filter(Boolean).map(l => {
      const [nombre, resto] = l.split(/;(.*)/s)
      return { nombre: nombre.trim(), nrcs: parsearNRCs(resto) }
    }).filter(e => e.nombre && !vistos.has(e.nombre) && vistos.add(e.nombre))
    if (ns.length) { crearPines(ns); setNombres('') }
  }
  const alternar = async v => {
    const { error } = await supabase.from('evaluadores').update({ activo: !v.activo }).eq('id', v.id)
    setMsg(error ? ['mal', `No se pudo ${v.activo ? 'desactivar' : 'activar'} a ${v.nombre}. ${motivo(error)}`] : ['ok', `${v.nombre} quedó ${v.activo ? 'inactivo: ya no aparece en el ingreso del jurado' : 'activo'}.`])
    cargar()
  }
  const guardarNRCs = async (v, texto) => {
    const nrcs = parsearNRCs(texto)
    if (nrcs.join(',') === (v.nrcs ?? []).join(',')) return
    setLista(l => l.map(x => x.id === v.id ? { ...x, nrcs } : x))
    const { error } = await supabase.from('evaluadores').update({ nrcs }).eq('id', v.id)
    setMsg(error ? ['mal', 'No se guardaron los NRC. ' + motivo(error)] : ['ok', `NRC de ${v.nombre}: ${nrcs.join(', ') || 'ninguno'}.`])
    if (error) cargar()
  }
  const guardarCupo = async (v, texto) => {
    const cupo = texto.trim() === '' ? null : parseInt(texto, 10)
    if (cupo != null && !(cupo >= CUPO_MINIMO)) { setMsg(['mal', `El cupo mínimo es ${CUPO_MINIMO} proyectos por profesor.`]); cargar(); return }
    if (cupo === (v.cupo ?? null)) return
    setLista(l => l.map(x => x.id === v.id ? { ...x, cupo } : x))
    const { error } = await supabase.from('evaluadores').update({ cupo }).eq('id', v.id)
    setMsg(error ? ['mal', 'No se guardó el cupo. ' + motivo(error)] : ['ok', `Cupo de ${v.nombre}: ${cupo ?? 'sin límite'}.`])
    if (error) cargar()
  }
  const guardarMinimo = async (v, texto) => {
    const minimo = texto.trim() === '' ? null : parseInt(texto, 10)
    if (minimo != null && !(minimo >= 1)) { setMsg(['mal', 'El mínimo debe ser 1 o más.']); cargar(); return }
    if (minimo === (v.minimo ?? null)) return
    setLista(l => l.map(x => x.id === v.id ? { ...x, minimo } : x))
    const { error } = await supabase.from('evaluadores').update({ minimo }).eq('id', v.id)
    setMsg(error ? ['mal', 'No se guardó el mínimo. ' + motivo(error)] : ['ok', `Mínimo de ${v.nombre}: ${minimo ?? 'ninguno'}.`])
    if (error) cargar()
  }
  const guardarApoyo = async (v, lab, texto) => {
    const n = texto.trim() === '' ? 0 : parseInt(texto, 10)
    if (!(n >= 0)) { setMsg(['mal', 'Escribe cuántos proyectos de ese laboratorio (0 o más).']); cargar(); return }
    const apoyo_lab = { ...(v.apoyo_lab ?? {}) }
    if (n) apoyo_lab[lab] = n; else delete apoyo_lab[lab]
    if (n === (v.apoyo_lab?.[lab] ?? 0)) return
    setLista(l => l.map(x => x.id === v.id ? { ...x, apoyo_lab } : x))
    const { error } = await supabase.from('evaluadores').update({ apoyo_lab }).eq('id', v.id)
    setMsg(error ? ['mal', 'No se guardó el apoyo en laboratorio. ' + motivo(error)] : ['ok', n ? `${v.nombre} apoya con hasta ${n} del ${LABORATORIOS[lab]}.` : `${v.nombre} ya no apoya el ${LABORATORIOS[lab]}.`])
    if (error) cargar()
  }
  const guardarCorreo = async (v, texto) => {
    const correo = texto.trim() || null
    if (correo === (v.correo ?? null)) return
    if (correo && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo)) { setMsg(['mal', `«${correo}» no parece un correo.`]); cargar(); return }
    setLista(l => l.map(x => x.id === v.id ? { ...x, correo } : x))
    const { error } = await supabase.from('evaluadores').update({ correo }).eq('id', v.id)
    setMsg(error ? ['mal', 'No se guardó el correo. ' + motivo(error)] : ['ok', `Correo de ${v.nombre}: ${correo ?? 'ninguno'}.`])
    if (error) cargar()
  }
  const guardarLab = async (v, laboratorio) => {
    setLista(l => l.map(x => x.id === v.id ? { ...x, laboratorio } : x))
    const { error } = await supabase.from('evaluadores').update({ laboratorio }).eq('id', v.id)
    setMsg(error ? ['mal', 'No se guardó el laboratorio. ' + motivo(error)] : ['ok', laboratorio ? `${v.nombre} evalúa solo el ${LABORATORIOS[laboratorio]}.` : `${v.nombre} ya no es asistente de laboratorio.`])
    if (error) cargar()
  }
  const marcarAsig = async (v, id) => {
    const nuevas = v.asignaturas.includes(id) ? v.asignaturas.filter(x => x !== id) : [...v.asignaturas, id]
    setLista(l => l.map(x => x.id === v.id ? { ...x, asignaturas: nuevas } : x))
    const { error } = await supabase.from('evaluadores').update({ asignaturas: nuevas }).eq('id', v.id)
    // Si no se guardó, se deshace en pantalla para no mostrar algo que el servidor no tiene
    if (error) { setLista(l => l.map(x => x.id === v.id ? { ...x, asignaturas: v.asignaturas } : x)); setMsg(['mal', 'No se guardó la asignatura. ' + motivo(error)]) }
  }

  return (<>
    <header className="cm-cab">
      <div><span className="etq">Jurado</span><h1 className="grito">Evaluadores</h1></div>
      <span className="sub-n">{lista ? `${lista.filter(v => v.activo).length} activos` : ''}</span>
    </header>
    {msg && <p className={'msg ' + msg[0]} role="status">{msg[1]}</p>}
    {errorCarga && <div className="msg mal fila" role="alert" style={{ justifyContent: 'space-between' }}><span>No se pudo leer la lista de evaluadores. {errorCarga}</span><button className="btn-c peq sec" onClick={cargar}>Reintentar</button></div>}

    {tarjetas.length > 0 && (
      <div className="panel">
        <div className="fila no-imprimir" style={{ justifyContent: 'space-between' }}>
          <h2>Tarjetas de acceso</h2>
          <div className="fila"><button className="btn-c" onClick={() => print()}>Imprimir tarjetas</button><button className="btn-c sec" onClick={() => setTarjetas([])}>Ya las entregué, ocultar</button></div>
        </div>
        <p className="no-imprimir">Entrega cada tarjeta en persona. No envíes los PIN por chat ni por correo.</p>
        <div className="pines">{tarjetas.map(t => (
          <div key={t.nombre} className="pin-t"><small>Geo-ExpoFísica 2026 · Jurado</small><b>{t.nombre}</b><span className="dato">{t.pin}</span><p style={{ fontSize: 12, marginTop: 6 }}>Entra en {URL_JURADO.replace(/^https?:\/\//, '')}</p></div>
        ))}</div>
      </div>
    )}

    <div className="no-imprimir">
    <Pestanas etiqueta="Secciones de evaluadores" actual={pestana} alCambiar={setPestana}
      opciones={[['lista', 'Lista', lista?.length], ['agregar', 'Agregar']]} />
      {pestana === 'lista' && <div className="panel" id="lista-evaluadores">
        <h2>Lista</h2>
        <p>Escribe los NRC que dicta cada profesor (separados por coma): la asignación automática nunca le dará proyectos de esos NRC. Las asignaturas solo se usan como respaldo para proyectos sin NRC. El cupo es el máximo de mesas que puede evaluar cada uno (vacío = sin límite) y el mínimo, las que el reparto le da primero.</p>
        <p>Los proyectos de laboratorio los evalúa su asistente: Handel → Mecánica, Carlos → Calor y Ondas y Roberto → Electricidad. Márcalo en «Asistente de laboratorio»; el asistente no recibe mesas del coliseo. Un profesor del coliseo puede <b>apoyar</b> un laboratorio con hasta N proyectos (así el asistente tiene menos).</p>
        {lista === null && !errorCarga && <p className="sub-n">Cargando…</p>}
        {lista?.length === 0 && <div className="vacio-c">Aún no hay evaluadores. Agrégalos en el panel «Agregar».</div>}
        {lista?.length > 0 && <div className="fila" style={{ gap: 10, marginBottom: 12, alignItems: 'flex-end' }}>
          <label className="campo" style={{ flex: 1, minWidth: 220 }}>Buscar<input type="search" value={buscar} onChange={e => setBuscar(e.target.value)} placeholder="Nombre, correo o NRC" /></label>
          <div className="seg" role="group" aria-label="Mostrar">{[['', 'Todos'], ['activos', 'Activos'], ['inactivos', 'Inactivos'], ['asistentes', 'Asistentes de lab.']].map(([k, txt]) => <button key={k} className={estado === k ? 'on' : ''} aria-pressed={estado === k} onClick={() => setEstado(k)}>{txt}</button>)}</div>
        </div>}
        {lista?.length > 0 && filtrada.length === 0 && <div className="vacio-c">Nadie cumple este filtro.</div>}
        {filtrada.length > 0 && <div className="tabla-c"><table>
          <thead><tr><th>Nombre y correo</th><th>NRC que dicta</th><th>Asignaturas (respaldo)</th><th>Asistente de laboratorio</th><th className="n">Cupo y mínimo</th><th className="n">Mesas</th><th><span className="sr">Acciones</span></th></tr></thead>
          <tbody>{pags.visibles.map(v => (
            <tr key={v.id} className={v.activo ? '' : 'atenua'}>
              <td><b>{v.nombre}</b><br />{!v.activo && <span className="chip pend">Inactivo</span>}
                <label className="campo"><span className="sr">Correo de {v.nombre}</span><input key={v.correo ?? ''} type="email" defaultValue={v.correo ?? ''} placeholder="Correo" style={{ minWidth: 200, marginTop: 6 }} onBlur={e => guardarCorreo(v, e.target.value)} onKeyDown={e => e.key === 'Enter' && e.currentTarget.blur()} /></label></td>
              <td><label className="campo"><span className="sr">NRC de {v.nombre}</span><input key={(v.nrcs ?? []).join(',')} defaultValue={(v.nrcs ?? []).join(', ')} placeholder="Ej.: 2045, 2051" style={{ minWidth: 150 }} onBlur={e => guardarNRCs(v, e.target.value)} onKeyDown={e => e.key === 'Enter' && e.currentTarget.blur()} /></label></td>
              <td><div className="chips-sel" role="group" aria-label={'Asignaturas que dicta ' + v.nombre}>{asig.map(a => <button key={a.id} className={v.asignaturas.includes(a.id) ? 'on' : ''} aria-pressed={v.asignaturas.includes(a.id)} onClick={() => marcarAsig(v, a.id)}>{a.nombre}</button>)}</div></td>
              <td><label className="campo"><span className="sr">Laboratorio de {v.nombre}</span><select value={v.laboratorio ?? ''} onChange={e => guardarLab(v, e.target.value || null)}>
                <option value="">No (profesor)</option>{Object.entries(LABORATORIOS).map(([id, n]) => <option key={id} value={id}>{n.replace('Laboratorio', 'Lab')}</option>)}
              </select></label>
                {!v.laboratorio && <div className="fila" style={{ gap: 6, marginTop: 6, flexWrap: 'nowrap' }}><span className="sub-n">Apoya:</span>{Object.entries(LABORATORIOS).map(([id, n]) => (
                  <label key={id} className="campo" title={'Proyectos del ' + n}><span className="sub-n">{n.replace('Laboratorio de ', '').replace('Calor y Ondas', 'C. y O.')}</span><input key={v.apoyo_lab?.[id] ?? ''} type="number" min={0} inputMode="numeric" defaultValue={v.apoyo_lab?.[id] || ''} placeholder="0" style={{ width: 56 }} onBlur={e => guardarApoyo(v, id, e.target.value)} onKeyDown={e => e.key === 'Enter' && e.currentTarget.blur()} /></label>))}</div>}</td>
              <td className="n"><label className="campo"><span className="sr">Cupo de {v.nombre}</span><input key={v.cupo ?? ''} type="number" min={CUPO_MINIMO} inputMode="numeric" defaultValue={v.cupo ?? ''} placeholder="Sin límite" style={{ width: 96 }} onBlur={e => guardarCupo(v, e.target.value)} onKeyDown={e => e.key === 'Enter' && e.currentTarget.blur()} /></label>
                <label className="campo"><span className="sub-n">Mínimo</span><input key={v.minimo ?? ''} type="number" min={1} inputMode="numeric" defaultValue={v.minimo ?? ''} placeholder="—" style={{ width: 96 }} onBlur={e => guardarMinimo(v, e.target.value)} onKeyDown={e => e.key === 'Enter' && e.currentTarget.blur()} /></label></td>
              <td className="n dato">{v.hechas ?? 0}/{v.asignadas ?? 0}</td>
              <td><div className="fila" style={{ flexWrap: 'nowrap' }}>
                <button className="btn-c peq sec" disabled={trabajando} onClick={() => crearPines([{ nombre: v.nombre }])}>Nuevo PIN</button>
                <button className="btn-c peq sec" onClick={() => alternar(v)}>{v.activo ? 'Desactivar' : 'Activar'}</button>
              </div></td>
            </tr>))}</tbody>
        </table></div>}
        <Paginador p={pags} ancla="lista-evaluadores" nombre="evaluadores" />
      </div>}
      {pestana === 'agregar' && <div className="panel">
        <h2>Agregar</h2>
        <p>Un profesor por línea, tal como lo verá en la pantalla de ingreso. Opcional: después de un punto y coma, sus NRC. Cada uno recibe un PIN distinto de 4 dígitos.</p>
        <form onSubmit={agregar} style={{ display: 'grid', gap: 12 }}>
          <label className="campo">Nombres<textarea style={{ fontFamily: 'var(--f-texto)', fontSize: 16 }} value={nombres} onChange={e => setNombres(e.target.value)} placeholder={'Prof. Ana Martínez; 2045, 2051\nProf. Carlos Ruiz; 3310'} /></label>
          <button className="btn-c" disabled={trabajando || !nombres.trim()}>{trabajando ? 'Creando…' : 'Crear evaluadores y PIN'}</button>
        </form>
      </div>}
    </div>
  </>)
}
