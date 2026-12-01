"""Genera docs/diccionario_datos.md a partir del catálogo de la base (columnas.txt) y de las descripciones de abajo.

Uso:
  docker compose exec -T db psql -U geoexpo -d geoexpo -tA -F'|' -f docs/catalogo.sql > columnas.txt
  python docs/generar_diccionario.py columnas.txt
"""
import sys
from collections import OrderedDict

TABLAS = OrderedDict([
    ('zonas', 'Zonas físicas de la feria: filas del coliseo, laterales, laboratorios y pasillo.'),
    ('laboratorios', 'Catálogo de laboratorios donde también se exponen proyectos.'),
    ('asignaturas', 'Asignaturas a las que pertenecen los grupos.'),
    ('evaluadores', 'Docentes que evalúan (profesores y asistentes de laboratorio).'),
    ('evaluador_asignaturas', 'Asignaturas que dicta cada docente (N:M).'),
    ('cursos', 'Cursos (NRC): cada uno es de una asignatura y lo dicta un docente.'),
    ('apoyos_laboratorio', 'Profesores del coliseo que además evalúan proyectos de un laboratorio.'),
    ('usuarios_comite', 'Usuarios del panel de administración.'),
    ('proyectos', 'Proyectos expuestos en la feria.'),
    ('integrantes', 'Estudiantes de cada proyecto.'),
    ('proyecto_profesores', 'Profesores que guían cada proyecto (N:M con evaluadores).'),
    ('puestos_mapa', 'Posición en el plano de los puestos que el comité mueve o crea.'),
    ('rubrica', 'Parámetros de la rúbrica vigente (una sola fila).'),
    ('criterios', 'Criterios de evaluación de la rúbrica.'),
    ('niveles', 'Descriptor de cada nota 1–5 de cada criterio.'),
    ('asignaciones', 'Qué evaluador califica qué proyecto.'),
    ('evaluaciones', 'Una evaluación por pareja proyecto–evaluador.'),
    ('notas', 'Nota 1–5 de cada criterio dentro de una evaluación.'),
    ('sesiones', 'Sesiones abiertas del jurado (token).'),
    ('intentos_pin', 'Intentos fallidos de PIN y bloqueo temporal.'),
    ('premios', 'Ganadores y reconocimientos.'),
    ('auditoria', 'Bitácora de cambios que llena el trigger de auditoría.'),
])

