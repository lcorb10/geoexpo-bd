// Utilidades del panel: CSV (Excel en español usa «;»), descargas y PIN.

export function parsearCSV(texto) {
  const lineas = texto.replace(/^﻿/, '').split(/\r?\n/).filter(l => l.trim())
  if (!lineas.length) return []
  const sep = (lineas[0].match(/;/g) || []).length > (lineas[0].match(/,/g) || []).length ? ';' : ','
  const celdas = l => {
    const out = []; let cur = '', q = false
    for (let i = 0; i < l.length; i++) {
      const ch = l[i]
      if (q) { if (ch === '"' && l[i + 1] === '"') { cur += '"'; i++ } else if (ch === '"') q = false; else cur += ch }
      else if (ch === '"') q = true
      else if (ch === sep) { out.push(cur.trim()); cur = '' }
      else cur += ch
    }
    out.push(cur.trim()); return out
  }
  const cab = celdas(lineas[0]).map(c => c.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').trim())
  return lineas.slice(1).map(l => Object.fromEntries(celdas(l).map((v, i) => [cab[i], v])))
}

export function aCSV(filas, columnas) {
  const esc = v => { const s = v == null ? '' : String(v); return /[;"\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s }
  return '﻿' + [columnas.map(c => c[1]).join(';'), ...filas.map(f => columnas.map(c => esc(typeof c[0] === 'function' ? c[0](f) : f[c[0]])).join(';'))].join('\r\n')
}

export function descargar(nombre, contenido, tipo = 'text/csv;charset=utf-8') {
  const url = URL.createObjectURL(new Blob([contenido], { type: tipo }))
  const a = Object.assign(document.createElement('a'), { href: url, download: nombre })
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000)
}

// PIN de 4 dígitos con el generador criptográfico del navegador; evita 0000, 1234 y repetidos
export function pinAleatorio(usados = new Set()) {
  for (;;) {
    const n = crypto.getRandomValues(new Uint32Array(1))[0] % 10000
    const pin = String(n).padStart(4, '0')
    if (/^(\d)\1{3}$/.test(pin) || '0123456789'.includes(pin) || '9876543210'.includes(pin) || usados.has(pin)) continue
    return pin
  }
}

// Mensaje legible para el comité a partir de un error de Supabase o de la red (nunca el texto crudo en inglés si se puede evitar)
export function motivo(e) {
  const m = (e?.message || String(e || '')).toLowerCase()
  if ((typeof navigator !== 'undefined' && navigator.onLine === false) || /failed to fetch|networkerror|load failed|network request/.test(m))
    return 'No hay conexión con el servidor. Revisa el wifi y vuelve a intentar.'
  if (/jwt|permission denied|row-level security|not allowed/.test(m)) return 'Tu sesión no tiene permiso para esto. Sal y vuelve a entrar con tu correo del comité.'
  if (/duplicate key|already exists/.test(m)) return 'Ya existe un registro con ese dato.'
  return 'Error del servidor: ' + (e?.message || 'desconocido') + '.'
}
// Primer error de varias respuestas de Supabase (o null si todas salieron bien)
export const primerError = (...res) => res.find(r => r?.error)?.error ?? null

export const norm = s =>(s ?? '').toString().toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').trim()
export const pct = n => n == null ? '—' : Number(n).toLocaleString('es-CO', { maximumFractionDigits: 1 }) + ' %'
export const AREAS = ['Mecánica', 'Electromagnetismo', 'Calor y Ondas', 'Física Moderna', 'Biofísica', 'Geofísica']
export const CATEGORIAS = ['Primaria', 'Bachillerato', 'Universitario']
// «no confirmado» queda oculto en el sitio y fuera del reparto de evaluadores
export const ESTADOS = ['confirmado', 'por confirmar', 'no confirmado']
// Los colegios visitantes exponen pero no se evalúan
export const SIN_EVALUAR = 'Colegio invitado'

// Reduce una foto a máx. 1200 px de lado y la convierte a WebP (≈150–300 KB): carga rápido en el celular
export async function reducirImagen(archivo, lado = 1200, calidad = 0.82) {
  const bmp = await createImageBitmap(archivo)
  const k = Math.min(1, lado / Math.max(bmp.width, bmp.height))
  const c = Object.assign(document.createElement('canvas'), { width: Math.round(bmp.width * k), height: Math.round(bmp.height * k) })
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height)
  bmp.close?.()
  return await new Promise((ok, mal) => c.toBlob(b => b ? ok(b) : mal(new Error('No se pudo procesar la imagen')), 'image/webp', calidad))
}

// NRC: códigos numéricos separados por coma, espacio o punto y coma
export const parsearNRCs = t => [...new Set((t ?? '').split(/[\s,;]+/).map(s => s.trim()).filter(Boolean))]

// ── Encabezados flexibles (Google Forms usa la pregunta como encabezado) ──
// Cada columna del CSV se asigna al primer campo que la reconozca; el orden evita choques
// («Foto del proyecto» es imagen, no título).
const CAMPOS = [
  ['imagen', ['imagen', 'foto', 'fotografia']],
  ['mesa', ['mesa']],
  ['nrc', ['nrc']],
  ['integrantes', ['integrantes', 'estudiantes', 'nombres de los']],
  ['institucion', ['institucion', 'colegio', 'universidad']],
  ['asignatura', ['asignatura', 'materia']],
  ['zona', ['zona']],
  ['area', ['area']],
  ['modalidad', ['modalidad']],
  ['categoria', ['categoria', 'nivel']],
  ['profesores', ['profesor', 'docente']],
  ['video', ['video', 'youtube']],
  ['requisitos', ['requisito', 'necesita']],
  ['estado', ['estado']],
  ['titulo', ['titulo', 'nombre del proyecto', 'proyecto']],
]
export function canonizar(filas) {
  if (!filas.length) return { filas: [], mapa: {} }
  const libres = Object.keys(filas[0]), mapa = {}
  for (const [campo, claves] of CAMPOS) {
    const h = libres.find(h => claves.some(c => h === c || h.includes(c)))
    if (h) { mapa[campo] = h; libres.splice(libres.indexOf(h), 1) }
  }
  return { mapa, filas: filas.map(f => Object.fromEntries(Object.entries(mapa).map(([c, h]) => [c, (f[h] ?? '').trim()]))) }
}

// ── Fotos de Google Drive (enlaces que guarda Google Forms) ──
export const idDrive = url => (url || '').match(/(?:\/d\/|[?&]id=)([\w-]{20,})/)?.[1] ?? null
// Primer enlace de la celda (Forms separa varios archivos con coma)
export const primerEnlace = celda => (celda || '').split(/[\s,]+/).find(s => /^https?:\/\//i.test(s)) ?? null
export function candidatosImagen(url) {
  const id = idDrive(url)
  return id ? [`https://lh3.googleusercontent.com/d/${id}=w1600`, `https://drive.google.com/thumbnail?id=${id}&sz=w1600`] : [url]
}
// URL para mostrar directamente si no se pudo copiar (requiere compartir «cualquier persona con el enlace»)
export const enlaceVisible = url => { const id = idDrive(url); return id ? `https://drive.google.com/thumbnail?id=${id}&sz=w1200` : url }
