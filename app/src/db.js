// Conexión a PostgreSQL. Dentro de Docker el host es el nombre del servicio: «db».
import pg from 'pg'

// numeric y bigint llegan como texto por defecto: se convierten a número (los valores de la feria son pequeños)
pg.types.setTypeParser(pg.types.builtins.NUMERIC, v => (v === null ? null : Number(v)))
pg.types.setTypeParser(pg.types.builtins.INT8, v => (v === null ? null : Number(v)))

export const pool = new pg.Pool({
  host: process.env.PGHOST || 'db',
  port: Number(process.env.PGPORT || 5432),
  database: process.env.PGDATABASE || 'geoexpo',
  user: process.env.PGUSER || 'geoexpo',
  password: process.env.PGPASSWORD,
  max: 10,
  // Conexión externa con SSL si se pide (PGSSL=true); dentro de Docker o la red privada de Render no hace falta
  ssl: process.env.PGSSL === 'true' ? { rejectUnauthorized: false } : undefined,
})

// Consulta simple: devuelve las filas
export async function q(sql, params = []) {
  const { rows } = await pool.query(sql, params)
  return rows
}

export async function uno(sql, params = []) {
  const filas = await q(sql, params)
  return filas[0] ?? null
}

// Varias sentencias en una transacción, con el usuario para la auditoría
export async function transaccion(usuario, fn) {
  const cliente = await pool.connect()
  try {
    await cliente.query('begin')
    await cliente.query('select fijar_usuario($1)', [usuario])
    const r = await fn(cliente)
    await cliente.query('commit')
    return r
  } catch (e) {
    await cliente.query('rollback').catch(() => {})
    throw e
  } finally {
    cliente.release()
  }
}

// Los procedimientos hacen COMMIT por dentro: se llaman fuera de una transacción abierta
export async function llamar(sql, params = []) {
  const { rows } = await pool.query(sql, params)
  return rows[0] ?? {}
}

// Espera a que la base acepte conexiones (el contenedor de la BD tarda en cargar los scripts)
export async function esperarBase(intentos = 30) {
  for (let i = 1; i <= intentos; i++) {
    try { await pool.query('select 1'); return } catch (e) {
      console.log(`Esperando la base (${i}/${intentos}): ${e.code || e.message}`)
      await new Promise(r => setTimeout(r, 2000))
    }
  }
  throw new Error('La base de datos no respondió')
}
