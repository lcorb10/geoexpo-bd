// Rutas del comité organizador (requieren JWT, salvo el login).
import { Router } from 'express'
import express from 'express'
import { randomBytes } from 'node:crypto'
import { writeFile, unlink } from 'node:fs/promises'
import { join } from 'node:path'
import { q, uno, llamar, transaccion } from '../db.js'
import { envolver, ErrorHttp } from '../errores.js'
import { firmar, soloComite } from '../auth.js'
import { aProyecto, aLista, numeroOnulo } from './formato.js'

export const FOTOS_DIR = process.env.FOTOS_DIR || '/datos/fotos'
export const comite = Router()

// ── Sesión ────────────────────────────────────────────────────────────────
comite.post('/auth/login', envolver(async (req, res) => {
  const { email, clave } = req.body ?? {}
  if (!email || !clave) throw new ErrorHttp(400, 'Envíe email y clave')
  const u = await uno('select * from login_comite($1, $2)', [email, clave])
  if (!u) throw new ErrorHttp(401, 'Correo o contraseña incorrectos')
  res.json({ token: firmar(u), usuario: u })
}))

comite.use(soloComite)

comite.get('/auth/yo', (req, res) => res.json({ id: req.usuario.sub, email: req.usuario.email, nombre: req.usuario.nombre }))

// ── Proyectos (CRUD) ──────────────────────────────────────────────────────

// Convierte lo que manda el panel (textos) a lo que espera el procedimiento guardar_proyecto
async function prepararProyecto(b) {
  const d = {}
  for (const k of ['mesa', 'titulo', 'institucion', 'asignatura_id', 'zona_id', 'area', 'modalidad', 'categoria',
                   'estado', 'publicado', 'video_url', 'requisitos']) if (k in b) d[k] = b[k]
  if ('imagen_url' in b) d.imagen_ruta = b.imagen_url ?? ''
  if ('nrc' in b) {
    const nrc = aLista(b.nrc)[0] ?? null
    d.nrc = nrc ?? ''
    // Un NRC nuevo se registra como curso de la asignatura del proyecto
    if (nrc && b.asignatura_id && !(await uno('select 1 from cursos where nrc = $1', [nrc]))) {
      await q('insert into cursos (nrc, asignatura_id) values ($1, $2) on conflict do nothing', [nrc, b.asignatura_id])
    }
  }
  if ('integrantes' in b) d.integrantes = aLista(b.integrantes)
  if ('profesores' in b) {
    // Acepta ids o nombres; un nombre que no es de ningún docente registrado es un error
    const lista = aLista(b.profesores)
    const ids = []
    const faltan = []
    for (const x of lista) {
      if (/^\d+$/.test(x)) { ids.push(Number(x)); continue }
      const e = await uno(`select id from evaluadores where lower(nombre) = lower($1)
                           or lower(nombre) like lower($1) || ' %' limit 1`, [x])
      if (e) ids.push(e.id); else faltan.push(x)
    }
    if (faltan.length) throw new ErrorHttp(422, `Profesor no registrado como docente: ${faltan.join(', ')}. Créelo en Evaluadores.`)
    d.profesores = ids
  }
  return d
}

async function proyectoPorId(id) {
  const f = await uno('select * from vista_proyectos where id = $1', [id])
  if (!f) throw new ErrorHttp(404, 'El proyecto no existe')
  return aProyecto(f)
}

comite.get('/proyectos', envolver(async (req, res) => {
  const filtros = [], params = []
  if (req.query.estado) { params.push(req.query.estado); filtros.push(`estado = $${params.length}`) }
  if (req.query.zona) { params.push(req.query.zona); filtros.push(`zona_id = $${params.length}`) }
  if (req.query.asignatura_id) { params.push(Number(req.query.asignatura_id)); filtros.push(`asignatura_id = $${params.length}`) }
  if (req.query.buscar) { params.push('%' + req.query.buscar + '%'); filtros.push(`(titulo ilike $${params.length} or integrantes ilike $${params.length})`) }
  const filas = await q(`select * from vista_proyectos ${filtros.length ? 'where ' + filtros.join(' and ') : ''} order by mesa`, params)
  res.json(filas.map(aProyecto))
}))

comite.get('/proyectos/:id', envolver(async (req, res) => res.json(await proyectoPorId(Number(req.params.id)))))

comite.post('/proyectos', envolver(async (req, res) => {
  const d = await prepararProyecto(req.body ?? {})
  if (!d.mesa || !d.titulo) throw new ErrorHttp(400, 'mesa y titulo son obligatorios')
  const { p_id } = await llamar('call guardar_proyecto($1, $2, null)', [d, req.quien])
  res.status(201).json(await proyectoPorId(p_id))
}))

