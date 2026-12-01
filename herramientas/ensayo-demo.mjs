// Ensayo automático de la demo (momento 5 del guion) contra la API. Sirve también como plan B en vivo.
// Uso:  node herramientas/ensayo-demo.mjs                       → contra http://localhost:8080
//       node herramientas/ensayo-demo.mjs https://geoexpo-bd.onrender.com
// No deja cambios: borra el proyecto de prueba y la evaluación vuelve a su estado si ya existía.
const BASE = (process.argv[2] || 'http://localhost:8080').replace(/\/$/, '') + '/api'
let fallas = 0
const paso = (n, ok, texto) => { if (!ok) fallas++; console.log(`${ok ? 'OK  ' : 'FALLA'} ${n}. ${texto}`) }
const pedir = async (metodo, ruta, cuerpo, token) => {
  const r = await fetch(BASE + ruta, { method: metodo, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) }, body: cuerpo ? JSON.stringify(cuerpo) : undefined })
  return { status: r.status, datos: r.status === 204 ? null : await r.json().catch(() => null) }
}

// 1. Login del comité
const login = await pedir('POST', '/auth/login', { email: 'admin@geoexpo.local', clave: 'GeoExpo2026!' })
const T = login.datos?.token
paso(1, login.status === 200 && T, `Login del comité → ${login.status}`)

// 2. CRUD de un proyecto
const libre = 40 + Math.floor(Math.random() * 8)
const c = await pedir('POST', '/proyectos', { mesa: libre, titulo: 'Péndulo balístico (demo)', nrc: '10101', zona_id: 'C', integrantes: ['Estudiante demo-1', 'Estudiante demo-2'], profesores: [1] }, T)
paso('2a', c.status === 201, `POST /proyectos → ${c.status} · ${c.datos?.titulo} · integrantes: ${c.datos?.integrantes} · profesor: ${c.datos?.profesores}`)
const id = c.datos?.id
const u = await pedir('PATCH', `/proyectos/${id}`, { titulo: 'Péndulo balístico (demo, editado)' }, T)
paso('2b', u.status === 200 && u.datos?.titulo.includes('editado'), `PATCH /proyectos/${id} → ${u.status} · ${u.datos?.titulo}`)
const g = await pedir('GET', `/proyectos/${id}`, null, T)
paso('2c', g.status === 200, `GET /proyectos/${id} → ${g.status}`)
const d = await pedir('DELETE', `/proyectos/${id}`, null, T)
paso('2d', d.status === 204, `DELETE /proyectos/${id} → ${d.status}`)

// 3. El trigger rechaza que un profesor evalúe a sus propios estudiantes
const a = await pedir('POST', '/asignaciones', { proyecto_id: 1, evaluador_id: 1 }, T)
paso(3, a.status === 422, `POST /asignaciones (Andrea → su propio proyecto) → ${a.status} · ${a.datos?.error}`)

// 4. Transacción: un reparto con una pareja inválida no cambia nada
const antes = (await pedir('GET', '/asignaciones', null, T)).datos.length
const rep = await pedir('POST', '/reparto', { pares: [{ proyecto_id: 6, evaluador_id: 5 }, { proyecto_id: 1, evaluador_id: 1 }] }, T)
const despues = (await pedir('GET', '/asignaciones', null, T)).datos.length
paso(4, rep.status === 422 && antes === despues, `POST /reparto con una pareja inválida → ${rep.status}; asignaciones ${antes} → ${despues} (rollback)`)

// 5. Jurado: Elena entra con PIN y califica un proyecto
const evs = (await pedir('GET', '/jurado/evaluadores')).datos
const elena = evs.find(e => e.nombre.startsWith('Elena'))
const ing = await pedir('POST', '/jurado/ingresar', { evaluador_id: elena.id, pin: '1234' })
const J = ing.datos?.token
const rec = (await pedir('GET', '/jurado/recorrido', null, J)).datos
const objetivo = rec.find(p => p.mi_porcentaje == null) ?? rec[0]
const previo = objetivo.mis_respuestas
const env = await pedir('POST', '/jurado/evaluaciones', { proyecto_id: objetivo.proyecto_id, respuestas: { C1: 5, C2: 4, C3: 5, C4: 4 }, destacar: true }, J)
paso(5, env.status === 201, `Jurado: Elena califica la mesa ${objetivo.mesa} → ${env.status} · porcentaje ${env.datos?.porcentaje}`)

// 6. La auditoría registra el cambio con el usuario del jurado
const aud = (await pedir('GET', '/auditoria?tabla=evaluaciones&limite=1', null, T)).datos[0]
paso(6, aud?.usuario?.startsWith('jurado:'), `Auditoría → ${aud?.operacion} por ${aud?.usuario} · porcentaje ${aud?.despues?.porcentaje}`)

// 7. Procedimiento de resultados
const fin = await pedir('POST', '/resultados/finalizar', null, T)
paso(7, fin.status === 200 && fin.datos?.ganadores === 3, `POST /resultados/finalizar → ${fin.status} · ${fin.datos?.lista?.map(x => `${x.puesto}.º mesa ${x.mesa}`).join(', ')}`)

// Dejar la evaluación como estaba (si ya existía) y cerrar la sesión del jurado
if (previo) await pedir('POST', '/jurado/evaluaciones', { proyecto_id: objetivo.proyecto_id, respuestas: previo }, J)
await pedir('POST', '/jurado/salir', null, J)

// 8. Sitio público
const pub = await pedir('GET', '/publico/proyectos')
paso(8, pub.status === 200 && pub.datos.length > 0, `Sitio público → ${pub.datos.length} proyectos visibles`)

console.log(fallas ? `\n${fallas} paso(s) fallaron` : '\nEnsayo completo: todo respondió como dice el guion')
process.exit(fallas ? 1 : 0)
