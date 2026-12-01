// Autenticación
//   · Comité: correo + contraseña (verificada en la base con bcrypt) → JWT firmado por la API.
//   · Jurado: nombre + PIN → token de sesión que guarda y valida la propia base (tabla sesiones).
// Ambos viajan en la cabecera  Authorization: Bearer <token>.
import jwt from 'jsonwebtoken'
import { ErrorHttp } from './errores.js'

// En producción el secreto es obligatorio y largo: con un valor conocido cualquiera podría fabricar tokens del comité
const SECRETO = process.env.JWT_SECRETO || (process.env.NODE_ENV === 'production' ? null : 'solo-para-desarrollo-local')
if (!SECRETO || SECRETO.length < 24) {
  console.error('Falta JWT_SECRETO (mínimo 24 caracteres). La API no arranca sin él en producción.')
  process.exit(1)
}
const DURACION = '12h'

export const firmar = usuario => jwt.sign({ sub: usuario.id, email: usuario.email, nombre: usuario.nombre }, SECRETO, { expiresIn: DURACION })

const portador = req => (req.headers.authorization || '').replace(/^Bearer\s+/i, '').trim() || null

// Rutas del comité
export function soloComite(req, _res, next) {
  const t = portador(req)
  if (!t) return next(new ErrorHttp(401, 'Falta iniciar sesión del comité'))
  try {
    req.usuario = jwt.verify(t, SECRETO)
    req.quien = 'comite:' + req.usuario.email
    next()
  } catch {
    next(new ErrorHttp(401, 'La sesión del comité venció o no es válida'))
  }
}

// Rutas del jurado: solo pasa el token; lo valida la base con evaluador_de()
export function tokenJurado(req, _res, next) {
  const t = portador(req)
  if (!t || !/^[0-9a-f-]{36}$/i.test(t)) return next(new ErrorHttp(401, 'sesion_invalida'))
  req.tokenJurado = t
  next()
}
