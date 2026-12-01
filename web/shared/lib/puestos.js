import { useSyncExternalStore } from 'react'
import { supabase } from './supabase.js'
import { fijarPuestos } from './mapa.js'

// Posiciones del plano guardadas por el comité (tabla puestos_mapa, migración 013).
// Se cargan una vez por app y quedan en una copia local para abrir el mapa sin señal.
// Mientras no hay datos (o si la tabla aún no existe), el plano usa sus posiciones fijas.
const K = 'geoexpo-puestos'
let filas = (() => { try { return JSON.parse(localStorage.getItem(K)) ?? [] } catch { return [] } })()
fijarPuestos(filas)
const oyentes = new Set()
let pedido = null

function publicar(nuevas) {
  filas = nuevas
  fijarPuestos(filas)
  try { localStorage.setItem(K, JSON.stringify(filas)) } catch { /* sin almacenamiento */ }
  oyentes.forEach(f => f())
}

export function recargarPuestos() {
  if (!supabase) return Promise.resolve()
  pedido = supabase.from('puestos_mapa').select('mesa, x, y, nuevo, etiqueta').then(({ data, error }) => { if (!error) publicar(data ?? []) })
  return pedido
}

// Cambios del comité: se ven al instante y luego se guardan
export function cambiarPuestoLocal(fila) { publicar([...filas.filter(f => f.mesa !== fila.mesa), fila]) }
export function quitarPuestoLocal(mesa) { publicar(filas.filter(f => f.mesa !== mesa)) }

const suscribir = f => { oyentes.add(f); if (!pedido) recargarPuestos(); return () => oyentes.delete(f) }
// Hace que el componente se vuelva a dibujar cuando llegan o cambian las posiciones
export const usePuestos = () => useSyncExternalStore(suscribir, () => filas)