// PUT y PATCH usan el mismo procedimiento: solo cambia los campos enviados
const actualizar = envolver(async (req, res) => {
  const d = await prepararProyecto(req.body ?? {})
  await llamar('call guardar_proyecto($1, $2, $3)', [d, req.quien, Number(req.params.id)])
  res.json(await proyectoPorId(Number(req.params.id)))
})
comite.put('/proyectos/:id', actualizar)
comite.patch('/proyectos/:id', actualizar)

comite.delete('/proyectos/:id', envolver(async (req, res) => {
  const borrado = await transaccion(req.quien, c => c.query('delete from proyectos where id = $1 returning imagen_ruta', [Number(req.params.id)]))
  if (!borrado.rowCount) throw new ErrorHttp(404, 'El proyecto no existe')
  const ruta = borrado.rows[0].imagen_ruta
  if (ruta && !/^https?:/.test(ruta)) await unlink(join(FOTOS_DIR, ruta)).catch(() => {})
  res.status(204).end()
}))

// Importación masiva (CSV ya leído por el panel): crea o actualiza por número de mesa
comite.post('/proyectos/importar', envolver(async (req, res) => {
  const filas = Array.isArray(req.body) ? req.body : req.body?.proyectos
  if (!Array.isArray(filas)) throw new ErrorHttp(400, 'Envíe una lista de proyectos')
  const resultado = []
  for (const f of filas) {
    const d = await prepararProyecto(f)
    const existe = await uno('select id from proyectos where mesa = $1', [d.mesa])
    const { p_id } = await llamar('call guardar_proyecto($1, $2, $3)', [d, req.quien, existe?.id ?? null])
    resultado.push({ id: p_id, mesa: d.mesa, accion: existe ? 'actualizado' : 'creado' })
  }
  res.json(resultado)
}))

// Foto: el cuerpo es la imagen (image/webp, image/jpeg o image/png, máx. 3 MB). Se guarda en el volumen.
comite.put('/proyectos/:id/foto', express.raw({ type: ['image/webp', 'image/jpeg', 'image/png'], limit: '3mb' }), envolver(async (req, res) => {
  const id = Number(req.params.id)
  if (!Buffer.isBuffer(req.body) || !req.body.length) throw new ErrorHttp(415, 'Envíe la imagen como cuerpo (image/webp, image/jpeg o image/png)')
  const anterior = await uno('select mesa, imagen_ruta from proyectos where id = $1', [id])
  if (!anterior) throw new ErrorHttp(404, 'El proyecto no existe')
  const ext = { 'image/webp': 'webp', 'image/jpeg': 'jpg', 'image/png': 'png' }[req.headers['content-type'].split(';')[0]]
  const nombre = `mesa-${anterior.mesa}-${Date.now()}-${randomBytes(3).toString('hex')}.${ext}`
  await writeFile(join(FOTOS_DIR, nombre), req.body)
  await llamar('call guardar_proyecto($1, $2, $3)', [{ imagen_ruta: nombre }, req.quien, id])
  if (anterior.imagen_ruta && !/^https?:/.test(anterior.imagen_ruta)) await unlink(join(FOTOS_DIR, anterior.imagen_ruta)).catch(() => {})
  res.json({ imagen_url: '/fotos/' + nombre, bytes: req.body.length })
}))

comite.delete('/proyectos/:id/foto', envolver(async (req, res) => {
  const id = Number(req.params.id)
  const anterior = await uno('select imagen_ruta from proyectos where id = $1', [id])
  if (!anterior) throw new ErrorHttp(404, 'El proyecto no existe')
  await llamar('call guardar_proyecto($1, $2, $3)', [{ imagen_ruta: '' }, req.quien, id])
  if (anterior.imagen_ruta && !/^https?:/.test(anterior.imagen_ruta)) await unlink(join(FOTOS_DIR, anterior.imagen_ruta)).catch(() => {})
  res.status(204).end()
}))

// ── Evaluadores (CRUD) ────────────────────────────────────────────────────
const SQL_EVALUADORES = `
  select e.id, e.nombre, e.correo, e.activo, e.cupo, e.minimo, e.laboratorio, e.pin_hash is not null as tiene_pin,
         coalesce((select array_agg(ea.asignatura_id order by ea.asignatura_id) from evaluador_asignaturas ea where ea.evaluador_id = e.id), '{}') as asignaturas,
         coalesce((select array_agg(c.nrc order by c.nrc) from cursos c where c.evaluador_id = e.id), '{}') as nrcs,
         coalesce((select jsonb_object_agg(a.laboratorio, a.cantidad) from apoyos_laboratorio a where a.evaluador_id = e.id), '{}') as apoyo_lab,
         av.asignadas, av.hechas
    from evaluadores e join avance_evaluadores av on av.evaluador_id = e.id`

