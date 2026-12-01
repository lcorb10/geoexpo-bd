import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_ANON_KEY

// Sin .env la app funciona en «modo demostración» con datos de ejemplo marcados.
export const supabase = url && key ? createClient(url, key) : null
export const modoDemo = !supabase
