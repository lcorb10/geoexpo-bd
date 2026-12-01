// GeoExpo BD · contenedor de aplicación
// Un solo proceso Express que:
//   · expone la API REST en /api (la única puerta a la base de datos),
//   · documenta la API con Swagger en /docs,
//   · sirve las fotos del volumen en /fotos,
//   · sirve las tres apps web: sitio en /, jurado en /jurado/ y comité en /comite/.
import express from 'express'
import swaggerUi from 'swagger-ui-express'
import { existsSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { esperarBase } from './db.js'
import { manejarError } from './errores.js'
import { publico, jurado } from './rutas/publico.js'
import { comite, FOTOS_DIR } from './rutas/comite.js'
import { openapi } from './openapi.js'
import { inicializarSiHaceFalta } from './inicializar.js'

const PUERTO = Number(process.env.PORT || 3000)
const WEB_DIR = process.env.WEB_DIR || join(process.cwd(), 'web')

const app = express()
app.disable('x-powered-by')
app.use(express.json({ limit: '1mb' }))

// API
app.use('/api', publico)
app.use('/api/jurado', jurado)
app.use('/api', comite)
app.use('/api', (_req, res) => res.status(404).json({ error: 'Ruta no encontrada' }))

// Documentación interactiva
app.get('/openapi.json', (_req, res) => res.json(openapi))
app.use('/docs', swaggerUi.serve, swaggerUi.setup(openapi, { customSiteTitle: 'GeoExpo BD · API' }))

// Fotos guardadas en el volumen
mkdirSync(FOTOS_DIR, { recursive: true })
app.use('/fotos', express.static(FOTOS_DIR, { maxAge: '1d', fallthrough: false }))

// Apps web (compiladas en la imagen). Cada una es una SPA: rutas desconocidas → su index.html
for (const [ruta, carpeta] of [['/jurado', 'jurado'], ['/comite', 'comite'], ['/', 'sitio']]) {
  const dir = join(WEB_DIR, carpeta)
  if (!existsSync(dir)) continue
  app.use(ruta, express.static(dir, { index: 'index.html' }))
  app.get(ruta === '/' ? '*' : ruta + '/*', (_req, res) => res.sendFile(join(dir, 'index.html')))
}

app.use(manejarError)

await esperarBase()
await inicializarSiHaceFalta(process.env.SQL_DIR || join(process.cwd(), 'sql'))
app.listen(PUERTO, () => console.log(`GeoExpo BD escuchando en el puerto ${PUERTO} · API /api · Swagger /docs`))