async function evaluadorPorId(id) {
  const e = await uno(SQL_EVALUADORES + ' where e.id = $1', [id])
  if (!e) throw new ErrorHttp(404, 'El evaluador no existe')
  return e
}

comite.get('/evaluadores', envolver(async (req, res) => {
  const soloActivos = req.query.activo === 'true'
  res.json(await q(SQL_EVALUADORES + (soloActivos ? ' where e.activo' : '') + ' order by e.nombre'))
}))
comite.get('/evaluadores/:id', envolver(async (req, res) => res.json(await evaluadorPorId(Number(req.params.id)))))

// Guarda los datos del evaluador y sus listas (asignaturas, NRC, apoyo a laboratorios) en una transacción
async function guardarEvaluador(c, id, b) {
  const campos = ['nombre', 'correo', 'activo', 'cupo', 'minimo', 'laboratorio'].filter(k => k in b)
  if (campos.length) {
    const valores = campos.map(k => (['cupo', 'minimo'].includes(k) ? numeroOnulo(b[k]) : k === 'correo' ? (b[k] || null)?.toLowerCase() ?? null : k === 'laboratorio' ? b[k] || null : b[k]))
    const r = await c.query(`update evaluadores set ${campos.map((k, i) => `${k} = $${i + 2}`).join(', ')} where id = $1`, [id, ...valores])
    if (!r.rowCount) throw new ErrorHttp(404, 'El evaluador no existe')
  }
  if ('asignaturas' in b) {
    await c.query('delete from evaluador_asignaturas where evaluador_id = $1', [id])
    await c.query('insert into evaluador_asignaturas select $1, unnest($2::int[])', [id, b.asignaturas ?? []])
  }
  if ('nrcs' in b) {
    const nrcs = aLista(b.nrcs)
    await c.query('update cursos set evaluador_id = null where evaluador_id = $1 and not (nrc = any($2))', [id, nrcs])
    for (const nrc of nrcs) {
      const r = await c.query('update cursos set evaluador_id = $1 where nrc = $2', [id, nrc])
      if (!r.rowCount) {
        // NRC nuevo: se crea como curso de la primera asignatura que dicta el evaluador
        const a = await c.query('select asignatura_id from evaluador_asignaturas where evaluador_id = $1 order by asignatura_id limit 1', [id])
        if (!a.rowCount) throw new ErrorHttp(422, `El NRC ${nrc} no existe: marque primero la asignatura que dicta el evaluador`)
        await c.query('insert into cursos (nrc, asignatura_id, evaluador_id) values ($1, $2, $3)', [nrc, a.rows[0].asignatura_id, id])
      }
    }
  }
  if ('apoyo_lab' in b) {
    await c.query('delete from apoyos_laboratorio where evaluador_id = $1', [id])
    for (const [lab, n] of Object.entries(b.apoyo_lab ?? {})) {
      if (Number(n) > 0) await c.query('insert into apoyos_laboratorio values ($1, $2, $3)', [id, lab, Number(n)])
    }
  }
}

comite.post('/evaluadores', envolver(async (req, res) => {
  const b = req.body ?? {}
  if (!b.nombre?.trim()) throw new ErrorHttp(400, 'El nombre es obligatorio')
  const id = await transaccion(req.quien, async c => {
    const { rows } = await c.query('insert into evaluadores (nombre) values ($1) returning id', [b.nombre.trim()])
    await guardarEvaluador(c, rows[0].id, { ...b, nombre: b.nombre.trim() })
    if (b.pin) await c.query('select fijar_pin($1, $2)', [rows[0].id, String(b.pin)])
    return rows[0].id
  })
  res.status(201).json(await evaluadorPorId(id))
}))

const editarEvaluador = envolver(async (req, res) => {
  const id = Number(req.params.id)
  await transaccion(req.quien, c => guardarEvaluador(c, id, req.body ?? {}))
  res.json(await evaluadorPorId(id))
})
comite.put('/evaluadores/:id', editarEvaluador)
comite.patch('/evaluadores/:id', editarEvaluador)

comite.put('/evaluadores/:id/pin', envolver(async (req, res) => {
  await q('select fijar_pin($1, $2)', [Number(req.params.id), String(req.body?.pin ?? '')])
  res.status(204).end()
}))

