import { useCallback, useEffect, useMemo, useState } from 'react'
import { supabase } from '@shared/lib/supabase.js'
import MapaColiseo from '@shared/components/MapaColiseo.jsx'
import { ENTRADA, SALAS, ZONAS_DEL_PLANO, enColiseo, esLateral, esSinNumero, numeroLateral, mesaVisible, enPlano, salaDeMesa, zonaDeMesa, porUbicar, libreEnSala, libreEnBanca, esNueva, movida, nuevas, conNumero, motivoNumero, numeroSugerido, posicionFija, etiquetaDe, lateralesUsados, lateralSugerido, INTERNO_LATERAL, RECINTO, PLANO } from '@shared/lib/mapa.js'
import { usePuestos, cambiarPuestoLocal, quitarPuestoLocal, recargarPuestos } from '@shared/lib/puestos.js'
import { motivo, primerError, norm } from '../util.js'
import { Paginador, Pestanas, usePaginas } from '../paginas.jsx'
import FichaProyecto from './FichaProyecto.jsx'

// Distribución de la feria. Mover un grupo es cambiarle el número de mesa; las asignaciones y evaluaciones van
// ligadas al proyecto, así que no se pierden al moverlo. Con «Editar plano», cualquier puesto se arrastra (solo cambia
// dónde se dibuja: número y zona se quedan) y se pueden crear ubicaciones nuevas con el número que se elija.
export default function Mapa() {
  usePuestos()
  const [editando, setEditando] = useState(false)
  const [numNuevo, setNumNuevo] = useState('')
  const [tipoNuevo, setTipoNuevo] = useState('numero')   // numero · lateral
  // Imán: los puestos encajan en el croquis original; sin imán quedan donde se suelten (se recuerda en este equipo)
  const [iman, setIman] = useState(() => { try { return localStorage.getItem('geoexpo-iman') !== 'no' } catch { return true } })
  const cambiarIman = v => { setIman(v); try { localStorage.setItem('geoexpo-iman', v ? 'si' : 'no') } catch { /* sin almacenamiento */ } }
  const [lista, setLista] = useState(null)
  const [zonas, setZonas] = useState([])
  const [asig, setAsig] = useState([])
  const [ficha, setFicha] = useState(null)        // proyecto que se está editando en la ventana
  const [sel, setSel] = useState(null)            // { mesa } o { id } (proyecto)
  const [moviendo, setMoviendo] = useState(null)  // id del proyecto que se está moviendo
  const [msg, setMsg] = useState(null)
  const [error, setError] = useState(null)
  const [trabajando, setTrabajando] = useState(false)
  const [buscar, setBuscar] = useState('')
  const [vista, setVista] = useState('coliseo')    // pestaña: coliseo · salas · banca

  const cargar = useCallback(async () => {
    let p, z, a
    try {
      [p, z, a] = await Promise.all([
        supabase.from('proyectos').select('*, asignaturas(nombre)').order('mesa'),
        supabase.from('zonas').select('id'),
        supabase.from('asignaturas').select('*').order('nombre'),
      ])
    } catch (e) { setError(motivo(e)); return }
    const err = primerError(p, z)
    if (err) { setError(motivo(err)); return }
    setError(null); setLista(p.data ?? []); setZonas((z.data ?? []).map(x => x.id)); if (!a.error) setAsig(a.data ?? [])
  }, [])
  useEffect(() => { cargar() }, [cargar])
  useEffect(() => {
    const esc = e => { if (e.key === 'Escape') setMoviendo(null) }
    window.addEventListener('keydown', esc)
    return () => window.removeEventListener('keydown', esc)
  }, [])

  const porMesa = useMemo(() => Object.fromEntries((lista ?? []).map(p => [p.mesa, p])), [lista])
  const ocupadas = useMemo(() => new Set((lista ?? []).map(p => p.mesa)), [lista])
  // Buscador: título, integrantes, asignatura, número de mesa o «Lateral 1»
  const q = norm(buscar)
  const encontrados = useMemo(() => !q ? [] : (lista ?? []).filter(p =>
    String(p.mesa) === q || norm(mesaVisible(p.mesa)) === q || [p.titulo, p.integrantes, p.asignaturas?.nombre].some(c => norm(c).includes(q))
  ), [lista, q])
  const resaltar = q ? new Set(encontrados.map(p => p.mesa)) : null
  const bancaTodo = useMemo(() => (lista ?? []).filter(p => porUbicar(p.mesa)), [lista])
  const pagsBanca = usePaginas(bancaTodo)
  const pagsUbicar = usePaginas(bancaTodo, [sel?.mesa])
  // Al elegir un resultado de la búsqueda, se abre la pestaña donde está el proyecto
  const verProyecto = p => { setSel({ id: p.id }); setVista(enPlano(p.mesa) ? 'coliseo' : salaDeMesa(p.mesa) ? 'salas' : 'banca') }

  const cab = (
    <header className="cm-cab">
      <div><span className="etq">Distribución de la feria</span><h1 className="grito">Mapa</h1></div>
      <span className="sub-n">{lista ? `${lista.filter(p => enColiseo(p.mesa) || esNueva(p.mesa)).length} de ${ENTRADA + nuevas().length} puestos del coliseo ocupados` : ''}</span>
    </header>
  )
  if (error && !lista) return <>{cab}<div className="msg mal fila" role="alert" style={{ justifyContent: 'space-between' }}><span>No se pudo leer la distribución. {error}</span><button className="btn-c peq sec" onClick={cargar}>Reintentar</button></div></>
  if (!lista) return <>{cab}<p className="sub-n">Cargando…</p></>

  const faltanZonas = ZONAS_DEL_PLANO.filter(z => !zonas.includes(z.id))
  const desajustados = lista.filter(p => zonaDeMesa(p.mesa) !== (p.zona_id ?? null))
  const banca = lista.filter(p => porUbicar(p.mesa))
  const proyecto = sel?.id ? lista.find(p => p.id === sel.id) : sel?.mesa ? porMesa[sel.mesa] : null
  const mover = moviendo ? lista.find(p => p.id === moviendo) : null

  // ── Escrituras ──
  const actualizar = (id, cambios) => supabase.from('proyectos').update(cambios).eq('id', id)
  // Plano: se ve al instante; si el servidor no lo guarda, se vuelve a leer lo que hay
  const guardarPuesto = async fila => {
    cambiarPuestoLocal(fila)
    const { error } = await supabase.from('puestos_mapa').upsert({ ...fila, actualizado: new Date().toISOString() })
    if (error) { setMsg(['mal', 'No se guardó en el servidor. ' + motivo(error)]); recargarPuestos(); return false }
    return true
  }
  // Si una mesa fija vuelve exactamente a su puesto original, deja de contar como movida
  const soltarPuesto = (m, x, y) => {
    const f = !esNueva(m) && posicionFija(m)
    if (f && f.x === x && f.y === y) return movida(m) ? quitarPuesto(m, `El ${m} volvió a su lugar original.`) : null
    return guardarPuesto({ mesa: m, x, y, nuevo: esNueva(m), etiqueta: etiquetaDe(m) })
  }
  const quitarPuesto = async (m, exito) => {
    quitarPuestoLocal(m)
    const { error } = await supabase.from('puestos_mapa').delete().eq('mesa', m)
    if (error) { setMsg(['mal', 'No se pudo. ' + motivo(error)]); recargarPuestos() } else setMsg(['ok', exito])
  }
  // Tipo «Número»: se ve el número que se elija. Tipo «Lateral»: se ve «Lateral N» y el número de mesa queda por dentro (170+)
  const esLat = tipoNuevo === 'lateral'
  const sugerido = esLat ? lateralSugerido() : numeroSugerido(ocupadas)
  const valor = numNuevo.trim() === '' ? sugerido : Number(numNuevo)
  const numero = esLat ? numeroSugerido(ocupadas, INTERNO_LATERAL) : valor
  const etiqueta = esLat ? `Lateral ${valor}` : null
  const problema = esLat
    ? (!Number.isInteger(valor) || valor < 1 ? 'Escriba el número del lateral.' : lateralesUsados().includes(valor) ? `Ya existe el Lateral ${valor}.` : numero == null ? 'No quedan números libres.' : null)
    : numero == null ? 'No quedan números libres.' : motivoNumero(numero, ocupadas)
  // Las nuevas aparecen sobre la pared norte, una al lado de la otra; desde ahí se arrastran a su lugar
  const crearUbicacion = async e => {
    e.preventDefault()
    if (problema) return
    const k = nuevas().length
    const x = RECINTO.ancho / 2 - RECINTO.mesas.x - PLANO.mesaW / 2 + [0, 1, -1, 2, -2, 3, -3][k % 7] * 70
    const m = numero, nombre = etiqueta ?? `Ubicación ${m}`
    setNumNuevo(''); setSel({ mesa: m })
    if (await guardarPuesto({ mesa: m, x, y: -46, nuevo: true, etiqueta })) setMsg(['ok', `${nombre} creada en el pasillo norte. Arrástrela a su lugar.`])
  }
  const ejecutar = async (pasos, exito) => {
    setTrabajando(true); setMsg(null)
    for (const paso of pasos) {
      const { error } = await paso()
      if (error) { setTrabajando(false); setMsg(['mal', 'No se pudo completar el cambio. ' + motivo(error)]); cargar(); return false }
    }
    setTrabajando(false); setMsg(['ok', exito]); await cargar(); return true
  }
  // Lleva el proyecto p a la mesa m; si está ocupada, intercambia los dos (el número de mesa es único)
  const llevar = async (p, m) => {
    if (p.mesa === m) { setMoviendo(null); return }
    const q = porMesa[m]
    const datos = mesa => ({ mesa, zona_id: zonaDeMesa(mesa), publicado: true })
    const pasos = q
      ? [() => actualizar(q.id, { mesa: 900000 + q.id }), () => actualizar(p.id, datos(m)), () => actualizar(q.id, { ...datos(p.mesa), publicado: q.publicado })]
      : [() => actualizar(p.id, datos(m))]
    const ok = await ejecutar(pasos, q
      ? `Intercambiados: «${p.titulo}» ahora en la mesa ${m} y «${q.titulo}» en la ${p.mesa}.`
      : `«${p.titulo}» ahora está en la mesa ${m}${zonaDeMesa(m) ? ' (zona ' + zonaDeMesa(m) + ')' : ''}.`)
    if (ok) { setMoviendo(null); setSel({ id: p.id }) }
  }
  // Manda el proyecto a una sala con el siguiente número libre (Mecánica 501+, Calor y Ondas 601+, Electricidad 701+, Pasillo 401+)
  const aSalaDe = (p, sala) => {
    const m = libreEnSala(sala, ocupadas)
    if (!m) { setMsg(['mal', `${sala.nombre} no tiene números libres.`]); return }
    llevar(p, m)
  }
  const aSala = sala => aSalaDe(mover, sala)
  const liberar = async (p, noVino) => {
    const m = libreEnBanca(ocupadas)
    const ok = await ejecutar([() => actualizar(p.id, { mesa: m, zona_id: null, ...(noVino ? { publicado: false } : {}) })],
      noVino ? `«${p.titulo}» quedó como «no vino»: la mesa ${p.mesa} está libre y el proyecto ya no aparece en el sitio.` : `«${p.titulo}» pasó a «por ubicar» y la mesa ${p.mesa} quedó libre.`)
    if (ok) setSel({ mesa: p.mesa })
  }
  const crearZonas = () => ejecutar([() => supabase.from('zonas').upsert(faltanZonas)], 'Zonas del plano creadas: A–F del coliseo, laterales, entrada, los tres laboratorios y el pasillo.')
  const ajustarZonas = () => ejecutar(desajustados.map(p => () => actualizar(p.id, { zona_id: zonaDeMesa(p.mesa) })), `Se ajustó la zona de ${desajustados.length} proyectos según su número de mesa.`)

  const elegirMesa = m => {
    if (mover) { llevar(mover, m); return }
    setSel(porMesa[m] ? { id: porMesa[m].id } : { mesa: m })
  }
  const lugar = m => esNueva(m) ? `${etiquetaDe(m) ?? 'Puesto ' + m} · Coliseo` : esSinNumero(m) ? `Lateral ${numeroLateral(m)}` + (m >= 161 ? ' (derecho)' : '') : m === ENTRADA ? `Puesto ${m} · Pasillo Externo del Coliseo` : esLateral(m) ? `Puesto lateral ${m}` : enColiseo(m) ? `Mesa ${m} · Zona ${zonaDeMesa(m)}` : salaDeMesa(m) ? `${salaDeMesa(m).nombre} · ${m}` : 'Por ubicar'

  return (<>
    {cab}
    {msg && <p className={'msg ' + msg[0]} role="status">{msg[1]}</p>}
    {ficha && <FichaProyecto proyecto={ficha} lista={lista} asig={asig} alCerrar={() => setFicha(null)}
      alGuardar={texto => { setFicha(null); setMsg(['ok', texto]); cargar() }} />}
    {error && <div className="msg mal fila" role="alert" style={{ justifyContent: 'space-between' }}><span>No se pudo actualizar la distribución. {error}</span><button className="btn-c peq sec" onClick={cargar}>Reintentar</button></div>}
    {faltanZonas.length > 0 && (
      <div className="msg info fila" style={{ justifyContent: 'space-between' }}>
        <span>Para usar el mapa faltan {faltanZonas.length} zonas del plano ({faltanZonas.map(z => z.id).join(', ')}).</span>
        <button className="btn-c peq" disabled={trabajando} onClick={crearZonas}>Crear zonas del plano</button>
      </div>
    )}
    {faltanZonas.length === 0 && desajustados.length > 0 && (
      <div className="msg info fila" style={{ justifyContent: 'space-between' }}>
        <span>{desajustados.length} proyectos tienen una zona que no corresponde a su número de mesa (por ejemplo, la que traía el CSV).</span>
        <button className="btn-c peq" disabled={trabajando} onClick={ajustarZonas}>Ajustar zonas a las mesas</button>
      </div>
    )}
    {mover && (
      <div className="msg aviso-mover fila" role="status" style={{ justifyContent: 'space-between' }}>
        <span>Moviendo «{mover.titulo}» ({lugar(mover.mesa)}). Toca la mesa de destino o una sala. Si la mesa está ocupada, los dos grupos se intercambian.</span>
        <button className="btn-c peq sec" onClick={() => setMoviendo(null)}>Cancelar</button>
      </div>
    )}

    <div className="cm-buscar">
          <label className="cm-lupa">
            <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke="currentColor" strokeWidth="2.4" /><path d="M15.5 15.5 21 21" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" /></svg>
            <input type="search" autoComplete="off" aria-label="Buscar proyecto" placeholder="Buscar proyecto: título, integrante, asignatura o mesa"
              value={buscar} onChange={e => setBuscar(e.target.value)} onKeyDown={e => { if (e.key === 'Escape') setBuscar(''); if (e.key === 'Enter' && encontrados.length === 1) verProyecto(encontrados[0]) }} />
          </label>
          {q && (
            <div className="cm-res" aria-live="polite">
              <p className="sub-n">{encontrados.length ? `${encontrados.length} ${encontrados.length === 1 ? 'proyecto' : 'proyectos'} · en rojo en el plano` : `No hay proyectos con «${buscar.trim()}».`}</p>
              {encontrados.length > 0 && <ul>{encontrados.map(p => (
                <li key={p.id}><button className={'cm-res-p' + (proyecto?.id === p.id ? ' on' : '')} onClick={() => verProyecto(p)}>
                  <span className="mesa-c dato">{porUbicar(p.mesa) ? '—' : mesaVisible(p.mesa)}</span>
                  <span><b>{p.titulo}</b><small>{lugar(p.mesa)}</small></span>
                </button></li>
              ))}</ul>}
            </div>
          )}
    </div>

    <Pestanas etiqueta="Partes del mapa" actual={vista} alCambiar={setVista} opciones={[
      ['coliseo', 'Coliseo', lista.filter(p => enPlano(p.mesa)).length],
      ['salas', 'Laboratorios y Pasillo', lista.filter(p => salaDeMesa(p.mesa)).length],
      ['banca', 'Por ubicar', banca.length]]} />

    <div className="mapa-cm">
      <div>
      {vista === 'coliseo' && <div className="panel">
        <div className="fila" style={{ justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
          <h2 style={{ margin: 0 }}>Coliseo Los Fundadores</h2>
          <button className={'btn-c ' + (editando ? '' : 'sec')} aria-pressed={editando} onClick={() => setEditando(v => !v)}>{editando ? 'Terminar edición' : 'Editar plano'}</button>
        </div>
        {editando && <div className="editar-plano">
          <label className="check" style={{ marginBottom: 8 }}><input type="checkbox" checked={iman} onChange={e => cambiarIman(e.target.checked)} /><span>Imán: encajar en los puestos del plano <span className="sub-n">{iman ? 'Al soltar, el puesto se acomoda en el puesto libre más cercano (los vacíos se ven punteados).' : 'Desactivado: el puesto queda exactamente donde lo suelte, también sobre la pared norte.'}</span></span></label>
          <p>Arrastre cualquier puesto o selecciónelo y muévalo con las flechas del teclado. El número y la zona no cambian. Se guarda al soltar y se ve en el sitio y en el jurado.</p>
          <form className="fila" style={{ gap: 10, alignItems: 'flex-end' }} onSubmit={crearUbicacion}>
            <div><div className="campo" id="tipo-t" style={{ marginBottom: 6 }}>Se ve como</div>
              <div className="seg" role="group" aria-labelledby="tipo-t">{[['numero', 'Número'], ['lateral', 'Lateral']].map(([k, txt]) => <button type="button" key={k} className={tipoNuevo === k ? 'on' : ''} aria-pressed={tipoNuevo === k} onClick={() => { setTipoNuevo(k); setNumNuevo('') }}>{txt}</button>)}</div></div>
            <label className="campo" style={{ width: 170 }}>{esLat ? 'Número del lateral' : 'Número nuevo'}<input inputMode="numeric" value={numNuevo} placeholder={sugerido ? `Sugerido: ${sugerido}` : ''} onChange={e => setNumNuevo(e.target.value.replace(/\D/g, ''))} /></label>
            <button className="btn-c" disabled={!!problema}>Crear {etiqueta ?? `ubicación ${numero ?? ''}`}</button>
            {problema && numNuevo && <span className="chip mal">{problema}</span>}
            {!problema && <span className="sub-n">Libre. Aparece en el pasillo norte.</span>}
          </form>
        </div>}
        <div className="mapa-marco"><MapaColiseo porMesa={porMesa} resaltar={resaltar} seleccion={mover?.mesa ?? proyecto?.mesa ?? sel?.mesa} alElegir={faltanZonas.length || trabajando ? null : elegirMesa} alSoltar={editando ? soltarPuesto : undefined} iman={iman} /></div>
        <div className="mapa-ley"><span><i className="l-ocupada" />Ocupada</span><span><i className="l-libre" />Libre</span><span><i className="l-sel" />Seleccionada</span></div>
      </div>}

      {vista === 'salas' && <div className="panel">
      <h2>Laboratorios y Pasillo Externo</h2>
      <p>{mover ? 'Toca una sala para mandar ahí el proyecto (recibe el siguiente número libre).' : 'Cada sala tiene su rango de números: el número de mesa ya dice dónde está.'}</p>
      <div className="salas">{SALAS.map(s => {
        const ps = lista.filter(p => salaDeMesa(p.mesa)?.id === s.id)
        return (
          <div key={s.id} className={'sala' + (mover ? ' destino' : '')} {...(mover ? { role: 'button', tabIndex: 0, onClick: () => aSala(s), onKeyDown: e => e.key === 'Enter' && aSala(s) } : {})}>
            <h3>{s.nombre}</h3><small>Mesas {s.desde}+ · {ps.length} {ps.length === 1 ? 'proyecto' : 'proyectos'}</small>
            {ps.length ? <ul>{ps.map(p => <li key={p.id} className={resaltar?.has(p.mesa) || proyecto?.id === p.id ? 'resaltada' : ''}><button className="enlace-p" onClick={e => { e.stopPropagation(); setSel({ id: p.id }) }}><b>{p.mesa}</b>{p.titulo}</button></li>)}</ul> : <p className="vacia">Sin proyectos todavía.</p>}
          </div>
        )
      })}</div>
      </div>}

      {vista === 'banca' && <div className="panel" id="lista-banca">
      <h2>Por ubicar</h2>
      {banca.length === 0 ? <p>Todos los proyectos tienen lugar.</p> : (<>
        <p>Proyectos sin mesa (o que no vinieron). Tócalos para ver el detalle y ubicarlos.</p>
        <ul className="lista-ubicar">{pagsBanca.visibles.map(p => (
          <li key={p.id} className={proyecto?.id === p.id ? 'sel' : ''}><button className="enlace-p" onClick={() => setSel({ id: p.id })}>{p.titulo}</button><span>{p.asignaturas?.nombre && <span className="sub-n">{p.asignaturas.nombre}</span>}{!p.publicado && <span className="chip pend">no vino</span>}</span></li>
        ))}</ul>
        <Paginador p={pagsBanca} ancla="lista-banca" nombre="proyectos" />
      </>)}
      </div>}
      </div>

      <div className="panel detalle-mesa">
        {!sel && <><h2>Detalle</h2><p>Toca una mesa del plano, o un proyecto de las salas o de «por ubicar», para moverlo o reemplazarlo.</p></>}
        {proyecto && (<>
          <span className="sub-n">{lugar(proyecto.mesa)}{!proyecto.publicado && ' · no visible en el sitio'}</span>
          <h2>{proyecto.titulo}</h2>
          <p>{[proyecto.asignaturas?.nombre, proyecto.integrantes].filter(Boolean).join(' · ') || 'Sin más datos.'}</p>
          <div className="acciones-mesa">
            <button className="btn-c" disabled={trabajando} onClick={() => setFicha(proyecto)}>Editar proyecto</button>
            <button className="btn-c sec" disabled={trabajando} onClick={() => setMoviendo(proyecto.id)}>Mover a otra mesa</button>
            {!porUbicar(proyecto.mesa) && <button className="btn-c sec" disabled={trabajando} onClick={() => liberar(proyecto, false)}>Pasar a «por ubicar»</button>}
            {proyecto.publicado && <button className="btn-c sec" disabled={trabajando} onClick={() => liberar(proyecto, true)}>No vino: liberar la mesa</button>}
            {editando && movida(proyecto.mesa) && <button className="btn-c sec" onClick={() => quitarPuesto(proyecto.mesa, `El ${proyecto.mesa} volvió a su lugar original.`)}>Devolver el puesto a su lugar</button>}
          </div>
          <div className="mandar-a">
            <span className="sub-n">Mandar a:</span>
            {SALAS.map(s => <button key={s.id} className="btn-c peq sec" disabled={trabajando || salaDeMesa(proyecto.mesa)?.id === s.id} onClick={() => aSalaDe(proyecto, s)}>{s.nombre.replace('Laboratorio de ', 'Lab. ').replace(' del Coliseo', '')}</button>)}
          </div>
          {salaDeMesa(proyecto.mesa) && !conNumero(proyecto.mesa) && <p className="sub-n" style={{ marginTop: 6 }}>Número interno {proyecto.mesa} (automático).</p>}
          {editando && esNueva(proyecto.mesa) && <p className="sub-n" style={{ marginTop: 10 }}>Para eliminar la ubicación {proyecto.mesa}, primero mueva este proyecto a otra mesa.</p>}
        </>)}
        {sel?.mesa && !proyecto && (<>
          <span className="sub-n">{esNueva(sel.mesa) ? 'Ubicación adicional' : esLateral(sel.mesa) || esSinNumero(sel.mesa) ? 'Puesto grande lateral' : sel.mesa === ENTRADA ? 'Pasillo Externo del Coliseo' : `Zona ${zonaDeMesa(sel.mesa)}`}</span>
          <h2>{etiquetaDe(sel.mesa) ? `${etiquetaDe(sel.mesa)} libre` : esSinNumero(sel.mesa) ? `Lateral ${numeroLateral(sel.mesa)} libre` : `${esLateral(sel.mesa) || sel.mesa === ENTRADA || esNueva(sel.mesa) ? 'Puesto' : 'Mesa'} ${sel.mesa} libre`}</h2>
          {editando && (esNueva(sel.mesa) || movida(sel.mesa)) && <div className="acciones-mesa" style={{ marginBottom: 12 }}>
            {esNueva(sel.mesa) && <button className="btn-c peligro" onClick={() => { const m = sel.mesa; setSel(null); quitarPuesto(m, `Ubicación ${m} eliminada.`) }}>Eliminar {etiquetaDe(sel.mesa) ?? `ubicación ${sel.mesa}`}</button>}
            {movida(sel.mesa) && <button className="btn-c sec" onClick={() => quitarPuesto(sel.mesa, `El ${sel.mesa} volvió a su lugar original.`)}>Devolver el puesto a su lugar</button>}
          </div>}
          {banca.length ? (<>
            <p>Ubica aquí un proyecto que está por ubicar:</p>
            <ul className="lista-ubicar">{pagsUbicar.visibles.map(p => (
              <li key={p.id}><span>{p.titulo}{!p.publicado && <span className="chip pend">no vino</span>}</span><button className="btn-c peq" disabled={trabajando} onClick={() => llevar(p, sel.mesa)}>Ubicar aquí</button></li>
            ))}</ul>
            <Paginador p={pagsUbicar} nombre="por ubicar" />
          </>) : <p>No hay proyectos por ubicar. Para traer uno de otra mesa, selecciónalo y usa «Mover a otra mesa».</p>}
        </>)}
      </div>
    </div>

  </>)
}
