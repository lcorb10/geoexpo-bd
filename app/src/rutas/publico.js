// Rutas públicas (sitio y datos de solo lectura que usan las tres apps) y del jurado.
import { Router } from 'express'
import { q, uno } from '../db.js'
import { envolver, ErrorHttp } from '../errores.js'
import { tokenJurado } from '../auth.js'
import { aProyecto, urlImagen } from './formato.js'

export const publico = Router()

publico.get('/salud', envolver(async (_req, res) => {
  const r = await uno('select now() as hora, current_database() as base')
  res.json({ ok: true, ...r })
}))

// Proyectos visibles en el sitio (vista_proyectos: proyecto + asignatura + zona + integrantes)
publico.get('/publico/proyectos', envolver(async (_req, res) => {
  const filas = await q(`select * from vista_proyectos where publicado and estado <> 'no confirmado' order by mesa`)
  res.json(filas.map(f => {
    const p = aProyecto(f)
    delete p.profesores; delete p.profesor_ids; delete p.asignados; delete p.requisitos
    return p
  }))
}))

publico.get('/zonas', envolver(async (_req, res) => res.json(await q('select * from zonas order by orden, id'))))
publico.get('/asignaturas', envolver(async (_req, res) => res.json(await q('select * from asignaturas order by nombre'))))
publico.get('/laboratorios', envolver(async (_req, res) => res.json(await q('select * from laboratorios order by codigo'))))
publico.get('/puestos-mapa', envolver(async (_req, res) => res.json(await q('select mesa, x, y, nuevo, etiqueta from puestos_mapa order by mesa'))))
publico.get('/rubrica', envolver(async (_req, res) => res.json((await uno('select rubrica_json() as config')).config)))

// ── Jurado ────────────────────────────────────────────────────────────────
export const jurado = Router()

jurado.get('/evaluadores', envolver(async (_req, res) => res.json(await q('select * from listar_evaluadores()'))))

jurado.post('/ingresar', envolver(async (req, res) => {
  const { evaluador_id, pin } = req.body ?? {}
  if (!Number.isInteger(evaluador_id) || typeof pin !== 'string') throw new ErrorHttp(400, 'Envíe evaluador_id (número) y pin (texto)')
  const { token } = await uno('select ingresar($1, $2) as token', [evaluador_id, pin])
  if (!token) throw new ErrorHttp(401, 'PIN incorrecto')
  const ev = await uno('select id, nombre from evaluadores where id = $1', [evaluador_id])
  res.json({ token, evaluador: ev })
}))

jurado.get('/recorrido', tokenJurado, envolver(async (req, res) => {
  const filas = await q('select * from mi_recorrido($1)', [req.tokenJurado])
  res.json(filas.map(f => ({ ...f, imagen_url: urlImagen(f.imagen_ruta) })))
}))

jurado.post('/evaluaciones', tokenJurado, envolver(async (req, res) => {
  const { proyecto_id, respuestas, destacar } = req.body ?? {}
  if (!Number.isInteger(proyecto_id) || !respuestas || typeof respuestas !== 'object') {
    throw new ErrorHttp(400, 'Envíe proyecto_id y respuestas: {"C1": 1–5, …}')
  }
  const { porcentaje } = await uno('select enviar_evaluacion($1, $2, $3, $4) as porcentaje',
    [req.tokenJurado, proyecto_id, respuestas, !!destacar])
  res.status(201).json({ porcentaje })
}))

jurado.post('/salir', tokenJurado, envolver(async (req, res) => {
  await q('select salir($1)', [req.tokenJurado])
  res.status(204).end()
}))
