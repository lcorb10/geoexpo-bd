// Mapa de la feria (Coliseo Los Fundadores + laboratorios + pasillo externo).
// El plano es fijo: cada número de mesa tiene su lugar. Lo que cambia es qué proyecto ocupa cada mesa
// (proyectos.mesa), así que mover un grupo es solo cambiarle el número desde el comité.
//
// Coliseo: 3 filas con una línea central y 16 mesas a cada lado (96 en total), numeradas en serpiente:
// en cada fila el lado derecho sube y el izquierdo baja. Vistas desde la entrada, de derecha a izquierda:
//   fila 1: A (1–16, sube) · B (17–32, baja)
//   fila 2: C (33–48, sube) · D (49–64, baja)
//   fila 3: E (65–80, sube) · F (81–96, baja)
// Después de la 96 vienen los puestos grandes laterales (sin mesa), a la izquierda de la zona F, y el
// último número es el puesto del Pasillo Externo del Coliseo, entre las dos entradas (T.A.C.O.). Si llegan más laterales,
// se sube ENTRADA y el del pasillo sigue siendo el último. Los laterales se numeran de abajo (97, junto a la 96)
// hacia arriba. Encima van los laterales sin número (por dentro 151+), que en el plano dicen «Lateral».
// Al otro lado, junto a la zona A, está el lateral derecho: solo puestos sin número (por dentro 161+).
// Los puestos sin número se muestran como «Lateral 1», «Lateral 2»… (primero la columna izquierda, de abajo hacia arriba).

export const POR_LADO = 16
export const MESAS_COLISEO = 96
export const LATERAL_DESDE = 97
export const ENTRADA = 107
export const LATERALES = Array.from({ length: ENTRADA - LATERAL_DESDE }, (_, i) => LATERAL_DESDE + i)
export const SIN_NUMERO_DESDE = 151
export const SIN_NUMERO = [151, 152]
// Orden real de la columna de laterales, de abajo (junto a la 96) hacia arriba: el 97 (KO-LAB) va encima del 104
export const ORDEN_LATERALES = [98, 99, 100, 101, 102, 103, 104, 97, 105, 106]
export const SIN_NUMERO_DER = [161, 162]
const ORDEN_SIN_NUMERO = [...SIN_NUMERO, ...SIN_NUMERO_DER]
export const numeroLateral = m => ORDEN_SIN_NUMERO.indexOf(m) + 1

export const ZONAS_COLISEO = [
  { id: 'A', fila: 0, lado: 'der', desde: 1 },
  { id: 'B', fila: 0, lado: 'izq', desde: 17 },
  { id: 'C', fila: 1, lado: 'der', desde: 33 },
  { id: 'D', fila: 1, lado: 'izq', desde: 49 },
  { id: 'E', fila: 2, lado: 'der', desde: 65 },
  { id: 'F', fila: 2, lado: 'izq', desde: 81 },
]

// Salas fuera del coliseo: sin plano detallado. Por dentro cada proyecto tiene un número (la mesa es única),
// pero a la gente solo se le dice en qué laboratorio está: ese número no se muestra.
// Excepción: las mesas que el profe numeró después del 107 (MESAS_SALA) sí muestran su número.
export const SALAS = [
  { id: 'LM', nombre: 'Laboratorio de Mecánica', sigla: 'Lab', desde: 501 },
  { id: 'LC', nombre: 'Laboratorio de Calor y Ondas', sigla: 'Lab', desde: 601 },
  { id: 'LE', nombre: 'Laboratorio de Electricidad', sigla: 'Lab', desde: 701 },
  { id: 'P', nombre: 'Pasillo Externo del Coliseo', sigla: 'Pasillo', desde: 401 },
]
export const CAPACIDAD_SALA = 99
// Mesas con número fuera del coliseo (lista del profe): número → sala. El 107 está en el plano y además es del pasillo.
export const MESAS_SALA = { 107: 'P', 108: 'LM', 109: 'LM', 110: 'LM', 111: 'LC', 112: 'LM', 113: 'LM', 114: 'LM', 115: 'LM', 116: 'LM' }
export const esMesaDeSala = m => m in MESAS_SALA
// El número se muestra grande (mesa del coliseo o mesa numerada de laboratorio)
export const conNumero = m => (enColiseo(m) || esMesaDeSala(m) || esNueva(m)) && !etiquetaDe(m)

