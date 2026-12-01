// Traduce los errores de PostgreSQL a respuestas HTTP. Los mensajes de las funciones,
// procedimientos y triggers (p. ej. «asignacion_invalida: …») se devuelven tal cual.

export class ErrorHttp extends Error {
  constructor(estado, mensaje) { super(mensaje); this.estado = estado }
}

export const envolver = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next)

const POR_CODIGO = {
  '28000': 401,   // sesión inválida
  '42501': 403,   // no permitido (proyecto no asignado)
  '22023': 400,   // dato inválido (PIN, nota)
  '22P02': 400,   // texto que no es número/uuid
  '23502': 400,   // falta un campo obligatorio
  '23505': 409,   // valor repetido (mesa, nombre, correo)
  '23503': 409,   // llave foránea (algo que no existe o que tiene dependientes)
  '23514': 422,   // regla de negocio / CHECK (asignación inválida…)
  'P0002': 404,   // no existe
}

export function manejarError(err, req, res, _next) {
  if (err instanceof ErrorHttp) return res.status(err.estado).json({ error: err.message })
  if (err.type === 'entity.too.large') return res.status(413).json({ error: 'El archivo es demasiado grande (máx. 3 MB).' })
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'El cuerpo no es JSON válido.' })
  if (err.code) {
    let estado = POR_CODIGO[err.code] ?? (err.code.startsWith('22') ? 400 : err.code.startsWith('23') ? 409 : null)
    if (/bloqueado:/.test(err.message)) estado = 423
    // Se devuelve el mensaje (las reglas de negocio lo traen legible), pero no err.detail, que expone valores y estructura
    if (estado) return res.status(estado).json({ error: err.message, codigo: err.code })
  }
  console.error(err)
  res.status(500).json({ error: 'Error interno del servidor' })
}
