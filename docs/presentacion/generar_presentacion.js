// Genera docs/Presentacion_GeoExpo_BD.pptx con pptxgenjs (deck estructurado: tema, layouts, secciones y notas).
// Uso: node docs/presentacion/generar_presentacion.js <carpeta con capturas>
// Las capturas (sitio, comité, jurado, Swagger) se toman de la app corriendo en local.
const path = require('path')
const fs = require('fs')
const pptxgen = require('pptxgenjs')

const RAIZ = path.resolve(__dirname, '..', '..')
const CAP = process.argv[2] || path.join(__dirname, 'capturas')
const SALIDA = path.join(RAIZ, 'docs', 'Presentacion_GeoExpo_BD.pptx')

// Colores de la marca GeoExpo (design-system/tokens.css)
const COL = {
  noche: '2A0A12', vino: '5C1222', vinoM: '7A1A2C', dorado: 'D9A441', rojo: 'C8102E',
  blanco: 'FFFFFF', tinta: '2A0A12', suave: '6E5A5E', tono: 'F6EEEF', crema: 'FCE5D3',
}
const THEME = {
  name: 'GeoExpo BD', headFontFace: 'Cambria', bodyFontFace: 'Calibri',
  colors: { dk1: COL.noche, lt1: COL.blanco, dk2: COL.vino, lt2: COL.tono, accent1: COL.dorado, accent2: COL.rojo,
    accent3: COL.vinoM, accent4: '2F7D4F', accent5: COL.suave, accent6: 'B26A00', hlink: COL.vinoM, folHlink: COL.vino },
}

const tam = f => { const b = fs.readFileSync(f); return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) } }
// Imagen ajustada a una caja, centrada, sin deformar
function imagen(s, ruta, x, y, w, h, nombre) {
  const t = tam(ruta), r = Math.min(w / t.w, h / t.h)
  const iw = t.w * r, ih = t.h * r
  s.addImage({ path: ruta, x: x + (w - iw) / 2, y: y + (h - ih) / 2, w: iw, h: ih, objectName: nombre })
  return { x: x + (w - iw) / 2, y: y + (h - ih) / 2, w: iw, h: ih }
}
const texto = (s, t, o) => s.addText(t, { isTextBox: true, margin: 0, fontFace: 'Calibri', color: COL.tinta, valign: 'top', ...o })

const pres = new pptxgen()
pres.layout = 'LAYOUT_16x9'          // 10 × 5.625 in
pres.author = 'Equipo GeoExpo BD'
pres.title = 'GeoExpo BD · Proyecto Final de Bases de Datos'
pres.theme = { headFontFace: THEME.headFontFace, bodyFontFace: THEME.bodyFontFace }
const C = pres.SchemeColor

// ── Layouts ──────────────────────────────────────────────────────────────
pres.defineSlideMaster({
  title: 'CONTENIDO',
  background: { color: COL.blanco },
  objects: [
    { text: { text: 'GeoExpo BD · Bases de Datos 202630', options: { x: 0.5, y: 5.2, w: 6, h: 0.25, fontSize: 9, color: COL.suave, fontFace: 'Calibri', margin: 0 } } },
    { placeholder: { options: { name: 'titulo', type: 'title', x: 0.5, y: 0.32, w: 9, h: 0.72, fontFace: 'Cambria', fontSize: 26, bold: true, color: COL.vino, valign: 'middle', margin: 0 }, text: '' } },
  ],
  slideNumber: { x: 9.1, y: 5.2, w: 0.4, h: 0.25, fontSize: 9, color: COL.suave, fontFace: 'Calibri', align: 'right' },
})
pres.defineSlideMaster({
  title: 'OSCURA',
  background: { color: COL.noche },
  objects: [
    { placeholder: { options: { name: 'titulo', type: 'title', x: 0.6, y: 0.5, w: 8.8, h: 0.9, fontFace: 'Cambria', fontSize: 34, bold: true, color: COL.blanco, valign: 'top', margin: 0 }, text: '' } },
  ],
})

const nueva = (layout, seccion) => pres.addSlide({ masterName: layout, sectionTitle: seccion })
const titulo = (s, t) => s.addText(t, { placeholder: 'titulo' })