// Filas de la tabla zonas que necesita el mapa (el comité las crea con un botón)
export const ZONAS_DEL_PLANO = [
  ...ZONAS_COLISEO.map((z, i) => ({ id: z.id, nombre: `Coliseo · mesas ${z.desde}–${z.desde + POR_LADO - 1}`, orden: i + 1 })),
  { id: 'LT', nombre: 'Coliseo · puestos laterales', orden: 7 },
  ...SALAS.map((s, i) => ({ id: s.id, nombre: s.nombre, orden: ZONAS_COLISEO.length + i + 3 })),
  { id: 'U', nombre: 'Coliseo · ubicaciones adicionales', orden: 9 },
]

// Mesas ≥ 1000: proyectos sin lugar todavía («por ubicar»)
export const BANCA = 1000

// ── Ubicaciones que el comité crea o arrastra en el plano (tabla puestos_mapa; las carga shared/lib/puestos.js) ──
// Una mesa fija arrastrada conserva su número y su zona: solo cambia dónde se dibuja.
// Una ubicación nueva usa el número que eligió el comité y queda en la zona U (Coliseo · ubicaciones adicionales).
let EXTRA = new Map()
export function fijarPuestos(filas) { EXTRA = new Map((filas ?? []).map(f => [f.mesa, f])) }
export const esNueva = m => EXTRA.get(m)?.nuevo === true
export const movida = m => EXTRA.has(m) && !EXTRA.get(m).nuevo
export const nuevas = () => [...EXTRA.values()].filter(f => f.nuevo).map(f => f.mesa).sort((a, b) => a - b)
// Nombre visible de una ubicación nueva (p. ej. «Lateral 5»); sin nombre se ve su número
export const etiquetaDe = m => (EXTRA.get(m)?.nuevo && EXTRA.get(m).etiqueta) || null
// Números de lateral usados: los cuatro fijos y los que el comité nombró «Lateral N»
export const lateralesUsados = () => [1, 2, 3, 4, ...[...EXTRA.values()].map(f => /^Lateral (\d+)$/.exec(f.etiqueta ?? '')?.[1]).filter(Boolean).map(Number)]
export const lateralSugerido = () => Math.max(...lateralesUsados()) + 1
export const INTERNO_LATERAL = 170     // las ubicaciones «Lateral N» usan por dentro números desde aquí

export const enColiseo = m => m >= 1 && m <= ENTRADA
export const esLateral = m => m >= LATERAL_DESDE && m < ENTRADA
export const esLateralDerecho = m => SIN_NUMERO_DER.includes(m)
export const esSinNumero = m => SIN_NUMERO.includes(m) || esLateralDerecho(m)
// Tiene lugar en el plano del coliseo (con o sin número)
export const enPlano = m => enColiseo(m) || esSinNumero(m) || esNueva(m)
export const salaDeMesa = m => SALAS.find(s => esMesaDeSala(m) ? s.id === MESAS_SALA[m] : m >= s.desde && m < s.desde + CAPACIDAD_SALA) ?? null
export function zonaDeMesa(m) {
  if (esNueva(m)) return 'U'
  if (m === ENTRADA) return 'P'
  if (esLateral(m) || esSinNumero(m)) return 'LT'
  if (enColiseo(m)) return ZONAS_COLISEO[Math.floor((m - 1) / POR_LADO)].id
  return salaDeMesa(m)?.id ?? null
}
// «Coliseo · Zona A» o «Coliseo · puesto lateral»; fuera del coliseo (o en el 107), la sala
export function lugarCorto(m) {
  if (esNueva(m)) return 'Coliseo'
  if (m === ENTRADA) return 'Pasillo Externo del Coliseo'
  if (esLateral(m) || esSinNumero(m)) return 'Coliseo · puesto lateral'
  if (enColiseo(m)) return `Coliseo · Zona ${zonaDeMesa(m)}`
  return salaDeMesa(m)?.nombre ?? null
}
export const porUbicar = m => !enPlano(m) && !salaDeMesa(m)
// Lo que se muestra en vez del número: la mesa en el coliseo, «Lab»/«Pasillo» fuera de él
export const mesaVisible = m => etiquetaDe(m) ? etiquetaDe(m) : conNumero(m) ? String(m) : esSinNumero(m) ? `Lateral ${numeroLateral(m)}` : salaDeMesa(m)?.sigla ?? '—'
// «Mesa 12 · Zona A» en el coliseo; solo el nombre del laboratorio fuera de él (o «Mesa 108 · Laboratorio…»)
export function lugarVisible(m, zonaId) {
  if (esNueva(m)) return `${etiquetaDe(m) ?? 'Puesto ' + m} · Coliseo`
  if (m === ENTRADA) return `Puesto ${m} · Pasillo Externo del Coliseo`
  if (esLateral(m)) return `Puesto ${m} · Lateral, junto a la zona F`
  if (esLateralDerecho(m)) return `Lateral ${numeroLateral(m)} · junto a la zona A`
  if (esSinNumero(m)) return `Lateral ${numeroLateral(m)} · junto a la zona F`
  if (esMesaDeSala(m)) return `Mesa ${m} · ${salaDeMesa(m).nombre}`
  return enColiseo(m) ? `Mesa ${m} · Zona ${zonaId ?? zonaDeMesa(m)}` : salaDeMesa(m)?.nombre ?? 'Por ubicar'
}

