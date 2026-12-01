// Especificación OpenAPI 3 de la API (la muestra Swagger UI en /docs)

const json = schema => ({ content: { 'application/json': { schema } } })
const ok = (descripcion, schema = { type: 'object' }) => ({ description: descripcion, ...json(schema) })
const id = nombre => ({ name: nombre, in: 'path', required: true, schema: { type: 'integer' } })
const sinContenido = { 204: { description: 'Hecho, sin contenido' } }
const comite = { security: [{ comite: [] }] }
const jurado = { security: [{ jurado: [] }] }

const Proyecto = {
  type: 'object',
  properties: {
    mesa: { type: 'integer', example: 40 },
    titulo: { type: 'string', example: 'Péndulo balístico' },
    institucion: { type: 'string', example: 'Universidad del Norte' },
    asignatura_id: { type: 'integer', example: 1 },
    nrc: { type: 'string', example: '10101' },
    zona_id: { type: 'string', example: 'C' },
    area: { type: 'string', enum: ['Mecánica', 'Electromagnetismo', 'Calor y Ondas', 'Física Moderna', 'Biofísica', 'Geofísica'] },
    modalidad: { type: 'string', enum: ['A', 'B'] },
    categoria: { type: 'string', enum: ['Primaria', 'Bachillerato', 'Universitario'] },
    estado: { type: 'string', enum: ['confirmado', 'por confirmar', 'no confirmado'] },
    publicado: { type: 'boolean' },
    integrantes: { oneOf: [{ type: 'array', items: { type: 'string' } }, { type: 'string' }], example: ['Ana Pérez', 'Luis Díaz'] },
    profesores: { oneOf: [{ type: 'array', items: { type: 'integer' } }, { type: 'string' }], example: [1] },
    video_url: { type: 'string' },
    requisitos: { type: 'string' },
  },
}

const Evaluador = {
  type: 'object',
  properties: {
    nombre: { type: 'string', example: 'Olga Lucía Prado' },
    correo: { type: 'string', example: 'oprado@geoexpo.local' },
    activo: { type: 'boolean' },
    cupo: { type: 'integer', nullable: true, example: 5 },
    minimo: { type: 'integer', nullable: true },
    laboratorio: { type: 'string', nullable: true, enum: ['LM', 'LC', 'LE', null] },
    asignaturas: { type: 'array', items: { type: 'integer' }, example: [1] },
    nrcs: { type: 'array', items: { type: 'string' }, example: ['10104'] },
    apoyo_lab: { type: 'object', additionalProperties: { type: 'integer' }, example: { LM: 2 } },
    pin: { type: 'string', example: '4321', description: 'Solo al crear (4–6 dígitos)' },
  },
}

