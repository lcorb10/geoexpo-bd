import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@shared/styles/tokens.css'
import './site.css'

// /mapa es la página para ubicarse el día de la feria; todo lo demás es la portada.
// Cada una se carga aparte para que /mapa abra rápido en el celular.
const pagina = location.pathname.replace(/\/+$/, '') === '/mapa' ? import('./Ubicador.jsx') : import('./Inicio.jsx')
pagina.then(({ default: Pagina }) => createRoot(document.getElementById('root')).render(<StrictMode><Pagina /></StrictMode>))
