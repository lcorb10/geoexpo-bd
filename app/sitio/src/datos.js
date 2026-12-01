// Lectura liviana para el sitio público: una sola consulta con fetch a la API REST de Supabase.
// Evita cargar la librería completa de Supabase (≈ 100 KB comprimidos) solo para leer la lista de proyectos.
const url = import.meta.env.VITE_SUPABASE_URL
const clave = import.meta.env.VITE_SUPABASE_ANON_KEY

export const hayServidor = !!(url && clave)

const CAMPOS = 'id,mesa,titulo,integrantes,institucion,area,modalidad,categoria,imagen_url,video_url,zonas(id,nombre),asignaturas(nombre)'

export async function leerProyectos() {
  const r = await fetch(`${url}/rest/v1/proyectos?select=${encodeURIComponent(CAMPOS)}&order=mesa`, { headers: { apikey: clave } })
  if (!r.ok) throw new Error('HTTP ' + r.status)
  return r.json()
}
