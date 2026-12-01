// Abre la base de Render SOLO para la IP pública actual de este computador (para verla con DBeaver).
// Reemplaza la lista anterior: la IP de otra red deja de tener acceso.
// La IP se consulta en el momento y no se guarda en ningún archivo del repositorio.
//
// Requisitos: Render CLI con sesión iniciada (`render login`), que deja su token en ~/.render/cli.yaml.
// Uso:   node herramientas/permitir-mi-ip-render.mjs            → permite solo la IP actual
//        node herramientas/permitir-mi-ip-render.mjs --cerrar   → vuelve a cerrar la base a internet
import { readFileSync } from 'node:fs'
import { homedir } from 'node:os'

const BASE_ID = process.env.RENDER_POSTGRES_ID || 'dpg-dc78tvbrjlhs7398qgm0-a'
const cfg = readFileSync(homedir() + '/.render/cli.yaml', 'utf8')
const token = /\n\s+key:\s*(\S+)/.exec(cfg)?.[1]
if (!token) { console.error('No hay sesión del Render CLI. Corra primero: render login'); process.exit(1) }

const cerrar = process.argv.includes('--cerrar')
let lista = []
if (!cerrar) {
  const ip = (await (await fetch('https://api.ipify.org')).text()).trim()
  if (!/^\d{1,3}(\.\d{1,3}){3}$/.test(ip)) { console.error('No se pudo obtener la IP pública'); process.exit(1) }
  lista = [{ cidrBlock: ip + '/32', description: 'Equipo de la demo (DBeaver)' }]
}
const r = await fetch('https://api.render.com/v1/postgres/' + BASE_ID, {
  method: 'PATCH',
  headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
  body: JSON.stringify({ ipAllowList: lista }),
})
if (!r.ok) { console.error('Render respondió', r.status, await r.text()); process.exit(1) }
console.log(cerrar ? 'Base de Render cerrada a internet.' : 'Listo: la base de Render acepta conexiones solo desde la IP actual de este PC.')