comite.delete('/evaluadores/:id', envolver(async (req, res) => {
  const r = await transaccion(req.quien, c => c.query('delete from evaluadores where id = $1', [Number(req.params.id)]))
  if (!r.rowCount) throw new ErrorHttp(404, 'El evaluador no existe')
  res.status(204).end()
}))

// ── Catálogos: zonas, asignaturas y cursos ────────────────────────────────
comite.put('/zonas/:id', envolver(async (req, res) => {
  const { nombre, orden } = req.body ?? {}
  const z = await uno(`insert into zonas (id, nombre, orden) values (upper($1), $2, coalesce($3, 0))
                       on conflict (id) do update set nombre = excluded.nombre, orden = coalesce($3, zonas.orden) returning *`,
    [req.params.id, nombre || 'Zona ' + req.params.id.toUpperCase(), numeroOnulo(orden)])
  res.json(z)
}))
comite.delete('/zonas/:id', envolver(async (req, res) => {
  await q('delete from zonas where id = $1', [req.params.id]); res.status(204).end()
}))

comite.post('/asignaturas', envolver(async (req, res) => {
  const { nombre, evaluable = true } = req.body ?? {}
  res.status(201).json(await uno('insert into asignaturas (nombre, evaluable) values ($1, $2) returning *', [nombre, evaluable]))
}))
comite.patch('/asignaturas/:id', envolver(async (req, res) => {
  const { nombre, activa, evaluable } = req.body ?? {}
  const a = await uno(`update asignaturas set nombre = coalesce($2, nombre), activa = coalesce($3, activa), evaluable = coalesce($4, evaluable)
                       where id = $1 returning *`, [Number(req.params.id), nombre ?? null, activa ?? null, evaluable ?? null])
  if (!a) throw new ErrorHttp(404, 'La asignatura no existe')
  res.json(a)
}))
comite.delete('/asignaturas/:id', envolver(async (req, res) => {
  await q('delete from asignaturas where id = $1', [Number(req.params.id)]); res.status(204).end()
}))

comite.get('/cursos', envolver(async (_req, res) => res.json(await q(`
  select c.nrc, c.asignatura_id, a.nombre as asignatura, c.evaluador_id, e.nombre as profesor
    from cursos c join asignaturas a on a.id = c.asignatura_id left join evaluadores e on e.id = c.evaluador_id order by c.nrc`))))
comite.post('/cursos', envolver(async (req, res) => {
  const { nrc, asignatura_id, evaluador_id = null } = req.body ?? {}
  res.status(201).json(await uno('insert into cursos values ($1, $2, $3) returning *', [nrc, asignatura_id, evaluador_id]))
}))
comite.delete('/cursos/:nrc', envolver(async (req, res) => {
  await q('delete from cursos where nrc = $1', [req.params.nrc]); res.status(204).end()
}))

// ── Asignaciones y reparto ────────────────────────────────────────────────
comite.get('/asignaciones', envolver(async (_req, res) => res.json(await q(`
  select a.*, exists (select 1 from evaluaciones e where e.proyecto_id = a.proyecto_id and e.evaluador_id = a.evaluador_id) as evaluada
    from asignaciones a order by proyecto_id, evaluador_id`))))

// Ajuste a mano: agrega una o varias parejas (el trigger valida cada una)
comite.post('/asignaciones', envolver(async (req, res) => {
  const pares = Array.isArray(req.body) ? req.body : [req.body]
  const creadas = await transaccion(req.quien, async c => {
    let n = 0
    for (const p of pares) {
      const r = await c.query(`insert into asignaciones (proyecto_id, evaluador_id, origen) values ($1, $2, 'manual')
                               on conflict do nothing`, [p.proyecto_id, p.evaluador_id])
      n += r.rowCount
    }
    return n
  })
  res.status(201).json({ creadas: creadas })
}))

comite.delete('/asignaciones/:proyecto_id/:evaluador_id', envolver(async (req, res) => {
  const r = await transaccion(req.quien, c => c.query('delete from asignaciones where proyecto_id = $1 and evaluador_id = $2',
    [Number(req.params.proyecto_id), Number(req.params.evaluador_id)]))
  if (!r.rowCount) throw new ErrorHttp(404, 'Esa asignación no existe')
  res.status(204).end()
}))

// Reparto completo en una sola transacción (procedimiento guardar_reparto)
comite.post('/reparto', envolver(async (req, res) => {
  const pares = req.body?.pares
  if (!Array.isArray(pares)) throw new ErrorHttp(400, 'Envíe { pares: [{proyecto_id, evaluador_id}, …] }')
  const r = await llamar('call guardar_reparto($1, $2, null, null)', [JSON.stringify(pares), req.quien])
  res.json({ borradas: r.p_borradas, insertadas: r.p_insertadas })
}))