// ── 1. Portada ───────────────────────────────────────────────────────────
pres.addSection({ title: 'Problema y alcance' })
let s = nueva('OSCURA', 'Problema y alcance')
imagen(s, path.join(RAIZ, 'assets', 'logo-geoexpo-2026-claro.png'), 0.55, 0.75, 3.6, 3.6, 'logo')
texto(s, 'GeoExpo BD', { x: 4.6, y: 1.0, w: 5, h: 0.9, fontFace: 'Cambria', fontSize: 44, bold: true, color: COL.blanco })
texto(s, 'La plataforma que evalúa la feria GeoExpo, con la lógica dentro de PostgreSQL, una API REST propia y contenedores Docker',
  { x: 4.6, y: 1.95, w: 4.9, h: 0.95, fontSize: 16, color: COL.crema })
texto(s, [
  { text: 'Valerie Angulo · Sahory Blanco · Sebastián Corbacho', options: { breakLine: true } },
  { text: 'Juan Díaz · Mateo Gómez · Cristian Viloria' },
], { x: 4.6, y: 3.2, w: 4.9, h: 0.6, fontSize: 13, color: COL.blanco })
texto(s, 'Proyecto Final de Bases de Datos · Universidad del Norte · 202630', { x: 4.6, y: 4.15, w: 4.9, h: 0.3, fontSize: 11, color: COL.dorado })
texto(s, 'geoexpo-bd.onrender.com', { x: 4.6, y: 4.5, w: 4.9, h: 0.3, fontSize: 11, color: COL.crema })
s.addNotes('Persona 1. Saludo y presentación del equipo. GeoExpo BD es la plataforma con la que se evalúa la feria de física y geología de la universidad.')

// ── 2. El problema ───────────────────────────────────────────────────────
s = nueva('CONTENIDO', 'Problema y alcance')
titulo(s, 'Calificar una feria en papel no escala')
const cifras = [['150+', 'proyectos en cuatro sedes'], ['20', 'profesores que califican'], ['1 día', 'para evaluar y premiar']]
cifras.forEach(([n, l], i) => {
  texto(s, n, { x: 0.5, y: 1.3 + i * 1.25, w: 2.6, h: 0.7, fontFace: 'Cambria', fontSize: 40, bold: true, color: COL.rojo })
  texto(s, l, { x: 0.5, y: 1.98 + i * 1.25, w: 3.0, h: 0.3, fontSize: 13, color: COL.suave })
})
s.addShape(pres.shapes.RECTANGLE, { x: 3.7, y: 1.25, w: 5.8, h: 3.75, fill: { color: COL.tono }, line: { type: 'none' }, objectName: 'fondo-problemas' })
const problemas = [
  ['Repartir las mesas', 'sin que un profesor califique a sus propios estudiantes ni se pase de su tiempo'],
  ['Juntar las notas a tiempo', 'cuando cada planilla está en papel y en un lugar distinto del coliseo'],
  ['Elegir a los ganadores', 'promediando a mano, con errores y demoras justo al final de la feria'],
]
problemas.forEach(([t, d], i) => {
  texto(s, t, { x: 4.05, y: 1.5 + i * 1.15, w: 5.2, h: 0.4, fontFace: 'Cambria', fontSize: 18, bold: true, color: COL.vino })
  texto(s, d, { x: 4.05, y: 1.9 + i * 1.15, w: 5.2, h: 0.55, fontSize: 14, color: COL.tinta })
})
s.addNotes('Persona 1. En la última edición expusieron más de ciento cincuenta grupos y unos veinte profesores tenían que calificarlos. Todo se hacía en papel y eso traía tres problemas. Repartir las mesas sin que un profesor califique a sus propios estudiantes, juntar las planillas a tiempo y promediar a mano para elegir a los ganadores.')

// ── 3. La plataforma ─────────────────────────────────────────────────────
s = nueva('CONTENIDO', 'Problema y alcance')
titulo(s, 'Una plataforma para el comité, el jurado y el público')
const caja = imagen(s, path.join(CAP, 'comite-resumen.png'), 0.5, 1.2, 6.3, 3.55, 'captura-comite')
texto(s, 'Panel del comité: avance en vivo, reparto y resultados', { x: caja.x, y: caja.y + caja.h + 0.08, w: caja.w, h: 0.3, fontSize: 11, color: COL.suave })
const cel = imagen(s, path.join(CAP, 'jurado.png'), 7.15, 1.2, 2.35, 3.55, 'captura-jurado')
texto(s, 'El jurado califica con un PIN', { x: 7.0, y: cel.y + cel.h + 0.08, w: 2.6, h: 0.3, fontSize: 11, color: COL.suave })
s.addNotes('Persona 1. El comité registra proyectos y evaluadores y genera el reparto. Cada profesor entra desde el celular con un PIN, ve su recorrido y califica. El sistema calcula resultados, elige ganadores y guarda un registro de cada cambio. Partimos de la versión que se usó en la feria y la rehicimos con PostgreSQL propio, una API REST y Docker. Todos los datos son inventados.')

