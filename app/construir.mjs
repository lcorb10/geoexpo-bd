// Construye UNA app para publicarla (lo usa Vercel en cada push a GitHub).
// Uso:  node construir.mjs sitio|jurado|comite   → deja el resultado en <app>/salida
import { execSync } from 'node:child_process'
import { cpSync, rmSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const app = process.argv[2]
if (!['sitio', 'jurado', 'comite'].includes(app)) {
  console.error('Uso: node construir.mjs sitio|jurado|comite')
  process.exit(1)
}
const raiz = fileURLToPath(new URL('.', import.meta.url))
const salida = join(raiz, app, 'salida')

execSync(`npx vite build --config vite.${app}.config.js`, { cwd: raiz, stdio: 'inherit' })
rmSync(salida, { recursive: true, force: true })
cpSync(join(raiz, 'dist', app), salida, { recursive: true })

if (app !== 'jurado') {
  // Cada app lleva solo lo suyo: nada del jurado en el sitio público ni en el comité
  for (const f of ['sw-jurado.js', 'jurado.webmanifest', 'iconos']) rmSync(join(salida, f), { recursive: true, force: true })
}
if (app === 'sitio') {
  const prohibido = /jurado|gx26-mesa-jm54t|evaluador/i
  const revisar = (dir) => {
    for (const n of readdirSync(dir)) {
      const p = join(dir, n)
      if (statSync(p).isDirectory()) revisar(p)
      else if (/\.(html|js|css|json|txt|webmanifest)$/.test(n) && prohibido.test(readFileSync(p, 'utf8'))) {
        console.error(`ALTO: el sitio público menciona al jurado (${p})`)
        process.exit(1)
      }
    }
  }
  revisar(salida)
} else {
  writeFileSync(join(salida, 'robots.txt'), 'User-agent: *\nDisallow: /\n')
}
console.log(`Listo: ${app} → ${salida}`)