DESC = {
    'zonas.id': 'Código de la zona (A–F, LT, LM, LC, LE, P, U)', 'zonas.nombre': 'Nombre visible', 'zonas.orden': 'Orden de recorrido',
    'laboratorios.codigo': 'Código (LM, LC, LE)', 'laboratorios.nombre': 'Nombre del laboratorio',
    'asignaturas.id': 'Identificador', 'asignaturas.nombre': 'Nombre único', 'asignaturas.activa': 'Se ofrece en los formularios',
    'asignaturas.evaluable': 'Falso para invitados: no reciben evaluador',
    'evaluadores.id': 'Identificador', 'evaluadores.nombre': 'Nombre completo (único)', 'evaluadores.correo': 'Correo en minúsculas',
    'evaluadores.pin_hash': 'PIN cifrado con bcrypt; nulo = sin PIN', 'evaluadores.activo': 'Puede ingresar y recibir proyectos',
    'evaluadores.cupo': 'Máximo de proyectos en el reparto', 'evaluadores.minimo': 'Proyectos que recibe primero en el reparto',
    'evaluadores.laboratorio': 'Si es asistente, su laboratorio', 'evaluadores.creado': 'Fecha de registro',
    'evaluador_asignaturas.evaluador_id': 'Docente', 'evaluador_asignaturas.asignatura_id': 'Asignatura que dicta',
    'cursos.nrc': 'Número de registro del curso', 'cursos.asignatura_id': 'Asignatura del curso', 'cursos.evaluador_id': 'Docente que lo dicta',
    'apoyos_laboratorio.evaluador_id': 'Profesor que apoya', 'apoyos_laboratorio.laboratorio': 'Laboratorio que apoya',
    'apoyos_laboratorio.cantidad': 'Máximo de proyectos de ese laboratorio',
    'usuarios_comite.id': 'Identificador', 'usuarios_comite.email': 'Correo de ingreso (único)', 'usuarios_comite.nombre': 'Nombre visible',
    'usuarios_comite.clave_hash': 'Contraseña cifrada con bcrypt', 'usuarios_comite.activo': 'Puede ingresar',
    'usuarios_comite.creado': 'Fecha de creación', 'usuarios_comite.ultimo_ingreso': 'Último inicio de sesión',
    'proyectos.id': 'Identificador', 'proyectos.mesa': 'Número de mesa único; ≥ 1000 = por ubicar', 'proyectos.titulo': 'Título del proyecto',
    'proyectos.institucion': 'Universidad o colegio', 'proyectos.asignatura_id': 'Asignatura (la fija el trigger si hay NRC)',
    'proyectos.nrc': 'Curso del grupo', 'proyectos.zona_id': 'Zona donde está la mesa', 'proyectos.area': 'Área de la física',
    'proyectos.modalidad': 'A o B', 'proyectos.categoria': 'Primaria, Bachillerato o Universitario',
    'proyectos.estado': 'confirmado, por confirmar o no confirmado', 'proyectos.publicado': 'Visible en el sitio público',
    'proyectos.video_url': 'Enlace al video', 'proyectos.requisitos': 'Lo que necesita en la mesa',
    'proyectos.imagen_ruta': 'Archivo de la foto en el volumen o enlace externo', 'proyectos.creado': 'Fecha de creación',
    'proyectos.actualizado': 'Último cambio (trigger)',
    'integrantes.id': 'Identificador', 'integrantes.proyecto_id': 'Proyecto', 'integrantes.nombre': 'Nombre del estudiante',
    'integrantes.orden': 'Orden de presentación',
    'proyecto_profesores.proyecto_id': 'Proyecto', 'proyecto_profesores.evaluador_id': 'Profesor que lo guía',
    'puestos_mapa.mesa': 'Número del puesto', 'puestos_mapa.x': 'Coordenada horizontal en el plano', 'puestos_mapa.y': 'Coordenada vertical',
    'puestos_mapa.nuevo': 'Creado por el comité (no es del croquis)', 'puestos_mapa.etiqueta': 'Nombre visible, p. ej. «Lateral 5»',
    'puestos_mapa.actualizado': 'Último cambio (trigger)',
    'rubrica.id': 'Siempre 1', 'rubrica.minimo_evaluaciones': 'Evaluaciones para ser elegible a premio', 'rubrica.editada': 'Último cambio',
    'criterios.id': 'Identificador', 'criterios.rubrica_id': 'Rúbrica', 'criterios.codigo': 'Código C1, C2…', 'criterios.nombre': 'Nombre del criterio',
    'criterios.orden': 'Orden en el formulario', 'criterios.peso': 'Peso en el porcentaje',
    'niveles.criterio_id': 'Criterio', 'niveles.nota': 'Nota 1–5', 'niveles.descriptor': 'Qué debe cumplir el proyecto para esa nota',
    'asignaciones.proyecto_id': 'Proyecto', 'asignaciones.evaluador_id': 'Evaluador', 'asignaciones.origen': 'reparto o manual',
    'asignaciones.creada': 'Fecha',
    'evaluaciones.id': 'Identificador', 'evaluaciones.proyecto_id': 'Proyecto (FK compuesta a asignaciones)',
    'evaluaciones.evaluador_id': 'Evaluador (FK compuesta a asignaciones)', 'evaluaciones.porcentaje': 'Derivado de las notas; lo mantiene el trigger',
    'evaluaciones.destacar': 'El evaluador lo recomienda', 'evaluaciones.creada': 'Fecha de envío', 'evaluaciones.actualizada': 'Última corrección (trigger)',
    'notas.evaluacion_id': 'Evaluación', 'notas.criterio_id': 'Criterio', 'notas.nota': 'Nota 1–5',
    'sesiones.token': 'Token UUID que usa el celular', 'sesiones.evaluador_id': 'Evaluador', 'sesiones.creada': 'Inicio', 'sesiones.expira': 'Vence a las 14 h',
    'intentos_pin.evaluador_id': 'Evaluador', 'intentos_pin.fallos': 'Fallos seguidos', 'intentos_pin.bloqueado_hasta': 'Fin del bloqueo',
    'premios.proyecto_id': 'Proyecto premiado', 'premios.resultado': 'Ganador o Reconocimiento', 'premios.puesto': 'Puesto 1, 2, 3…',
    'premios.origen': 'manual o automatico (procedimiento)', 'premios.elegido': 'Fecha',
    'auditoria.id': 'Identificador', 'auditoria.tabla': 'Tabla modificada', 'auditoria.operacion': 'INSERT, UPDATE o DELETE',
    'auditoria.registro': 'Llave del registro', 'auditoria.antes': 'Fila antes del cambio (JSON)', 'auditoria.despues': 'Fila después (JSON)',
    'auditoria.usuario': 'Quién hizo el cambio', 'auditoria.fecha': 'Cuándo',
}


def leer(ruta):
    cols = OrderedDict((t, []) for t in TABLAS)
    for linea in open(ruta, encoding='utf-8'):
        if not linea.strip():
            continue
        tabla, col, tipo, nulo, pk, fk, _defecto = linea.rstrip('\n').split('|')
        cols.setdefault(tabla, []).append(dict(col=col, tipo=tipo, nulo=nulo == 'YES', pk=pk == 't', fk=fk))
    return cols


def llave(c):
    return ' '.join(x for x in ['PK' if c['pk'] else '', ('FK → ' + c['fk']) if c['fk'] else ''] if x)


if __name__ == '__main__':
    cols = leer(sys.argv[1])
    out = ['# Diccionario de datos · GeoExpo BD', '',
           'PostgreSQL 17 · 22 tablas en tercera forma normal. Generado desde el catálogo de la base (`information_schema`).', '']
    for i, (t, d) in enumerate(TABLAS.items(), 1):
        out += [f'## {i}. {t}', '', d, '', '| Columna | Tipo | Nulo | Llave | Descripción |', '|---|---|---|---|---|']
        for c in cols[t]:
            out.append(f"| {c['col']} | {c['tipo']} | {'sí' if c['nulo'] else 'no'} | {llave(c)} | {DESC.get(t + '.' + c['col'], '')} |")
        out.append('')
    open('docs/diccionario_datos.md', 'w', encoding='utf-8').write('\n'.join(out))
    faltan = [t + '.' + c['col'] for t in cols for c in cols[t] if t + '.' + c['col'] not in DESC]
    print('listo', 'sin descripción: ' + ', '.join(faltan) if faltan else '')
