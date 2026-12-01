// Cliente de la API propia (/api). Las tres apps hablan solo con la API: nunca con la base de datos.
// pedir() no lanza excepciones: devuelve { data, error }, la misma forma que ya manejan las pantallas.

const BASE = (import.meta.env.VITE_API_URL || '') + '/api'
const CLAVE = 'geoexpo-comite'

// ── Sesión del comité (JWT guardado en el navegador) ─────────────────────
const oyentes = new Set()
let sesion = (() => { try { return JSON.parse(localStorage.getItem(CLAVE)) } catch { return null } })()

export const sesionComite = {
  actual: () => sesion,
  guardar(s) { sesion = s; try { localStorage.setItem(CLAVE, JSON.stringify(s)) } catch { /* sin almacenamiento */ } oyentes.forEach(f => f(s)) },
  cerrar() { sesion = null; try { localStorage.removeItem(CLAVE) } catch { /* nada */ } oyentes.forEach(f => f(null)) },
  escuchar(f) { oyentes.add(f); return () => oyentes.delete(f) },
}

// ── Peticiones ───────────────────────────────────────────────────────────
// opciones: { metodo, cuerpo, token (jurado), binario: Blob }
export async function pedir(ruta, { metodo = 'GET', cuerpo, token, binario } = {}) {
  const headers = {}
  const t = token ?? sesion?.token
  if (t) headers.Authorization = 'Bearer ' + t
  let body
  if (binario) { body = binario; headers['Content-Type'] = binario.type || 'application/octet-stream' }
  else if (cuerpo !== undefined) { body = JSON.stringify(cuerpo); headers['Content-Type'] = 'application/json' }
  try {
    const r = await fetch(BASE + ruta, { method: metodo, headers, body })
    const data = r.status === 204 ? null : await r.json().catch(() => null)
    if (!r.ok) {
      // Token del comité vencido: se cierra la sesión para volver a pedir la contraseña
      if (r.status === 401 && !token && sesion && ruta !== '/auth/login') sesionComite.cerrar()
      return { data: null, error: { message: data?.error || 'HTTP ' + r.status, code: data?.codigo, status: r.status } }
    }
    return { data, error: null }
  } catch (e) {
    return { data: null, error: { message: e.message || 'Failed to fetch' } }
  }
}

// Atajos
export const leer = ruta => pedir(ruta)
export const crear = (ruta, cuerpo) => pedir(ruta, { metodo: 'POST', cuerpo })
export const cambiar = (ruta, cuerpo) => pedir(ruta, { metodo: 'PATCH', cuerpo })
export const poner = (ruta, cuerpo) => pedir(ruta, { metodo: 'PUT', cuerpo })
export const borrar = ruta => pedir(ruta, { metodo: 'DELETE' })

// Varias peticiones en orden; se detiene en el primer error
export async function enOrden(funciones) {
  for (const f of funciones) { const r = await f(); if (r?.error) return r }
  return { data: null, error: null }
}