// ── Evaluaciones, resultados y premios ────────────────────────────────────
comite.get('/evaluaciones', envolver(async (req, res) => {
  const params = [], filtros = []
  if (req.query.proyecto_id) { params.push(Number(req.query.proyecto_id)); filtros.push(`e.proyecto_id = $${params.length}`) }
  if (req.query.evaluador_id) { params.push(Number(req.query.evaluador_id)); filtros.push(`e.evaluador_id = $${params.length}`) }
  res.json(await q(`select e.id, e.proyecto_id, e.evaluador_id, v.nombre as evaluador, e.porcentaje, e.destacar,
                           notas_json(e.id) as respuestas, e.creada, e.actualizada
                      from evaluaciones e join evaluadores v on v.id = e.evaluador_id
                     ${filtros.length ? 'where ' + filtros.join(' and ') : ''} order by e.proyecto_id, v.nombre`, params))
}))

comite.delete('/evaluaciones/:id', envolver(async (req, res) => {
  const r = await transaccion(req.quien, c => c.query('delete from evaluaciones where id = $1', [Number(req.params.id)]))
  if (!r.rowCount) throw new ErrorHttp(404, 'La evaluación no existe')
  res.status(204).end()
}))

comite.get('/resultados', envolver(async (_req, res) => res.json(await q('select * from resultados order by mesa'))))
comite.get('/ranking', envolver(async (_req, res) => res.json(await q('select * from ranking_general order by puesto'))))
comite.get('/avance', envolver(async (_req, res) => res.json(await q('select * from avance_evaluadores order by nombre'))))

comite.post('/resultados/finalizar', envolver(async (req, res) => {
  const r = await llamar('call finalizar_resultados($1, null)', [req.quien])
  const ganadores = await q(`select pr.puesto, pr.proyecto_id, p.mesa, p.titulo, r.promedio
                               from premios pr join proyectos p on p.id = pr.proyecto_id join resultados r on r.proyecto_id = p.id
                              where pr.resultado = 'Ganador' order by pr.puesto`)
  res.json({ ganadores: r.p_ganadores, lista: ganadores })
}))

comite.get('/premios', envolver(async (_req, res) => res.json(await q('select * from premios order by resultado, puesto nulls last'))))
comite.put('/premios/:proyecto_id', envolver(async (req, res) => {
  const { resultado, puesto = null } = req.body ?? {}
  const p = await transaccion(req.quien, c => c.query(`
    insert into premios (proyecto_id, resultado, puesto, origen) values ($1, $2, $3, 'manual')
    on conflict (proyecto_id) do update set resultado = excluded.resultado, puesto = excluded.puesto, origen = 'manual', elegido = now()
    returning *`, [Number(req.params.proyecto_id), resultado, numeroOnulo(puesto)]))
  res.json(p.rows[0])
}))
comite.delete('/premios/:proyecto_id', envolver(async (req, res) => {
  await transaccion(req.quien, c => c.query('delete from premios where proyecto_id = $1', [Number(req.params.proyecto_id)]))
  res.status(204).end()
}))

// ── Rúbrica ───────────────────────────────────────────────────────────────
comite.put('/rubrica', envolver(async (req, res) => {
  await llamar('call guardar_rubrica($1, $2)', [req.body ?? {}, req.quien])
  res.json((await uno('select rubrica_json() as config')).config)
}))

// ── Plano del coliseo ─────────────────────────────────────────────────────
comite.put('/puestos-mapa/:mesa', envolver(async (req, res) => {
  const { x, y, nuevo = false, etiqueta = null } = req.body ?? {}
  res.json(await uno(`insert into puestos_mapa (mesa, x, y, nuevo, etiqueta) values ($1, $2, $3, $4, $5)
                      on conflict (mesa) do update set x = excluded.x, y = excluded.y, nuevo = excluded.nuevo, etiqueta = excluded.etiqueta
                      returning *`, [Number(req.params.mesa), x, y, nuevo, etiqueta || null]))
}))
comite.delete('/puestos-mapa/:mesa', envolver(async (req, res) => {
  await q('delete from puestos_mapa where mesa = $1', [Number(req.params.mesa)]); res.status(204).end()
}))

// ── Auditoría ─────────────────────────────────────────────────────────────
comite.get('/auditoria', envolver(async (req, res) => {
  const params = [Math.min(Number(req.query.limite) || 50, 500)]
  let filtro = ''
  if (req.query.tabla) { params.push(req.query.tabla); filtro = 'where tabla = $2' }
  res.json(await q(`select * from auditoria ${filtro} order by id desc limit $1`, params))
}))
