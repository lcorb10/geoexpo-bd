// Carga de los scripts sql/01…06 cuando la base está vacía.
// En docker-compose no hace falta (el contenedor de PostgreSQL los corre solo al crear el volumen).
// En un PostgreSQL administrado (Render) no hay scripts de inicialización: con INICIALIZAR_BD=true
// la app los ejecuta una sola vez, la primera vez que arranca y no encuentra las tablas.
import { readdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { pool } from './db.js'

export async function inicializarSiHaceFalta(dirSql) {
  if (process.env.INICIALIZAR_BD !== 'true') return
  const { rows } = await pool.query(`select to_regclass('public.proyectos') is not null as existe`)
  if (rows[0].existe) { console.log('Base ya inicializada'); return }
  const archivos = (await readdir(dirSql)).filter(f => /^\d\d_.*\.sql$/.test(f)).sort()
  const cliente = await pool.connect()
  try {
    for (const f of archivos) {
      console.log('Ejecutando', f)
      await cliente.query(await readFile(join(dirSql, f), 'utf8'))
    }
    console.log('Base inicializada con', archivos.length, 'scripts')
  } finally {
    cliente.release()
  }
}