// ── 4. Modelo ER ─────────────────────────────────────────────────────────
pres.addSection({ title: 'Modelo de datos' })
s = nueva('CONTENIDO', 'Modelo de datos')
titulo(s, '22 tablas en tercera forma normal')
imagen(s, path.join(RAIZ, 'docs', 'diagrama_er.png'), 0.4, 1.1, 9.2, 4.0, 'diagrama-er')
s.addNotes('Persona 2. En el centro está proyectos, a la izquierda los evaluadores con sus cursos y asignaturas, a la derecha la evaluación, que son asignaciones, evaluaciones, notas y la rúbrica con criterios y niveles. Las líneas punteadas son llaves foráneas que aceptan nulos.')

// ── 5. Normalización ─────────────────────────────────────────────────────
s = nueva('CONTENIDO', 'Modelo de datos')
titulo(s, 'Normalizar fue sacar las listas de las columnas')
const cab = o => ({ text: o, options: { bold: true, color: COL.blanco, fill: { color: COL.vino } } })
const filas = [
  [cab('En la feria'), cab('Ahora')],
  ['integrantes como texto con comas', 'tabla integrantes, una fila por estudiante'],
  ['profesores como texto con nombres', 'proyecto_profesores, N:M con evaluadores'],
  ['NRC y asignaturas del profesor en arreglos', 'cursos y evaluador_asignaturas'],
  ['rúbrica y respuestas en JSON', 'criterios, niveles y notas'],
  ['login de Supabase', 'usuarios_comite con bcrypt'],
]
s.addTable(filas, { x: 0.5, y: 1.25, w: 5.6, colW: [2.65, 2.95], fontFace: 'Calibri', fontSize: 12, color: COL.tinta,
  border: { type: 'solid', pt: 0.75, color: 'D8C8CB' }, rowH: 0.42, valign: 'middle', margin: [0.04, 0.08, 0.04, 0.08], objectName: 'tabla-normalizacion' })
const decisiones = [
  ['La nota exige una asignación', 'evaluaciones tiene una llave foránea compuesta hacia asignaciones'],
  ['Un trigger escribe el porcentaje', 'es derivado, se guarda para ordenar rápido y nunca se contradice con las notas'],
  ['La asignatura sale del NRC', 'un trigger la copia del curso; los colegios invitados no tienen NRC'],
]
decisiones.forEach(([t, d], i) => {
  texto(s, t, { x: 6.5, y: 1.25 + i * 1.22, w: 3.0, h: 0.4, fontFace: 'Cambria', fontSize: 14, bold: true, color: COL.vino })
  texto(s, d, { x: 6.5, y: 1.62 + i * 1.22, w: 3.0, h: 0.75, fontSize: 12, color: COL.tinta })
})
s.addNotes('Persona 2. La versión de la feria tenía doce tablas. Los integrantes estaban en un solo texto con comas y eso no cumple ni la primera forma normal. Ahora cada estudiante es una fila. Lo mismo con profesores, NRC, asignaturas y la rúbrica en JSON. Tres decisiones a resaltar, la llave foránea compuesta, el porcentaje que solo escribe un trigger y la asignatura que se copia del curso.')

// ── 6. Arquitectura ──────────────────────────────────────────────────────
pres.addSection({ title: 'Arquitectura' })
s = nueva('CONTENIDO', 'Arquitectura')
titulo(s, 'El navegador nunca toca la base de datos')
imagen(s, path.join(RAIZ, 'docs', 'arquitectura.png'), 0.5, 1.15, 9.0, 3.95, 'diagrama-arquitectura')
s.addNotes('Persona 3. Dos contenedores orquestados con docker compose y unidos por una red interna. La base con PostgreSQL diecisiete carga sola los seis scripts la primera vez. La app con Node y Express expone la API, Swagger y sirve las tres apps web. El navegador solo habla con la app por el puerto ocho mil ochenta, y la app llega a la base con el nombre db.')

