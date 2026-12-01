// Configuración compartida: cada app (sitio, jurado, comite) tiene su propia carpeta,
// su propio build y se publica por separado. Comparten /shared y /public.
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { fileURLToPath } from 'node:url'

const raiz = fileURLToPath(new URL('.', import.meta.url))

// base: ruta donde la sirve el contenedor de la app (sitio en /, jurado en /jurado/, comité en /comite/)
export function configurar(app, puerto, base = '/') {
  return defineConfig({
    base,
    root: raiz + app,
    envDir: raiz,
    publicDir: raiz + 'public',
    plugins: [react()],
    resolve: { alias: { '@shared': raiz + 'shared' } },
    // En desarrollo, /api y /fotos se envían a la API (npm run dev en app/)
    server: { port: puerto, strictPort: true, proxy: { '/api': 'http://localhost:3000', '/fotos': 'http://localhost:3000' } },
    preview: { port: puerto, strictPort: true },
    build: { outDir: raiz + 'dist/' + app, emptyOutDir: true },
  })
}
