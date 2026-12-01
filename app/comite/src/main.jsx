import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import Comite from './Comite.jsx'
import '@shared/styles/tokens.css'
import '@shared/styles/base.css'
import './comite.css'

createRoot(document.getElementById('root')).render(<StrictMode><Comite /></StrictMode>)
