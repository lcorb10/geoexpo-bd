// Carga de los scripts sql/01…06 cuando la base está vacía, y migraciones de datos.
// En docker-compose no hace falta cargar 01…06 (el contenedor de PostgreSQL los corre solo al crear el volumen).
// En un PostgreSQL administrado (Render) no hay scripts de inicialización: con INICIALIZAR_BD=true
// la app los ejecuta una sola vez, la primera vez que arranca y no encuentra las tablas.
// Después corre sql/migraciones/*.sql en orden. Cada migración es idempotente (se puede repetir sin efecto),
// así una base ya creada recibe las correcciones con solo volver a desplegar.
import { existsSync } from 'node:fs'
import { readdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { pool } from './db.js'

async function ejecutar(dir, patron, etiqueta) {
  if (!existsSync(dir)) return 0
  const archivos = (await readdir(dir)).filter(f => patron.test(f)).sort()
  const cliente = await pool.connect()
  try {
    for (const f of archivos) {
      const r = await cliente.query(await readFile(join(dir, f), 'utf8'))
      const filas = [].concat(r).reduce((n, x) => n + (x.rowCount ?? 0), 0)
      console.log(`${etiqueta} ${f}${etiqueta === 'Migración' ? ` · ${filas} filas` : ''}`)
    }
  } finally {
    cliente.release()
  }
  return archivos.length
}

export async function inicializarSiHaceFalta(dirSql) {
  if (process.env.INICIALIZAR_BD !== 'true') return
  const { rows } = await pool.query(`select to_regclass('public.proyectos') is not null as existe`)
  if (rows[0].existe) console.log('Base ya inicializada')
  else console.log('Base inicializada con', await ejecutar(dirSql, /^\d\d_.*\.sql$/, 'Ejecutando'), 'scripts')
  await ejecutar(join(dirSql, 'migraciones'), /^\d\d_.*\.sql$/, 'Migración')
}
