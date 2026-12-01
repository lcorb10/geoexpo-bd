// Configuración compartida: cada app (sitio, jurado, comite) tiene su propia carpeta,
// su propio build y se publica por separado. Comparten /shared y /public.
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { fileURLToPath } from 'node:url'

const raiz = fileURLToPath(new URL('.', import.meta.url))

export function configurar(app, puerto) {
  return defineConfig({
    root: raiz + app,
    envDir: raiz,
    publicDir: raiz + 'public',
    plugins: [react()],
    resolve: { alias: { '@shared': raiz + 'shared' } },
    server: { port: puerto, strictPort: true },
    preview: { port: puerto, strictPort: true },
    build: { outDir: raiz + 'dist/' + app, emptyOutDir: true },
  })
}