export const openapi = {
  openapi: '3.0.3',
  info: {
    title: 'GeoExpo BD · API REST',
    version: '1.0.0',
    description: 'API de la plataforma de evaluación de la feria GeoExpo. Es la única puerta a la base PostgreSQL: ' +
      'usa sus funciones, procedimientos almacenados y vistas.\n\n' +
      '**Comité:** POST /api/auth/login con `admin@geoexpo.local` / `GeoExpo2026!` y pegue el token en «Authorize → comite».\n\n' +
      '**Jurado:** POST /api/jurado/ingresar con un evaluador y el PIN `1234`; pegue el token en «Authorize → jurado».',
  },
  servers: [{ url: '/' }],
  components: {
    securitySchemes: {
      comite: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT', description: 'Token del comité (POST /api/auth/login)' },
      jurado: { type: 'http', scheme: 'bearer', description: 'Token de sesión del jurado (POST /api/jurado/ingresar)' },
    },
    schemas: { Proyecto, Evaluador },
  },
  tags: [
    { name: 'Público', description: 'Lectura sin sesión (sitio web)' },
    { name: 'Jurado', description: 'Evaluadores con PIN · funciones ingresar, mi_recorrido, enviar_evaluacion' },
    { name: 'Comité · sesión' },
    { name: 'Proyectos', description: 'CRUD · procedimiento guardar_proyecto y vista vista_proyectos' },
    { name: 'Evaluadores', description: 'CRUD de docentes evaluadores' },
    { name: 'Catálogos', description: 'Zonas, asignaturas y cursos (NRC)' },
    { name: 'Asignaciones', description: 'Reparto · procedimiento guardar_reparto y trigger de validación' },
    { name: 'Resultados', description: 'Vistas resultados, ranking_general, avance_evaluadores · procedimiento finalizar_resultados' },
    { name: 'Rúbrica', description: 'Procedimiento guardar_rubrica' },
    { name: 'Auditoría', description: 'Bitácora que llena el trigger de auditoría' },
  ],
  paths: {
    '/api/salud': { get: { tags: ['Público'], summary: 'Estado de la API y de la base', responses: { 200: ok('Conectado') } } },
    '/api/publico/proyectos': { get: { tags: ['Público'], summary: 'Proyectos publicados (vista vista_proyectos)', responses: { 200: ok('Lista', { type: 'array', items: { type: 'object' } }) } } },
    '/api/zonas': { get: { tags: ['Público'], summary: 'Zonas de la feria', responses: { 200: ok('Lista') } } },
    '/api/asignaturas': {
      get: { tags: ['Público'], summary: 'Asignaturas', responses: { 200: ok('Lista') } },
      post: { tags: ['Catálogos'], ...comite, summary: 'Crear asignatura', requestBody: json({ type: 'object', properties: { nombre: { type: 'string', example: 'Astronomía' }, evaluable: { type: 'boolean' } } }), responses: { 201: ok('Creada'), 409: ok('Nombre repetido') } },
    },
    '/api/laboratorios': { get: { tags: ['Público'], summary: 'Laboratorios', responses: { 200: ok('Lista') } } },
    '/api/puestos-mapa': { get: { tags: ['Público'], summary: 'Puestos movidos o creados en el plano', responses: { 200: ok('Lista') } } },
    '/api/rubrica': {
      get: { tags: ['Público'], summary: 'Rúbrica vigente (función rubrica_json)', responses: { 200: ok('Rúbrica') } },
      put: { tags: ['Rúbrica'], ...comite, summary: 'Reemplazar criterios y niveles (procedimiento guardar_rubrica)',
        requestBody: json({ type: 'object', example: { minimo_evaluaciones: 2, criterios: [{ id: 'C1', nombre: 'Estética', peso: 1, niveles: ['1', '2', '3', '4', '5'] }] } }),
        responses: { 200: ok('Rúbrica guardada'), 400: ok('Criterio sin 5 niveles') } },
    },

    '/api/jurado/evaluadores': { get: { tags: ['Jurado'], summary: 'Nombres para el ingreso (función listar_evaluadores)', responses: { 200: ok('Lista') } } },
    '/api/jurado/ingresar': {
      post: { tags: ['Jurado'], summary: 'Nombre + PIN → token (función ingresar; 5 fallos = bloqueo 10 min)',
        requestBody: json({ type: 'object', required: ['evaluador_id', 'pin'], properties: { evaluador_id: { type: 'integer', example: 5 }, pin: { type: 'string', example: '1234' } } }),
        responses: { 200: ok('Token de sesión'), 401: ok('PIN incorrecto'), 423: ok('Bloqueado') } },
    },
    '/api/jurado/recorrido': { get: { tags: ['Jurado'], ...jurado, summary: 'Proyectos asignados (función mi_recorrido)', responses: { 200: ok('Lista'), 401: ok('Sesión inválida') } } },
    '/api/jurado/evaluaciones': {
      post: { tags: ['Jurado'], ...jurado, summary: 'Enviar o corregir una evaluación (función enviar_evaluacion; el trigger calcula el %)',
        requestBody: json({ type: 'object', required: ['proyecto_id', 'respuestas'], properties: { proyecto_id: { type: 'integer', example: 6 }, respuestas: { type: 'object', example: { C1: 5, C2: 4, C3: 5, C4: 4 } }, destacar: { type: 'boolean' } } }),
        responses: { 201: ok('Porcentaje calculado'), 400: ok('Nota inválida'), 403: ok('Proyecto no asignado') } },
    },
    '/api/jurado/salir': { post: { tags: ['Jurado'], ...jurado, summary: 'Cerrar sesión', responses: sinContenido } },

    '/api/auth/login': {
      post: { tags: ['Comité · sesión'], summary: 'Correo + contraseña → JWT (función login_comite)',
        requestBody: json({ type: 'object', properties: { email: { type: 'string', example: 'admin@geoexpo.local' }, clave: { type: 'string', example: 'GeoExpo2026!' } } }),
        responses: { 200: ok('Token'), 401: ok('Credenciales incorrectas') } },
    },
    '/api/auth/yo': { get: { tags: ['Comité · sesión'], ...comite, summary: 'Usuario de la sesión', responses: { 200: ok('Usuario') } } },

    '/api/proyectos': {
      get: { tags: ['Proyectos'], ...comite, summary: 'Listar (filtros opcionales)',
        parameters: ['estado', 'zona', 'asignatura_id', 'buscar'].map(n => ({ name: n, in: 'query', schema: { type: 'string' } })),
        responses: { 200: ok('Lista') } },
      post: { tags: ['Proyectos'], ...comite, summary: 'Crear con integrantes y profesores (procedimiento guardar_proyecto)',
        requestBody: json({ $ref: '#/components/schemas/Proyecto' }), responses: { 201: ok('Creado'), 409: ok('Mesa repetida'), 422: ok('Profesor no registrado') } },
    },
    '/api/proyectos/importar': {
      post: { tags: ['Proyectos'], ...comite, summary: 'Crear o actualizar varios por número de mesa',
        requestBody: json({ type: 'array', items: { $ref: '#/components/schemas/Proyecto' } }), responses: { 200: ok('Resultado por fila') } },
    },
    '/api/proyectos/{id}': {
      parameters: [id('id')],
      get: { tags: ['Proyectos'], ...comite, summary: 'Leer uno', responses: { 200: ok('Proyecto'), 404: ok('No existe') } },
      put: { tags: ['Proyectos'], ...comite, summary: 'Actualizar (procedimiento guardar_proyecto)', requestBody: json({ $ref: '#/components/schemas/Proyecto' }), responses: { 200: ok('Actualizado') } },
      patch: { tags: ['Proyectos'], ...comite, summary: 'Actualizar algunos campos', requestBody: json({ $ref: '#/components/schemas/Proyecto' }), responses: { 200: ok('Actualizado') } },
      delete: { tags: ['Proyectos'], ...comite, summary: 'Eliminar (con sus asignaciones y evaluaciones)', responses: sinContenido },
    },
    '/api/proyectos/{id}/foto': {
      parameters: [id('id')],
      put: { tags: ['Proyectos'], ...comite, summary: 'Subir foto (se guarda en el volumen de fotos)',
        requestBody: { content: { 'image/webp': { schema: { type: 'string', format: 'binary' } }, 'image/jpeg': { schema: { type: 'string', format: 'binary' } }, 'image/png': { schema: { type: 'string', format: 'binary' } } } },
        responses: { 200: ok('URL de la foto') } },
      delete: { tags: ['Proyectos'], ...comite, summary: 'Quitar foto', responses: sinContenido },
    },

    '/api/evaluadores': {
      get: { tags: ['Evaluadores'], ...comite, summary: 'Listar con asignaturas, NRC, apoyo y avance', parameters: [{ name: 'activo', in: 'query', schema: { type: 'boolean' } }], responses: { 200: ok('Lista') } },
      post: { tags: ['Evaluadores'], ...comite, summary: 'Crear (opcionalmente con PIN)', requestBody: json({ $ref: '#/components/schemas/Evaluador' }), responses: { 201: ok('Creado'), 409: ok('Nombre repetido') } },
    },
    '/api/evaluadores/{id}': {
      parameters: [id('id')],
      get: { tags: ['Evaluadores'], ...comite, summary: 'Leer uno', responses: { 200: ok('Evaluador') } },
      put: { tags: ['Evaluadores'], ...comite, summary: 'Actualizar', requestBody: json({ $ref: '#/components/schemas/Evaluador' }), responses: { 200: ok('Actualizado') } },
      patch: { tags: ['Evaluadores'], ...comite, summary: 'Actualizar algunos campos', requestBody: json({ $ref: '#/components/schemas/Evaluador' }), responses: { 200: ok('Actualizado') } },
      delete: { tags: ['Evaluadores'], ...comite, summary: 'Eliminar', responses: sinContenido },
    },
    '/api/evaluadores/{id}/pin': {
      parameters: [id('id')],
      put: { tags: ['Evaluadores'], ...comite, summary: 'Nuevo PIN (función fijar_pin; el trigger cierra sus sesiones)',
        requestBody: json({ type: 'object', properties: { pin: { type: 'string', example: '2468' } } }), responses: sinContenido },
    },

    '/api/zonas/{id}': {
      parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
      put: { tags: ['Catálogos'], ...comite, summary: 'Crear o actualizar zona', requestBody: json({ type: 'object', properties: { nombre: { type: 'string' }, orden: { type: 'integer' } } }), responses: { 200: ok('Zona') } },
      delete: { tags: ['Catálogos'], ...comite, summary: 'Eliminar zona', responses: sinContenido },
    },
    '/api/asignaturas/{id}': {
      parameters: [id('id')],
      patch: { tags: ['Catálogos'], ...comite, summary: 'Actualizar asignatura', requestBody: json({ type: 'object', properties: { nombre: { type: 'string' }, activa: { type: 'boolean' }, evaluable: { type: 'boolean' } } }), responses: { 200: ok('Asignatura') } },
      delete: { tags: ['Catálogos'], ...comite, summary: 'Eliminar asignatura', responses: sinContenido },
    },
    '/api/cursos': {
      get: { tags: ['Catálogos'], ...comite, summary: 'Cursos (NRC) con asignatura y profesor', responses: { 200: ok('Lista') } },
      post: { tags: ['Catálogos'], ...comite, summary: 'Crear curso', requestBody: json({ type: 'object', properties: { nrc: { type: 'string', example: '10199' }, asignatura_id: { type: 'integer', example: 1 }, evaluador_id: { type: 'integer', example: 1 } } }), responses: { 201: ok('Creado') } },
    },
    '/api/cursos/{nrc}': { delete: { tags: ['Catálogos'], ...comite, summary: 'Eliminar curso', parameters: [{ name: 'nrc', in: 'path', required: true, schema: { type: 'string' } }], responses: sinContenido } },

    '/api/asignaciones': {
      get: { tags: ['Asignaciones'], ...comite, summary: 'Listar (con marca de evaluada)', responses: { 200: ok('Lista') } },
      post: { tags: ['Asignaciones'], ...comite, summary: 'Asignar a mano (el trigger valida cupo y propios)',
        requestBody: json({ type: 'object', example: { proyecto_id: 6, evaluador_id: 5 } }), responses: { 201: ok('Creadas'), 422: ok('Regla de negocio incumplida') } },
    },
    '/api/asignaciones/{proyecto_id}/{evaluador_id}': {
      delete: { tags: ['Asignaciones'], ...comite, summary: 'Quitar asignación (no se puede si ya tiene evaluación)', parameters: [id('proyecto_id'), id('evaluador_id')], responses: sinContenido },
    },
    '/api/reparto': {
      post: { tags: ['Asignaciones'], ...comite, summary: 'Guardar un reparto completo en una transacción (procedimiento guardar_reparto)',
        requestBody: json({ type: 'object', example: { pares: [{ proyecto_id: 6, evaluador_id: 5 }, { proyecto_id: 7, evaluador_id: 5 }] } }),
        responses: { 200: ok('Borradas e insertadas'), 422: ok('Una pareja incumple las reglas: no se guarda ninguna') } },
    },

    '/api/evaluaciones': {
      get: { tags: ['Resultados'], ...comite, summary: 'Evaluaciones con sus notas', parameters: ['proyecto_id', 'evaluador_id'].map(n => ({ name: n, in: 'query', schema: { type: 'integer' } })), responses: { 200: ok('Lista') } },
    },
    '/api/evaluaciones/{id}': { delete: { tags: ['Resultados'], ...comite, summary: 'Eliminar evaluación', parameters: [id('id')], responses: sinContenido } },
    '/api/resultados': { get: { tags: ['Resultados'], ...comite, summary: 'Vista resultados', responses: { 200: ok('Lista') } } },
    '/api/ranking': { get: { tags: ['Resultados'], ...comite, summary: 'Vista ranking_general', responses: { 200: ok('Lista') } } },
    '/api/avance': { get: { tags: ['Resultados'], ...comite, summary: 'Vista avance_evaluadores', responses: { 200: ok('Lista') } } },
    '/api/resultados/finalizar': { post: { tags: ['Resultados'], ...comite, summary: 'Top 3 general como ganadores (procedimiento finalizar_resultados)', responses: { 200: ok('Ganadores') } } },
    '/api/premios': { get: { tags: ['Resultados'], ...comite, summary: 'Premios', responses: { 200: ok('Lista') } } },
    '/api/premios/{proyecto_id}': {
      parameters: [id('proyecto_id')],
      put: { tags: ['Resultados'], ...comite, summary: 'Marcar premio a mano', requestBody: json({ type: 'object', example: { resultado: 'Reconocimiento', puesto: null } }), responses: { 200: ok('Premio') } },
      delete: { tags: ['Resultados'], ...comite, summary: 'Quitar premio', responses: sinContenido },
    },
    '/api/puestos-mapa/{mesa}': {
      parameters: [id('mesa')],
      put: { tags: ['Catálogos'], ...comite, summary: 'Mover o crear un puesto del plano', requestBody: json({ type: 'object', example: { x: 120, y: 300, nuevo: false } }), responses: { 200: ok('Puesto') } },
      delete: { tags: ['Catálogos'], ...comite, summary: 'Devolver el puesto a su lugar', responses: sinContenido },
    },
    '/api/auditoria': {
      get: { tags: ['Auditoría'], ...comite, summary: 'Últimos cambios registrados por el trigger',
        parameters: [{ name: 'tabla', in: 'query', schema: { type: 'string', enum: ['proyectos', 'evaluaciones', 'premios', 'usuarios_comite'] } }, { name: 'limite', in: 'query', schema: { type: 'integer', example: 20 } }],
        responses: { 200: ok('Lista') } },
    },
  },
}
