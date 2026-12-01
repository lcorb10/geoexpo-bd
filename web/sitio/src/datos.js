// Lectura liviana para el sitio público: una sola consulta a la API propia.
export const hayServidor = true

export async function leerProyectos() {
  const r = await fetch((import.meta.env.VITE_API_URL || '') + '/api/publico/proyectos')
  if (!r.ok) throw new Error('HTTP ' + r.status)
  return r.json()
}