// ── 7. Docker en la práctica ─────────────────────────────────────────────
s = nueva('CONTENIDO', 'Arquitectura')
titulo(s, 'Un comando levanta todo, con datos de prueba')
s.addShape(pres.shapes.RECTANGLE, { x: 0.5, y: 1.25, w: 5.2, h: 3.7, fill: { color: COL.noche }, line: { type: 'none' }, objectName: 'terminal' })
texto(s, [
  { text: '$ docker compose up -d --build', options: { color: COL.dorado, breakLine: true } },
  { text: ' ', options: { breakLine: true } },
  { text: '$ docker compose ps', options: { color: COL.dorado, breakLine: true } },
  { text: 'geoexpo-app  Up (healthy)  0.0.0.0:8080->3000', options: { color: COL.crema, breakLine: true } },
  { text: 'geoexpo-db   Up (healthy)  127.0.0.1:5432->5432', options: { color: COL.crema, breakLine: true } },
  { text: 'geoexpo-adminer  Up        127.0.0.1:8081->8080', options: { color: COL.crema, breakLine: true } },
  { text: ' ', options: { breakLine: true } },
  { text: '$ docker volume ls', options: { color: COL.dorado, breakLine: true } },
  { text: 'geoexpo-bd_pgdata', options: { color: COL.crema, breakLine: true } },
  { text: 'geoexpo-bd_fotos', options: { color: COL.crema } },
], { x: 0.75, y: 1.45, w: 4.8, h: 3.3, fontFace: 'Courier New', fontSize: 11.5, lineSpacingMultiple: 1.3, valign: 'middle' })
const docker = [
  ['Red interna', 'la app usa db como nombre de host y Docker lo resuelve'],
  ['Datos persistentes', 'pgdata guarda la base y fotos las imágenes; sobreviven a docker compose down'],
  ['Adminer para administrar', 'un tercer contenedor con un panel SQL que solo abre en el propio PC'],
]
docker.forEach(([t, d], i) => {
  texto(s, t, { x: 6.1, y: 1.3 + i * 1.22, w: 3.4, h: 0.4, fontFace: 'Cambria', fontSize: 15, bold: true, color: COL.vino })
  texto(s, d, { x: 6.1, y: 1.68 + i * 1.22, w: 3.4, h: 0.75, fontSize: 12.5, color: COL.tinta })
})
s.addNotes('Persona 3. Los datos quedan en el volumen pgdata y las fotos en otro volumen. Si apagamos y volvemos a crear los contenedores, los datos siguen ahí. El tercer contenedor es Adminer, un panel de administración que solo escucha en este PC; el cliente web sigue pasando únicamente por la API. Además lo publicamos en Render con la misma imagen.')

// ── 8. Lógica en la base ─────────────────────────────────────────────────
pres.addSection({ title: 'Lógica en la base' })
s = nueva('CONTENIDO', 'Lógica en la base')
titulo(s, 'Las reglas del negocio viven en PostgreSQL')
const logica = [
  ['13', 'funciones', 'ingresar · mi_recorrido · enviar_evaluacion · es_propio · calcular_porcentaje'],
  ['4', 'procedimientos', 'guardar_reparto · finalizar_resultados · guardar_proyecto · guardar_rubrica'],
  ['4', 'vistas', 'vista_proyectos · resultados · ranking_general · avance_evaluadores'],
  ['6', 'triggers', 'auditoría · validar asignación · recalcular porcentaje · fechas · asignatura por NRC · cerrar sesiones'],
]
logica.forEach(([n, t, d], i) => {
  const x = 0.5 + i * 2.3
  texto(s, n, { x, y: 1.3, w: 2.1, h: 1.0, fontFace: 'Cambria', fontSize: 54, bold: true, color: COL.rojo })
  texto(s, t, { x, y: 2.35, w: 2.1, h: 0.4, fontFace: 'Cambria', fontSize: 17, bold: true, color: COL.vino })
  texto(s, d, { x, y: 2.8, w: 2.05, h: 1.4, fontSize: 11.5, color: COL.suave })
})
texto(s, 'Ninguna aplicación puede saltarse estas reglas: ni la API, ni el navegador, ni alguien con Postman.',
  { x: 0.5, y: 4.45, w: 9, h: 0.4, fontSize: 14, italic: true, color: COL.vino })
s.addNotes('Persona 4. Trece funciones, como enviar evaluación, que revisa que el proyecto esté asignado y que vengan las cuatro notas. Cuatro procedimientos con transacciones, cuatro vistas, la vista resultados combina varias tablas, y seis tipos de triggers. Pasar a Adminer en localhost:8081 y correr de docs/consultas_demo.sql la lista de funciones, el ranking, es_propio, los triggers y el insert que el trigger rechaza.')

