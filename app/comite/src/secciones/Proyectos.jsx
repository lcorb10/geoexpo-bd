import { useCallback, useEffect, useMemo, useState } from 'react'
import { supabase } from '@shared/lib/supabase.js'
import { Paginador, Pestanas, usePaginas } from '../paginas.jsx'
import FichaProyecto from './FichaProyecto.jsx'
import { SALAS, ENTRADA, MESAS_COLISEO, esLateral, esSinNumero, esNueva, etiquetaDe, salaDeMesa, porUbicar } from '@shared/lib/mapa.js'
import { parsearCSV, canonizar, primerEnlace, candidatosImagen, enlaceVisible, aCSV, descargar, norm, reducirImagen, motivo, primerError, parsearNRCs, AREAS, CATEGORIAS, ESTADOS } from '../util.js'
import { usePuestos } from '@shared/lib/puestos.js'

const PLANTILLA_COLS = [['mesa', 'mesa'], ['titulo', 'titulo'], ['integrantes', 'integrantes'], ['institucion', 'institucion'], ['asignatura', 'asignatura'], ['nrc', 'nrc'], ['zona', 'zona'], ['area', 'area'], ['modalidad', 'modalidad'], ['categoria', 'categoria'], ['profesores', 'profesores'], ['video', 'video'], ['requisitos', 'requisitos'], ['estado', 'estado'], ['imagen', 'imagen']]
const CHIP_ESTADO = { 'por confirmar': 'pend', 'no confirmado': 'mal' }

// Filtros de la lista: cada uno es [clave, texto, prueba(p, extra)]
const F_ESTADO = [['sin-mesa', 'Sin mesa (por ubicar)', p => porUbicar(p.mesa)], ['confirmado', 'Confirmado', p => p.estado === 'confirmado'],
  ['por confirmar', 'Por confirmar', p => p.estado === 'por confirmar'], ['no confirmado', 'No confirmado', p => p.estado === 'no confirmado'],
  ['oculto', 'Oculto en el sitio', p => !p.publicado], ['visible', 'Visible en el sitio', p => p.publicado]]
const lugarDe = m => porUbicar(m) ? 'banca' : esNueva(m) ? 'nueva' : m <= MESAS_COLISEO ? 'coliseo' : esLateral(m) || esSinNumero(m) ? 'lateral' : m === ENTRADA ? 'P' : salaDeMesa(m)?.id ?? 'banca'
const F_LUGAR = [['coliseo', 'Coliseo (mesas 1–96)'], ['lateral', 'Puestos laterales'], ['nueva', 'Ubicaciones adicionales'], ...SALAS.map(s => [s.id, s.nombre]), ['banca', 'Sin lugar (por ubicar)']]
  .map(([k, txt]) => [k, txt, p => lugarDe(p.mesa) === k])
const F_FALTA = [['foto', 'Sin foto', p => !p.imagen_url], ['profesor', 'Sin profesor', p => !p.profesores], ['nrc', 'Sin NRC', p => !p.nrc],
  ['asignatura', 'Sin asignatura', p => !p.asignatura_id], ['evaluador', 'Sin evaluador asignado', (p, x) => !x.asignados.has(p.id)]]
const SIN_FILTROS = { q: '', estado: '', lugar: '', asig: '', falta: '' }

