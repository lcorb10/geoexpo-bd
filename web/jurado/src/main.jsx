import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import Evaluar from './Evaluar.jsx'
import '@shared/styles/tokens.css'
import '@shared/styles/base.css'

createRoot(document.getElementById('root')).render(<StrictMode><Evaluar /></StrictMode>)

// Guarda la página para que abra sin señal (iPhone y Android, sin instalar nada).
// Solo en la versión publicada: en desarrollo interferiría con la recarga automática.
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => navigator.serviceWorker.register(import.meta.env.BASE_URL + 'sw-jurado.js', { scope: import.meta.env.BASE_URL }).catch(() => {}))
}