// ── 9. Reglas en acción ──────────────────────────────────────────────────
s = nueva('CONTENIDO', 'Lógica en la base')
titulo(s, 'Una pareja inválida tumba todo el reparto')
const pasos = [
  ['Reparto', '2 parejas, una de ellas es un profesor con su propio estudiante'],
  ['guardar_reparto', 'abre una transacción y borra las asignaciones sin nota'],
  ['Validación', 'un trigger revisa cada pareja con es_propio y el cupo'],
  ['Rollback', 'no se guarda ninguna; la API responde 422 con el motivo'],
]
pasos.forEach(([t, d], i) => {
  const x = 0.5 + i * 2.35
  const final = i === pasos.length - 1
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y: 1.5, w: 2.0, h: 1.9, rectRadius: 0.08,
    fill: { color: final ? COL.vino : COL.tono }, line: { type: 'none' }, objectName: 'paso-' + (i + 1) })
  texto(s, t, { x: x + 0.15, y: 1.65, w: 1.7, h: 0.5, fontFace: 'Cambria', fontSize: 15, bold: true, color: final ? COL.blanco : COL.vino })
  texto(s, d, { x: x + 0.15, y: 2.2, w: 1.7, h: 1.1, fontSize: 11.5, color: final ? COL.crema : COL.tinta })
  if (i < pasos.length - 1) s.addShape(pres.shapes.RIGHT_ARROW, { x: x + 2.04, y: 2.32, w: 0.27, h: 0.26, fill: { color: COL.dorado }, line: { type: 'none' }, objectName: 'flecha-' + (i + 1) })
})
s.addShape(pres.shapes.RECTANGLE, { x: 0.5, y: 3.8, w: 9.0, h: 0.85, fill: { color: COL.noche }, line: { type: 'none' }, objectName: 'mensaje-422' })
texto(s, 'reparto_rechazado: asignacion_invalida: Andrea Paola Restrepo no puede evaluar a sus propios estudiantes (proyecto 1)',
  { x: 0.75, y: 3.95, w: 8.5, h: 0.6, fontFace: 'Courier New', fontSize: 11, color: COL.crema, valign: 'middle' })
s.addNotes('Persona 4. Antes el reparto se guardaba con muchas llamadas desde el navegador y si una fallaba quedaba a medias. Ahora el procedimiento lo hace en una transacción. El trigger de validación revisa invitados, mesa, cupo y propios estudiantes. Si una pareja falla, no se guarda ninguna. Este es el mensaje real que devuelve la base.')

// ── 10. Demo ─────────────────────────────────────────────────────────────
pres.addSection({ title: 'Demo' })
s = nueva('CONTENIDO', 'Demo')
titulo(s, 'Demo en vivo de la API')
imagen(s, path.join(CAP, 'swagger.png'), 0.5, 1.2, 5.2, 3.7, 'captura-swagger')
const demo = [
  'Login del comité y token en Authorize',
  'CRUD completo de un proyecto',
  'Asignar a un profesor su propio estudiante: 422',
  'Reparto con una pareja inválida: no cambia nada',
  'Elena califica desde el celular',
  'La nota aparece en Adminer, en la auditoría',
  'Calcular top 3 en el panel',
]
s.addText(demo.map((t, i) => ({ text: t, options: { bullet: { type: 'number' }, breakLine: i < demo.length - 1 } })),
  { isTextBox: true, x: 6.0, y: 1.25, w: 3.5, h: 3.3, fontFace: 'Calibri', fontSize: 13, color: COL.tinta, paraSpaceAfter: 6, valign: 'top', margin: 0 })
texto(s, 'localhost:8080/docs y localhost:8081', { x: 6.0, y: 4.6, w: 3.5, h: 0.3, fontSize: 12, bold: true, color: COL.vinoM })
s.addNotes('Persona 5 habla y Persona 6 maneja el teclado, en el PC de la casa por Chrome Remote Desktop. Seguir los siete pasos del guion. En el paso 6, en Adminer: select * from auditoria order by id desc limit 5. Plan B si algo falla: node herramientas/ensayo-demo.mjs, o la misma demo en geoexpo-bd.onrender.com sin Adminer.')