// Primer número libre de una sala (para mandar un proyecto a un laboratorio o al pasillo)
export function libreEnSala(sala, ocupadas) {
  for (let m = sala.desde; m < sala.desde + CAPACIDAD_SALA; m++) if (!ocupadas.has(m)) return m
  return null
}
export function libreEnBanca(ocupadas) {
  let m = BANCA
  while (ocupadas.has(m)) m++
  return m
}

// ── Geometría del plano (unidades del SVG) ──
export const PLANO = { ancho: 900, alto: 640, mesaW: 50, mesaH: 24, paso: 30, arriba: 92 }
const centroFila = f => PLANO.ancho - 150 - f * 280      // fila 1 a la derecha, como en el croquis

// Posición en el plano: la guardada por el comité si existe; si no, la fija del croquis
export function posicionMesa(m) {
  const f = EXTRA.get(m)
  if (f?.nuevo) return { x: f.x, y: f.y, w: PLANO.mesaW, h: PLANO.mesaH, zona: 'U' }
  const fija = posicionFija(m)
  return f ? { ...fija, x: f.x, y: f.y } : fija
}
export function posicionFija(m) {
  if (m === ENTRADA) return { ...PUESTO_ENTRADA, zona: 'P' }
  if (esLateralDerecho(m)) {
    const { x, w, h, paso } = PUESTO_LATERAL_DER
    return { x, y: PLANO.arriba + SIN_NUMERO_DER.indexOf(m) * paso, w, h, zona: 'LT' }
  }
  if (esLateral(m) || esSinNumero(m)) {
    // Columna de abajo hacia arriba: primero los numerados (97 abajo) y encima los sin número
    const { x, w, h, paso } = PUESTO_LATERAL
    const columna = [...ORDEN_LATERALES, ...LATERALES.filter(n => !ORDEN_LATERALES.includes(n))]
    const total = columna.length + SIN_NUMERO.length
    const largo = (POR_LADO - 1) * PLANO.paso + PLANO.mesaH
    const p = Math.min(paso, (largo - h) / Math.max(1, total - 1))
    const i = esLateral(m) ? columna.indexOf(m) : columna.length + SIN_NUMERO.indexOf(m)
    return { x, y: PLANO.arriba + largo - h - i * p, w, h, zona: 'LT' }
  }
  const z = ZONAS_COLISEO[Math.floor((m - 1) / POR_LADO)]
  const k = m - z.desde                                    // 0 … 15 en el sentido de la numeración
  const i = z.lado === 'der' ? POR_LADO - 1 - k : k        // índice de arriba hacia abajo
  const cx = centroFila(z.fila)
  const x = z.lado === 'der' ? cx + 10 : cx - 10 - PLANO.mesaW
  return { x, y: PLANO.arriba + i * PLANO.paso, w: PLANO.mesaW, h: PLANO.mesaH, zona: z.id }
}
export const columnaZona = z => {
  const cx = centroFila(z.fila)
  return { x: z.lado === 'der' ? cx + 10 + PLANO.mesaW / 2 : cx - 10 - PLANO.mesaW / 2, centro: cx }
}
// Recinto alrededor de las mesas, como en los mapas de concierto. Norte arriba; en el muro sur (abajo)
// hay dos entradas, una a cada lado, y el escenario queda en el centro, entre ellas. Las mesas se dibujan desplazadas por `mesas`.
// La pared norte está 110 más arriba que en el croquis: entre ella y las zonas queda un pasillo superior para puestos
export const PASILLO_NORTE = 110
export const RECINTO = {
  ancho: 1180, alto: 1040 + PASILLO_NORTE,
  recinto: { x: 20, y: 110, w: 1140, h: 840 + PASILLO_NORTE, r: 150 },
  gradas: { arriba: 230 + PASILLO_NORTE, abajo: 830 + PASILLO_NORTE, ancho: 48, margen: 34 },
  cancha: { x: 96, y: 180, w: 988, h: 720 + PASILLO_NORTE },
  escenario: { x: 470, y: 822 + PASILLO_NORTE, w: 240, h: 62 },
  entradas: { w: 90, xs: [300, 880] },
  mesas: { x: 120, y: 190 + PASILLO_NORTE },
}
// Línea punteada que separa el pasillo superior de las zonas (coordenadas de las mesas)
export const SEPARADOR_NORTE = 12
// Puestos grandes laterales: columna a la izquierda de la zona F (coordenadas de las mesas)
export const PUESTO_LATERAL = { x: 4, w: 54, h: 34, paso: 47 }
// Línea que separa la columna de laterales de la zona F
export const SEPARADOR_LATERAL = 82
// Lateral derecho: columna a la derecha de la zona A, con su propia línea
export const PUESTO_LATERAL_DER = { x: 868, w: 54, h: 34, paso: 47 }
export const SEPARADOR_LATERAL_DER = 852
// Puesto del pasillo externo: centrado, por fuera del muro sur, entre las dos entradas (coordenadas de las mesas)
export const PUESTO_ENTRADA = { x: 443, y: 772, w: 54, h: 26 }
export const MESAS = [...Array.from({ length: ENTRADA }, (_, i) => i + 1), ...SIN_NUMERO, ...SIN_NUMERO_DER]
// Puestos del croquis original (donde encaja el imán del «Editar plano»)
export const ranuras = () => MESAS.map(m => ({ m, ...posicionFija(m) }))
// Todo lo que se dibuja: las mesas fijas y las ubicaciones nuevas
export const mesasDelPlano = () => [...MESAS, ...nuevas()]