export default function Proyectos() {
  usePuestos()
  const [asig, setAsig] = useState([])
  const [zonas, setZonas] = useState([])
  const [lista, setLista] = useState(null)
  const [texto, setTexto] = useState('')
  const [msg, setMsg] = useState(null)
  const [borrar, setBorrar] = useState(null)
  const [nuevaZona, setNuevaZona] = useState({ id: '', nombre: '' })
  const [subiendo, setSubiendo] = useState(null)
  const [progreso, setProgreso] = useState(null)
  const [errorCarga, setErrorCarga] = useState(null)
  const [pestana, setPestana] = useState('lista')
  const [ficha, setFicha] = useState(null)          // null · { nuevo: true } · proyecto a editar
  const [filtros, setFiltros] = useState(SIN_FILTROS)
  const [asignados, setAsignados] = useState(new Set())

  const cargar = useCallback(async () => {
    let a, z, p, s
    try {
      [a, z, p, s] = await Promise.all([
        supabase.from('asignaturas').select('*').order('nombre'),
        supabase.from('zonas').select('*').order('orden'),
        supabase.from('proyectos').select('*, asignaturas(nombre)').order('mesa'),
        supabase.from('asignaciones').select('proyecto_id'),
      ])
    } catch (e) { setErrorCarga(motivo(e)); return }
    const err = primerError(a, z, p)
    if (err) { setErrorCarga(motivo(err)); return }
    setErrorCarga(null)
    setAsig(a.data ?? []); setZonas(z.data ?? []); setLista(p.data ?? [])
    if (!s.error) setAsignados(new Set((s.data ?? []).map(x => x.proyecto_id)))
  }, [])
  useEffect(() => { cargar() }, [cargar])

  const filtrada = useMemo(() => {
    const q = norm(filtros.q), x = { asignados }
    const prueba = (fs, k) => !k ? null : fs.find(f => f[0] === k)?.[2]
    const [fe, fl, ff] = [prueba(F_ESTADO, filtros.estado), prueba(F_LUGAR, filtros.lugar), prueba(F_FALTA, filtros.falta)]
    return (lista ?? []).filter(p =>
      (!q || String(p.mesa) === q || [p.titulo, p.integrantes, p.institucion, p.profesores, p.nrc].some(c => norm(c).includes(q))) &&
      (!fe || fe(p, x)) && (!fl || fl(p, x)) && (!ff || ff(p, x)) &&
      (!filtros.asig || (filtros.asig === 'ninguna' ? !p.asignatura_id : String(p.asignatura_id) === filtros.asig)))
  }, [lista, filtros, asignados])
  const pags = usePaginas(filtrada, [filtros])
  const fijar = (k, v) => setFiltros(f => ({ ...f, [k]: v }))
  const hayFiltro = Object.values(filtros).some(Boolean)
  const cuenta = fn => (lista ?? []).filter(p => fn(p, { asignados })).length

  // Validación fila por fila: nada de texto libre en asignatura, área, modalidad ni categoría.
  // Encabezados flexibles (Google Forms) · mesa opcional: si falta, se reutiliza la del mismo título o se asigna la siguiente libre.
  const { filas, mapa } = useMemo(() => {
    const { filas: crudas, mapa } = canonizar(parsearCSV(texto))
    const porTitulo = Object.fromEntries((lista ?? []).map(p => [norm(p.titulo), p.mesa]))
    const ocupadas = new Set([...(lista ?? []).map(p => p.mesa), ...crudas.map(f => parseInt(f.mesa, 10)).filter(n => n > 0)])
    let siguiente = Math.max(0, ...ocupadas) + 1
    const resultado = crudas.map((f, i) => {
      const errores = []
      let mesa = parseInt(f.mesa, 10), mesaAuto = false
      if (!f.mesa) { mesa = porTitulo[norm(f.titulo)] ?? siguiente++; mesaAuto = true }
      if (!(mesa > 0)) errores.push('mesa debe ser un número')
      if (!f.titulo) errores.push('falta el título')
      const a = f.asignatura ? asig.find(x => norm(x.nombre) === norm(f.asignatura)) : null
      if (f.asignatura && !a) errores.push(`asignatura «${f.asignatura}» no está en la lista`)
      const area = f.area ? AREAS.find(x => norm(x) === norm(f.area)) : null
      if (f.area && !area) errores.push(`área «${f.area}» no válida`)
      const mod = (f.modalidad || '').toUpperCase().replace(/^MODALIDAD\s*/, '').trim().slice(0, 1)
      if (mod && !['A', 'B'].includes(mod)) errores.push('modalidad debe ser A o B')
      const cat = f.categoria ? CATEGORIAS.find(x => norm(x) === norm(f.categoria)) : null
      if (f.categoria && !cat) errores.push(`categoría «${f.categoria}» no válida`)
      const zona = (f.zona || '').toUpperCase().trim() || null
      // Un proyecto puede mezclar estudiantes de varios NRC: «2093, 2095»
      const nrcs = parsearNRCs(f.nrc)
      if (nrcs.some(n => !/^[0-9A-Za-z-]{2,12}$/.test(n))) errores.push(`NRC «${f.nrc}» no válido`)
      const estado = f.estado ? ESTADOS.find(x => norm(x) === norm(f.estado)) : 'confirmado'
      if (!estado) errores.push(`estado «${f.estado}» no válido`)
      const imagen = primerEnlace(f.imagen)
      return { n: i + 2, errores, mesaAuto, imagen, asignatura: a?.nombre, fila: { mesa, titulo: f.titulo, integrantes: f.integrantes || null, institucion: f.institucion || null,
        asignatura_id: a?.id ?? null, nrc: nrcs.join(', ') || null, zona_id: zona, area: area ?? null, modalidad: mod || null, categoria: cat ?? null,
        profesores: f.profesores || null, video_url: primerEnlace(f.video), requisitos: f.requisitos || null, estado, publicado: estado !== 'no confirmado' } }
    })
    return { filas: resultado, mapa }
  }, [texto, asig, lista])
  const validas = filas.filter(f => !f.errores.length)
  const conFoto = validas.filter(f => f.imagen).length

  // Copia una foto a Supabase (reducida); si el origen no lo permite, la deja enlazada
  const traerFoto = async (mesa, id, url) => {
    for (const fuente of candidatosImagen(url)) {
      try {
        const r = await fetch(fuente, { mode: 'cors', credentials: 'omit' })
        if (!r.ok) continue
        const blob = await r.blob()
        if (!blob.type.startsWith('image/')) continue
        const reducida = await reducirImagen(blob)
        const ruta = `mesa-${mesa}-${Date.now()}.webp`
        const { error } = await supabase.storage.from('proyectos').upload(ruta, reducida, { contentType: 'image/webp', upsert: true })
        if (error) continue
        await supabase.from('proyectos').update({ imagen_url: supabase.storage.from('proyectos').getPublicUrl(ruta).data.publicUrl }).eq('id', id)
        return 'copiada'
      } catch { /* origen sin permiso de lectura (CORS) o privado: probar el siguiente */ }
    }
    await supabase.from('proyectos').update({ imagen_url: enlaceVisible(url) }).eq('id', id)
    return 'enlazada'
  }

  const importar = async () => {
    setMsg(null)
    const zonasNuevas = [...new Set(validas.map(f => f.fila.zona_id).filter(Boolean))].filter(z => !zonas.some(x => x.id === z))
    if (zonasNuevas.length) {
      const { error } = await supabase.from('zonas').insert(zonasNuevas.map((id, k) => ({ id, nombre: 'Zona ' + id, orden: zonas.length + k + 1 })))
      if (error) { setMsg(['mal', 'No se pudieron crear las zonas. ' + motivo(error)]); return }
    }
    const { error } = await supabase.from('proyectos').upsert(validas.map(f => f.fila), { onConflict: 'mesa' })
    if (error) { setMsg(['mal', 'No se pudo importar. ' + motivo(error)]); return }

    const fotos = validas.filter(f => f.imagen)
    const cuenta = { copiada: 0, enlazada: 0 }, enlazadas = []
    if (fotos.length) {
      const { data: ids } = await supabase.from('proyectos').select('id, mesa').in('mesa', fotos.map(f => f.fila.mesa))
      const idDe = Object.fromEntries((ids ?? []).map(p => [p.mesa, p.id]))
      for (let k = 0; k < fotos.length; k++) {
        setProgreso({ hecho: k, total: fotos.length })
        const f = fotos[k]
        if (!idDe[f.fila.mesa]) continue
        const r = await traerFoto(f.fila.mesa, idDe[f.fila.mesa], f.imagen)
        cuenta[r]++; if (r === 'enlazada') enlazadas.push(f.fila.mesa)
      }
      setProgreso(null)
    }
    const auto = validas.filter(f => f.mesaAuto).length
    setMsg([cuenta.enlazada ? 'info' : 'ok',
      `Se importaron ${validas.length} proyectos${auto ? ` (${auto} con mesa asignada automáticamente)` : ''}${zonasNuevas.length ? ` y se crearon las zonas ${zonasNuevas.join(', ')}` : ''}.` +
      (fotos.length ? ` Fotos: ${cuenta.copiada} copiadas a la plataforma${cuenta.enlazada ? `, ${cuenta.enlazada} quedaron enlazadas a Drive (mesas ${enlazadas.join(', ')}). Si no se ven, comparte la carpeta de Drive con «Cualquier persona con el enlace» y vuelve a importar.` : '.'}` : '')])
    setTexto(''); cargar()
  }

  const leerArchivo = e => {
    const f = e.target.files?.[0]; if (!f) return
    const r = new FileReader(); r.onload = () => setTexto(String(r.result)); r.readAsText(f, 'utf-8'); e.target.value = ''
  }
  const alternar = async p => {
    const { error } = await supabase.from('proyectos').update({ publicado: !p.publicado }).eq('id', p.id)
    if (error) setMsg(['mal', `No se pudo ${p.publicado ? 'ocultar' : 'publicar'} la mesa ${p.mesa}. ` + motivo(error)])
    cargar()
  }
  const eliminar = async p => {
    if (borrar !== p.id) { setBorrar(p.id); return }
    const { error } = await supabase.from('proyectos').delete().eq('id', p.id)
    setBorrar(null); setMsg(error ? ['mal', 'No se pudo eliminar. ' + motivo(error)] : ['ok', `Mesa ${p.mesa} eliminada, con sus asignaciones y evaluaciones.`]); cargar()
  }
  const subirFoto = async (p, archivo) => {
    if (!archivo) return
    setSubiendo(p.id); setMsg(null)
    try {
      const blob = await reducirImagen(archivo)
      const ruta = `mesa-${p.mesa}-${Date.now()}.webp`
      const { error } = await supabase.storage.from('proyectos').upload(ruta, blob, { contentType: 'image/webp', upsert: true })
      if (error) throw error
      const { data } = supabase.storage.from('proyectos').getPublicUrl(ruta)
      const viejo = p.imagen_url?.split('/proyectos/')[1]
      await supabase.from('proyectos').update({ imagen_url: data.publicUrl }).eq('id', p.id)
      if (viejo) await supabase.storage.from('proyectos').remove([viejo])
      setMsg(['ok', `Foto de la mesa ${p.mesa} guardada (${Math.round(blob.size / 1024)} KB).`])
    } catch (e) { setMsg(['mal', 'No se pudo subir la foto. ' + motivo(e)]) }
    setSubiendo(null); cargar()
  }
  const quitarFoto = async p => {
    // Primero se suelta la foto del proyecto; el archivo solo se borra si eso funcionó
    const { error } = await supabase.from('proyectos').update({ imagen_url: null }).eq('id', p.id)
    if (error) { setMsg(['mal', 'No se pudo quitar la foto. ' + motivo(error)]); return }
    const ruta = p.imagen_url?.split('/proyectos/')[1]
    if (ruta) await supabase.storage.from('proyectos').remove([ruta])
    setMsg(['ok', `Foto de la mesa ${p.mesa} quitada.`]); cargar()
  }
  const agregarZona = async e => {
    e.preventDefault()
    const id = nuevaZona.id.toUpperCase().trim(); if (!id) return
    const { error } = await supabase.from('zonas').upsert({ id, nombre: nuevaZona.nombre.trim() || 'Zona ' + id, orden: zonas.find(z => z.id === id)?.orden ?? zonas.length + 1 })
    if (error) setMsg(['mal', 'No se guardó la zona. ' + motivo(error)]); else { setNuevaZona({ id: '', nombre: '' }); cargar() }
  }

  return (<>
    <header className="cm-cab">
      <div><span className="etq">Lista de la feria</span><h1 className="grito">Proyectos</h1></div>
      <div className="fila" style={{ gap: 14, alignItems: 'center' }}>
        <span className="sub-n">{lista ? `${lista.length} registrados · ${lista.filter(p => p.publicado).length} visibles en el sitio` : ''}</span>
        <button className="btn-c" disabled={!lista} onClick={() => setFicha({ nuevo: true })}>+ Crear proyecto</button>
      </div>
    </header>
    {ficha && <FichaProyecto proyecto={ficha.nuevo ? null : ficha} lista={lista ?? []} asig={asig} alCerrar={() => setFicha(null)}
      alGuardar={texto => { setFicha(null); setMsg(['ok', texto]); setPestana('lista'); cargar() }} />}
    {msg && <p className={'msg ' + msg[0]} role="status">{msg[1]}</p>}
    {errorCarga && <div className="msg mal fila" role="alert" style={{ justifyContent: 'space-between' }}><span>No se pudo leer la lista de proyectos: lo que ves abajo puede no estar al día. {errorCarga}</span><button className="btn-c peq sec" onClick={cargar}>Reintentar</button></div>}

    <Pestanas etiqueta="Secciones de proyectos" actual={pestana} alCambiar={setPestana}
      opciones={[['lista', 'Lista', lista?.length], ['importar', 'Importar CSV'], ['zonas', 'Zonas', zonas.length]]} />

    {pestana === 'importar' && <div className="panel">
      <h2>Importar desde Excel (CSV)</h2>
      <p>Desde Excel («Guardar como → CSV») o Google Forms/Sheets («Archivo → Descargar → CSV»). Se reconocen columnas como mesa, título del proyecto, integrantes, institución, asignatura, NRC, zona, área, modalidad, categoría, profesores, video, requisitos, estado y foto. Los de estado «no confirmado» quedan ocultos en el sitio y fuera del reparto. La mesa es opcional: si falta, se asigna la siguiente libre. La asignatura debe coincidir con la lista (en Forms, usa una pregunta de lista desplegable).</p>
      <details className="ayuda"><summary>Cómo recoger las fotos con Google Forms</summary>
        <ol>
          <li>En el formulario, agrega una pregunta «Foto del grupo» de tipo «Subir archivo» (solo imágenes, 1 archivo, máx. 10 MB).</li>
          <li>Cuando cierres el formulario, abre en Drive la carpeta de respuestas y compártela con «Cualquier persona con el enlace · Lector».</li>
          <li>En las respuestas, «Ver en Hojas de cálculo» → «Archivo → Descargar → CSV», y pégalo aquí.</li>
          <li>El panel copia cada foto a la plataforma (reducida para el celular). Después puedes volver a dejar la carpeta privada.</li>
        </ol>
      </details>
      <div className="fila" style={{ marginBottom: 12 }}>
        <label className="btn-c">Elegir archivo CSV<input type="file" accept=".csv,text/csv" hidden onChange={leerArchivo} /></label>
        <button className="btn-c sec" onClick={() => descargar('plantilla-proyectos.csv', aCSV([{ mesa: 1, titulo: 'Generador de Faraday', integrantes: 'Ana Pérez; Luis Gómez', institucion: 'Uninorte', asignatura: asig[1]?.nombre ?? 'Física Eléctrica', nrc: '2045', zona: 'A', area: 'Electromagnetismo', modalidad: 'A', categoria: 'Universitario' }], PLANTILLA_COLS))}>Descargar plantilla</button>
      </div>
      <label className="campo">…o pega aquí el contenido<textarea value={texto} onChange={e => setTexto(e.target.value)} placeholder={'mesa;titulo;integrantes;institucion;asignatura;nrc;zona;area;modalidad;categoria\n1;Generador de Faraday;Ana Pérez;Uninorte;Física Eléctrica;2045;A;Electromagnetismo;A;Universitario'} /></label>
      {filas.length > 0 && (<>
        <p className="sub-n" style={{ marginTop: 12 }}>Columnas reconocidas: {Object.entries(mapa).map(([c, h]) => `${c} ← «${h}»`).join(' · ') || 'ninguna'}</p>
        <div className="tabla-c" style={{ marginTop: 14, maxHeight: 340, overflowY: 'auto' }}><table>
          <thead><tr><th>Fila</th><th>Mesa</th><th>Título</th><th>Asignatura</th><th>NRC</th><th>Zona</th><th>Foto</th><th>Estado</th></tr></thead>
          <tbody>{filas.map(f => (
            <tr key={f.n}><td className="dato">{f.n}</td><td className="dato">{f.fila.mesa || '—'}{f.mesaAuto && <span className="sub-n"> auto</span>}</td><td>{f.fila.titulo}</td><td>{f.asignatura ?? '—'}</td><td>{f.fila.nrc ?? '—'}</td><td>{f.fila.zona_id ?? '—'}</td><td>{f.imagen ? 'Sí' : '—'}</td>
              <td>{f.errores.length ? <span className="chip mal" title={f.errores.join(' · ')}>{f.errores[0]}</span> : <span className="chip ok">Lista</span>}</td></tr>
          ))}</tbody>
        </table></div>
        <div className="fila" style={{ marginTop: 14 }}>
          <button className="btn-c" disabled={!validas.length || !!progreso} onClick={importar}>{progreso ? `Copiando fotos… ${progreso.hecho + 1} de ${progreso.total}` : `Importar ${validas.length} ${validas.length === 1 ? 'proyecto' : 'proyectos'}${conFoto ? ` y ${conFoto} fotos` : ''}`}</button>
          {filas.length > validas.length && <span className="sub-n">{filas.length - validas.length} filas con errores no se importarán. Corrígelas y vuelve a pegar.</span>}
        </div>
      </>)}
    </div>}

    {pestana === 'lista' && <div className="panel" id="lista-proyectos">
        <h2>Lista</h2>
        {lista?.length > 0 && <div className="filtros">
          <label className="campo">Buscar<input type="search" value={filtros.q} onChange={e => fijar('q', e.target.value)} placeholder="Título, integrante, profesor, NRC o mesa" /></label>
          <label className="campo">Estado y mesa<select className={filtros.estado ? 'activo' : ''} value={filtros.estado} onChange={e => fijar('estado', e.target.value)}><option value="">Todos</option>{F_ESTADO.map(([k, txt, fn]) => <option key={k} value={k}>{txt} ({cuenta(fn)})</option>)}</select></label>
          <label className="campo">Lugar<select className={filtros.lugar ? 'activo' : ''} value={filtros.lugar} onChange={e => fijar('lugar', e.target.value)}><option value="">Todos</option>{F_LUGAR.map(([k, txt, fn]) => <option key={k} value={k}>{txt} ({cuenta(fn)})</option>)}</select></label>
          <label className="campo">Asignatura<select className={filtros.asig ? 'activo' : ''} value={filtros.asig} onChange={e => fijar('asig', e.target.value)}><option value="">Todas</option>{asig.map(a => <option key={a.id} value={String(a.id)}>{a.nombre} ({cuenta(p => p.asignatura_id === a.id)})</option>)}<option value="ninguna">Sin asignatura ({cuenta(p => !p.asignatura_id)})</option></select></label>
          <label className="campo">Datos faltantes<select className={filtros.falta ? 'activo' : ''} value={filtros.falta} onChange={e => fijar('falta', e.target.value)}><option value="">—</option>{F_FALTA.map(([k, txt, fn]) => <option key={k} value={k}>{txt} ({cuenta(fn)})</option>)}</select></label>
          <button className="btn-c sec" disabled={!hayFiltro} onClick={() => setFiltros(SIN_FILTROS)}>Limpiar</button>
        </div>}
        {lista === null && !errorCarga && <p className="sub-n">Cargando…</p>}
        {lista?.length === 0 && <div className="vacio-c">Todavía no hay proyectos. Impórtalos arriba.</div>}
        {lista?.length > 0 && filtrada.length === 0 && <div className="vacio-c">Ningún proyecto cumple estos filtros.</div>}
        {filtrada.length > 0 && <div className="tabla-c"><table>
          <thead><tr><th>Mesa</th><th>Foto</th><th>Proyecto</th><th>Zona</th><th>En el sitio</th><th><span className="sr">Acciones</span></th></tr></thead>
          <tbody>{pags.visibles.map(p => (
            <tr key={p.id}>
              <td>{porUbicar(p.mesa) ? <span className="chip pend">Sin mesa</span> : <span className="mesa-c dato">{etiquetaDe(p.mesa) ?? p.mesa}</span>}</td>
              <td>
                {p.imagen_url && <img src={p.imagen_url} alt={'Foto del grupo de la mesa ' + p.mesa} className="foto-mini" />}
                <div className="fila" style={{ gap: 6, marginTop: 6, flexWrap: 'nowrap' }}>
                  <label className="btn-c peq sec">{subiendo === p.id ? 'Subiendo…' : p.imagen_url ? 'Cambiar' : 'Subir foto'}<input type="file" accept="image/*" hidden disabled={subiendo === p.id} onChange={e => { subirFoto(p, e.target.files?.[0]); e.target.value = '' }} /></label>
                  {p.imagen_url && <button className="btn-c peq sec" onClick={() => quitarFoto(p)}>Quitar</button>}
                </div>
              </td>
              <td><b>{p.titulo}</b>{CHIP_ESTADO[p.estado] && <> <span className={'chip ' + CHIP_ESTADO[p.estado]}>{p.estado}</span></>}<br /><span className="sub-n">{[p.asignaturas?.nombre, p.nrc && 'NRC ' + p.nrc, p.area, p.modalidad && 'Mod. ' + p.modalidad, p.categoria].filter(Boolean).join(' · ')}</span>
                {(p.profesores || p.requisitos) && <><br /><span className="sub-n">{[p.profesores && 'Prof. ' + p.profesores, p.requisitos && 'Necesita: ' + p.requisitos].filter(Boolean).join(' · ')}</span></>}</td>
              <td>{p.zona_id ?? '—'}</td>
              <td><button className={'chip ' + (p.publicado ? 'ok' : 'pend')} style={{ cursor: 'pointer', border: p.publicado ? 0 : undefined, minHeight: 36 }} aria-pressed={p.publicado} aria-label={`Mesa ${p.mesa} ${p.publicado ? 'visible en el sitio; tocar para ocultar' : 'oculta; tocar para publicar'}`} onClick={() => alternar(p)}>{p.publicado ? 'Visible' : 'Oculto'}</button></td>
              <td><div className="fila" style={{ gap: 6, flexWrap: 'nowrap' }}>
                <button className="btn-c peq" onClick={() => setFicha(p)}>Editar</button>
                <button style={{ minWidth: 112 }} className={'btn-c peq ' + (borrar === p.id ? 'peligro' : 'sec')} onClick={() => eliminar(p)} onBlur={() => setBorrar(null)}>{borrar === p.id ? '¿Seguro? Sí' : 'Eliminar'}</button>
              </div></td>
            </tr>))}</tbody>
        </table></div>}
        <Paginador p={pags} ancla="lista-proyectos" nombre="proyectos" />
    </div>}

    {pestana === 'zonas' && <div className="panel">
        <h2>Zonas</h2>
        <p>El orden define el recorrido sugerido de los evaluadores.</p>
        {zonas.length === 0 ? <p className="sub-n">Aún no hay zonas. Se crean solas al importar, o agrégalas aquí.</p> : (
          <table><thead><tr><th>Zona</th><th>Nombre</th><th className="n">Orden</th></tr></thead>
            <tbody>{zonas.map(z => <tr key={z.id}><td><b>{z.id}</b></td><td>{z.nombre}</td><td className="n">{z.orden}</td></tr>)}</tbody></table>
        )}
        <form className="fila" style={{ marginTop: 14 }} onSubmit={agregarZona}>
          <label className="campo" style={{ width: 90 }}>Letra<input maxLength={3} value={nuevaZona.id} onChange={e => setNuevaZona(z => ({ ...z, id: e.target.value }))} /></label>
          <label className="campo" style={{ flex: 1 }}>Nombre<input placeholder="Pasillo norte" value={nuevaZona.nombre} onChange={e => setNuevaZona(z => ({ ...z, nombre: e.target.value }))} /></label>
          <button className="btn-c" style={{ alignSelf: 'flex-end' }}>Guardar zona</button>
        </form>
    </div>}
  </>)
}
