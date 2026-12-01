// Forma de los objetos que devuelve la API (compatible con lo que esperan las apps)

// imagen_ruta guarda el nombre del archivo en el volumen de fotos, o un enlace externo (http…)
export const urlImagen = ruta => !ruta ? null : /^https?:\/\//.test(ruta) ? ruta : '/fotos/' + ruta

export function aProyecto(f) {
  const { imagen_ruta, asignatura, zona, zona_orden, lista_integrantes, ...resto } = f
  return {
    ...resto,
    integrantes_lista: lista_integrantes,
    imagen_url: urlImagen(imagen_ruta),
    asignaturas: asignatura ? { nombre: asignatura } : null,
    zonas: f.zona_id ? { id: f.zona_id, nombre: zona, orden: zona_orden } : null,
  }
}

// Texto «Ana Pérez, Luis Díaz» o lista → lista de nombres
export const aLista = v => Array.isArray(v) ? v.map(String).map(s => s.trim()).filter(Boolean)
  : typeof v === 'string' ? v.split(/[,;\n]| y /).map(s => s.trim()).filter(Boolean) : []

export const numeroOnulo = v => (v === '' || v == null ? null : Number(v))