// ¿Se puede usar este número para una ubicación nueva? Devuelve el motivo si no (null = libre).
// ocupadas: números de mesa que ya tienen proyecto
export function motivoNumero(m, ocupadas) {
  if (!Number.isInteger(m) || m < 1 || m >= BANCA) return `Escriba un número entre 1 y ${BANCA - 1}.`
  if (MESAS.includes(m)) return `El ${m} ya es un puesto fijo del plano.`
  if (esNueva(m)) return `Ya existe la ubicación ${m}.`
  if (esMesaDeSala(m)) return `El ${m} es una mesa de ${salaDeMesa(m).nombre}.`
  if (salaDeMesa(m)) return `Los números ${salaDeMesa(m).desde}+ son de ${salaDeMesa(m).nombre}.`
  if (ocupadas?.has(m)) return `El ${m} ya lo tiene un proyecto.`
  return null
}
// Primer número libre para sugerir (después de los que ya usa la feria)
export function numeroSugerido(ocupadas, desde = 117) {
  for (let m = desde; m < BANCA; m++) if (!motivoNumero(m, ocupadas)) return m
  return null
}
// Límites del plano en coordenadas de las mesas (para no arrastrar fuera del dibujo)
export function limitarAlPlano(x, y, w, h) {
  const { ancho, alto, mesas: o } = RECINTO
  return { x: Math.round(Math.min(Math.max(x, -o.x + 8), ancho - o.x - w - 8)), y: Math.round(Math.min(Math.max(y, -o.y + 8), alto - o.y - h - 8)) }
}