// ── 11. Conclusiones ─────────────────────────────────────────────────────
pres.addSection({ title: 'Cierre' })
s = nueva('OSCURA', 'Cierre')
titulo(s, 'Lo que aprendimos')
const lecciones = [
  ['Las reglas van en la base', 'Un procedimiento guarda todo o nada y un trigger hace cumplir la regla de los propios estudiantes.'],
  ['Normalizar mostró lo que el texto escondía', 'Al separar profesores y NRC en tablas propias, la regla de los propios estudiantes se volvió exacta.'],
  ['Docker hace el sistema portátil', 'Un comando levanta todo con datos de prueba, y la misma imagen corre en la nube sin cambios.'],
]
lecciones.forEach(([t, d], i) => {
  texto(s, t, { x: 0.6, y: 1.55 + i * 1.08, w: 8.8, h: 0.4, fontFace: 'Cambria', fontSize: 18, bold: true, color: COL.dorado })
  texto(s, d, { x: 0.6, y: 1.95 + i * 1.08, w: 8.4, h: 0.6, fontSize: 13.5, color: COL.crema })
})
texto(s, 'Trabajo futuro: un usuario de base con permisos mínimos y pruebas automáticas.', { x: 0.6, y: 4.85, w: 8.8, h: 0.3, fontSize: 12, italic: true, color: COL.blanco })
s.addNotes('Persona 6. Tres lecciones. Poner las reglas en la base fue la decisión con más impacto. Normalizar no fue solo un requisito, mostró relaciones que el texto escondía. Docker permite levantar todo con un comando. Como trabajo futuro, permisos mínimos y pruebas automáticas.')

// ── 12. Gracias ──────────────────────────────────────────────────────────
s = nueva('OSCURA', 'Cierre')
titulo(s, 'Gracias. ¿Preguntas?')
const enlaces = [
  ['La app', 'geoexpo-bd.onrender.com'],
  ['La API', 'geoexpo-bd.onrender.com/docs'],
  ['El código', 'github.com/lcorb10/geoexpo-bd'],
]
enlaces.forEach(([t, u], i) => {
  texto(s, t, { x: 0.6, y: 2.0 + i * 0.75, w: 2.0, h: 0.4, fontSize: 15, color: COL.dorado })
  texto(s, u, { x: 2.6, y: 2.0 + i * 0.75, w: 6.5, h: 0.4, fontSize: 18, bold: true, color: COL.blanco })
})
imagen(s, path.join(RAIZ, 'assets', 'logo-geoexpo-2026-claro.png'), 7.6, 3.5, 1.8, 1.8, 'logo-cierre')
s.addNotes('Persona 6. Muchas gracias, quedamos atentos a sus preguntas. Las respuestas sugeridas están en el guion.')

// ── 13. Respaldo: seguridad ──────────────────────────────────────────────
pres.addSection({ title: 'Respaldo' })
s = nueva('CONTENIDO', 'Respaldo')
titulo(s, 'Respaldo: cómo protegimos la plataforma')
const seg = [
  [cab('Medida'), cab('Contra qué protege')],
  ['Consultas con parámetros $1, $2', 'Inyección SQL'],
  ['La base no publica su puerto a internet', 'Conexiones directas desde afuera'],
  ['Contraseñas y PIN con bcrypt', 'Robo de claves si se filtra la base'],
  ['5 PIN errados bloquean 10 minutos', 'Adivinar el PIN de un evaluador'],
  ['Límite de intentos por IP en los logins', 'Fuerza bruta'],
  ['Secreto JWT obligatorio en producción', 'Tokens falsificados del comité'],
  ['Cabeceras nosniff y sin iframes', 'Clickjacking y archivos ejecutados como script'],
]
s.addTable(seg, { x: 0.5, y: 1.2, w: 9.0, colW: [4.6, 4.4], fontFace: 'Calibri', fontSize: 12, color: COL.tinta,
  border: { type: 'solid', pt: 0.75, color: 'D8C8CB' }, rowH: 0.44, valign: 'middle', margin: [0.04, 0.08, 0.04, 0.08], objectName: 'tabla-seguridad' })
s.addNotes('Diapositiva de respaldo, solo si preguntan por seguridad.')

pres.writeFile({ fileName: SALIDA }).then(async () => {
  try {
    const { applyTheme } = require(process.env.PPTX_SKILL + '/scripts/apply_theme.js')
    await applyTheme(SALIDA, THEME)
  } catch (e) { console.log('tema no aplicado:', e.message) }
  console.log('Listo:', SALIDA)
})
