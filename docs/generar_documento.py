"""Genera docs/Documento_GeoExpo_BD.docx (máx. 5 páginas de contenido + portada), en blanco y negro.

Uso: python docs/generar_documento.py <logo_uninorte.png>
Requiere python-docx. Lee el diccionario desde docs/generar_diccionario.py y el catálogo exportado (columnas.txt).
"""
import sys
from pathlib import Path
from docx import Document
from docx.enum.section import WD_SECTION
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH, WD_BREAK
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Cm, Pt, RGBColor

RAIZ = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RAIZ / 'docs'))
import generar_diccionario as dic  # noqa: E402

LOGO = sys.argv[1] if len(sys.argv) > 1 else None
COLUMNAS = sys.argv[2] if len(sys.argv) > 2 else None
FUENTE = 'Cambria'
NEGRO = RGBColor(0, 0, 0)

doc = Document()
sec = doc.sections[0]
sec.page_width, sec.page_height = Cm(21.59), Cm(27.94)          # carta
sec.left_margin = sec.right_margin = Cm(2.3)
sec.top_margin, sec.bottom_margin = Cm(2.2), Cm(2.0)
ANCHO = sec.page_width - sec.left_margin - sec.right_margin

# ── Estilos ───────────────────────────────────────────────────────────────
def fuente(estilo, tam, negrita=False):
    estilo.font.name = FUENTE
    estilo.font.size = Pt(tam)
    estilo.font.bold = negrita
    estilo.font.color.rgb = NEGRO
    rpr = estilo.element.get_or_add_rPr()
    rf = rpr.find(qn('w:rFonts'))
    if rf is None:
        rf = OxmlElement('w:rFonts'); rpr.append(rf)
    for a in ('w:ascii', 'w:hAnsi', 'w:cs', 'w:eastAsia'):
        rf.set(qn(a), FUENTE)
    for a in ('w:asciiTheme', 'w:hAnsiTheme', 'w:cstheme', 'w:eastAsiaTheme'):   # el tema de Word gana si se deja
        if rf.get(qn(a)) is not None:
            del rf.attrib[qn(a)]

normal = doc.styles['Normal']
fuente(normal, 10.5)
normal.paragraph_format.space_after = Pt(4)
normal.paragraph_format.line_spacing = 1.08
for nivel, tam in ((1, 13.5), (2, 11.5)):
    h = doc.styles[f'Heading {nivel}']
    fuente(h, tam, True)
    h.font.italic = False
    h.paragraph_format.space_before = Pt(10 if nivel == 1 else 6)
    h.paragraph_format.space_after = Pt(4)
    h.paragraph_format.keep_with_next = True


def parrafo(texto='', estilo=None, alin=None, tam=None, negrita=False, cursiva=False, sangria=True, despues=None):
    p = doc.add_paragraph(style=estilo)
    if alin is not None:
        p.alignment = alin
    elif estilo is None:
        p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
    if sangria and estilo is None and alin is None:
        p.paragraph_format.first_line_indent = Cm(0.6)
    if despues is not None:
        p.paragraph_format.space_after = Pt(despues)
    if texto:
        partes(p, texto, tam, negrita, cursiva)
    return p


def partes(p, texto, tam=None, negrita=False, cursiva=False):
    """Texto con `código` en monoespaciada y **negrita**."""
    import re
    for trozo in re.split(r'(`[^`]+`|\*\*[^*]+\*\*)', texto):
        if not trozo:
            continue
        if trozo.startswith('`'):
            r = p.add_run(trozo[1:-1]); r.font.name = 'Consolas'; r.font.size = Pt((tam or 10.5) - 1)
        elif trozo.startswith('**'):
            r = p.add_run(trozo[2:-2]); r.bold = True
            if tam: r.font.size = Pt(tam)
        else:
            r = p.add_run(trozo); r.bold = negrita
            if tam: r.font.size = Pt(tam)
        r.italic = cursiva or r.italic
    return p


def vineta(texto, tam=None):
    p = doc.add_paragraph(style='List Bullet')
    p.paragraph_format.space_after = Pt(2)
    p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
    partes(p, texto, tam)
    return p


def borde(celda, lado, grosor):
    tcPr = celda._tc.get_or_add_tcPr()
    bordes = tcPr.find(qn('w:tcBorders'))
    if bordes is None:
        bordes = OxmlElement('w:tcBorders'); tcPr.append(bordes)
    b = OxmlElement(f'w:{lado}')
    b.set(qn('w:val'), 'single'); b.set(qn('w:sz'), str(grosor)); b.set(qn('w:color'), '000000')
    bordes.append(b)


def margen_celdas(tabla, cm=0.08):
    tblPr = tabla._tbl.tblPr
    m = OxmlElement('w:tblCellMar')
    for lado in ('top', 'bottom'):
        e = OxmlElement(f'w:{lado}'); e.set(qn('w:w'), str(int(cm * 567))); e.set(qn('w:type'), 'dxa'); m.append(e)
    tblPr.append(m)


def tabla(cabecera, filas, anchos, tam=8.5):
    """Tabla estilo «booktabs»: línea gruesa arriba y abajo, fina bajo la cabecera."""
    t = doc.add_table(rows=1, cols=len(cabecera))
    t.alignment = WD_TABLE_ALIGNMENT.CENTER
    t.autofit = False
    margen_celdas(t)
    for i, txt in enumerate(cabecera):
        c = t.rows[0].cells[i]
        c.text = ''
        partes(c.paragraphs[0], txt, tam, negrita=True)
        borde(c, 'top', 12); borde(c, 'bottom', 6)
    for fila in filas:
        celdas = t.add_row().cells
        for i, txt in enumerate(fila):
            celdas[i].text = ''
            partes(celdas[i].paragraphs[0], txt, tam)
    for c in t.rows[-1].cells:
        borde(c, 'bottom', 12)
    for fila in t.rows:
        for i, w in enumerate(anchos):
            fila.cells[i].width = Cm(w)
            for p in fila.cells[i].paragraphs:
                p.paragraph_format.space_after = Pt(0)
                p.paragraph_format.line_spacing = 1.0
    doc.add_paragraph().paragraph_format.space_after = Pt(2)
    return t


def figura(ruta, ancho_cm, pie):
    p = doc.add_paragraph(); p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_after = Pt(2); p.paragraph_format.keep_with_next = True
    p.add_run().add_picture(str(ruta), width=Cm(ancho_cm))
    c = doc.add_paragraph(); c.alignment = WD_ALIGN_PARAGRAPH.CENTER
    partes(c, pie, 9, cursiva=True)


def campo(parrafo, instr):
    r = parrafo.add_run()
    a = OxmlElement('w:fldChar'); a.set(qn('w:fldCharType'), 'begin')
    b = OxmlElement('w:instrText'); b.set(qn('xml:space'), 'preserve'); b.text = instr
    c = OxmlElement('w:fldChar'); c.set(qn('w:fldCharType'), 'end')
    r._r.append(a); r._r.append(b); r._r.append(c)


# ── Portada ───────────────────────────────────────────────────────────────
sec.different_first_page_header_footer = True
if LOGO:
    p = doc.add_paragraph(); p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_before = Pt(36)
    p.add_run().add_picture(LOGO, width=Cm(7.2))
for txt, tam in (('UNIVERSIDAD DEL NORTE', 11), ('Departamento de Ingeniería de Sistemas y Computación', 10), ('Bases de Datos · 202630', 10)):
    parrafo(txt, alin=WD_ALIGN_PARAGRAPH.CENTER, tam=tam, despues=0)
parrafo('', despues=60)
parrafo('PROYECTO FINAL', alin=WD_ALIGN_PARAGRAPH.CENTER, tam=24, despues=10)
parrafo('GeoExpo BD: plataforma de evaluación de la feria GeoExpo con PostgreSQL, API REST y contenedores Docker',
        alin=WD_ALIGN_PARAGRAPH.CENTER, tam=13, despues=70)
parrafo('Integrantes', alin=WD_ALIGN_PARAGRAPH.CENTER, tam=11, negrita=True, despues=2)
for n in ('Valerie Angulo', 'Sahory Blanco', 'Sebastián Corbacho Bris', 'Juan Díaz', 'Mateo Gómez', 'Cristian Viloria'):
    parrafo(n, alin=WD_ALIGN_PARAGRAPH.CENTER, tam=10.5, despues=0)
parrafo('', despues=18)
parrafo('Repositorio', alin=WD_ALIGN_PARAGRAPH.CENTER, tam=11, negrita=True, despues=2)
parrafo('github.com/lcorb10/geoexpo-bd', alin=WD_ALIGN_PARAGRAPH.CENTER, tam=10.5, despues=10)
parrafo('Aplicación en línea', alin=WD_ALIGN_PARAGRAPH.CENTER, tam=11, negrita=True, despues=2)
parrafo('geoexpo-bd.onrender.com', alin=WD_ALIGN_PARAGRAPH.CENTER, tam=10.5, despues=60)
parrafo('Barranquilla, Colombia', alin=WD_ALIGN_PARAGRAPH.CENTER, tam=10.5, despues=0)
parrafo('Diciembre de 2026', alin=WD_ALIGN_PARAGRAPH.CENTER, tam=10.5, despues=0)
doc.add_paragraph().add_run().add_break(WD_BREAK.PAGE)

# Encabezado y número de página (desde la página 2)
enc = sec.header.paragraphs[0]; enc.alignment = WD_ALIGN_PARAGRAPH.RIGHT
partes(enc, 'Proyecto Final – GeoExpo BD · Bases de Datos 202630', 9)
pie = sec.footer.paragraphs[0]; pie.alignment = WD_ALIGN_PARAGRAPH.CENTER
campo(pie, 'PAGE')

# ── 1. Problema ───────────────────────────────────────────────────────────
doc.add_heading('1.  Descripción del problema', 1)
parrafo('GeoExpo es la feria de proyectos de física y geología de la universidad: más de 150 grupos exponen en '
        'un coliseo y tres laboratorios, y unos 20 profesores los califican con una rúbrica. Sin un sistema, el '
        'comité debe repartir las mesas a mano cuidando que **ningún profesor evalúe a sus propios estudiantes** y '
        'que nadie pase de su cupo, recoger planillas en papel y promediar notas para elegir ganadores, con '
        'errores y demoras.')
parrafo('El proyecto construye una plataforma donde el comité registra proyectos y evaluadores y genera el reparto; '
        'cada profesor entra desde el celular con un PIN, ve su recorrido y envía la calificación; y el sistema '
        'calcula los resultados, los ganadores y deja una bitácora de cambios. Se partió de la versión que se usó en '
        'la feria, que dependía de un servicio externo (Supabase) y tenía reglas en el navegador, y se rehizo con una '
        'base PostgreSQL propia normalizada, toda la lógica de negocio dentro del motor, una API REST y Docker.')

# ── 2. Modelo de datos ────────────────────────────────────────────────────
doc.add_heading('2.  Modelo de datos', 1)
parrafo('El modelo tiene 22 tablas (figura 1). Para llevarlo a **tercera forma normal** se eliminaron las listas '
        'guardadas en una sola columna de la versión original: integrantes, profesores y NRC eran texto separado por '
        'comas (ahora `integrantes`, `proyecto_profesores` y `cursos`), las asignaturas y el apoyo a laboratorios del '
        'evaluador eran un arreglo y un JSON (`evaluador_asignaturas`, `apoyos_laboratorio`), y la rúbrica y las '
        'respuestas eran documentos JSON (`criterios`, `niveles`, `notas`). Cada atributo no clave depende solo de la '
        'llave de su tabla. Dos decisiones a resaltar: `evaluaciones` tiene una llave foránea compuesta hacia '
        '`asignaciones`, de modo que no puede existir una evaluación sin asignación; y `evaluaciones.porcentaje` es un '
        'dato derivado que se conserva para ordenar resultados sin recalcular, pero lo mantiene un trigger y la '
        'aplicación nunca lo escribe. `auditoria` guarda las filas en JSON a propósito: es una bitácora, no datos del negocio.')
figura(RAIZ / 'docs' / 'diagrama_er.png', 16.9, 'Figura 1. Diagrama entidad-relación (también en docs/diagrama_er.png).')

# ── 3. Diccionario de datos ───────────────────────────────────────────────
doc.add_heading('3.  Diccionario de datos', 1)
parrafo('Resumen por tabla. PK en negrita; FK con la tabla a la que apuntan. El detalle de cada columna (tipo, nulidad '
        'y descripción) está en `docs/diccionario_datos.md`, generado desde el catálogo de la base.', despues=4)
cols = dic.leer(COLUMNAS)
filas = []
for t, d in dic.TABLAS.items():
    lista = []
    for c in cols[t]:
        txt = f"**{c['col']}**" if c['pk'] else c['col']
        if c['fk']:
            txt += f" → {c['fk'].split('.')[0]}"
        lista.append(txt)
    filas.append([f'`{t}`', ', '.join(lista), d])
tabla(['Tabla', 'Columnas', 'Descripción'], filas, [3.4, 8.4, 5.2], tam=8)

# ── 4. Arquitectura ───────────────────────────────────────────────────────
doc.add_heading('4.  Arquitectura', 1)
figura(RAIZ / 'docs' / 'arquitectura.png', 15.5, 'Figura 2. Contenedores orquestados con docker-compose: app, db y adminer.')
vineta('**Contenedor db** (`postgres:17-alpine`): contiene el modelo y la lógica programable. Los scripts `sql/01` a `06` '
       '(esquema, funciones, procedimientos, vistas, triggers y seed) se cargan solos en el primer arranque. Los datos '
       'viven en el volumen `pgdata`, así que sobreviven a `docker compose down`. Su puerto solo se abre en `127.0.0.1` del propio PC.')
vineta('**Contenedor app** (Node 22 + Express): expone la API REST en `/api`, su documentación Swagger en `/docs` y '
       'las tres apps React compiladas (sitio público, jurado y comité). Se conecta a la base con el host `db` por la '
       'red interna `interna`. Las fotos de los proyectos se guardan en el volumen `fotos`.')
vineta('**Contenedor adminer** (`adminer:4.8.1`): panel web de administración para ver tablas y correr SQL. Solo escucha en `127.0.0.1` del propio computador, así que no es una puerta para el cliente, y lo que se hace en él también pasa por los triggers.')
vineta('El cliente solo habla con la app por el puerto 8080; nunca accede a la base. El comité se autentica con '
       'contraseña (bcrypt en la base) y recibe un JWT; el jurado usa nombre + PIN y un token de sesión que valida la '
       'propia base. La API hace CRUD completo de proyectos, evaluadores, zonas, asignaturas, cursos, asignaciones y premios.')

# ── 5. Lógica programable ─────────────────────────────────────────────────
doc.add_heading('5.  Funciones, procedimientos, vistas y triggers', 1)
parrafo('Las reglas del negocio viven en el motor para que ninguna aplicación pueda saltarlas. La API solo invoca '
        'estos objetos; los procedimientos se llaman con CALL fuera de una transacción abierta para que su COMMIT aplique.', despues=4)
logica = [
    ['**Funciones (13)**', '', ''],
    ['`ingresar(evaluador, pin)`', 'Valida el PIN con bcrypt y abre una sesión. 5 fallos seguidos bloquean 10 minutos.', 'Evita adivinar PIN de 4 dígitos.'],
    ['`evaluador_de(token)`', 'Devuelve el evaluador de una sesión vigente o lanza `sesion_invalida`.', 'Un solo punto de control de sesión.'],
    ['`mi_recorrido(token)`', 'Proyectos asignados con zona, notas propias y evaluaciones recibidas. Oculta los que no tienen mesa.', 'Lo que el jurado ve en el celular.'],
    ['`enviar_evaluacion(...)`', 'Comprueba asignación y que estén todas las notas 1–5; guarda la evaluación y sus notas.', 'Nadie califica un proyecto ajeno ni deja notas a medias.'],
    ['`calcular_porcentaje(ev)`', 'Promedio ponderado de (nota − 1) ÷ 4 por criterio.', 'Regla de la rúbrica en un solo lugar.'],
    ['`es_propio(proy, ev)`', '¿El evaluador es profesor del proyecto, dicta su NRC o su asignatura?', 'Base de la regla de no evaluar a sus estudiantes.'],
    ['`login_comite(email, clave)`', 'Verifica la contraseña del comité y registra el último ingreso.', 'La API nunca ve hashes.'],
    ['Otras 6', '`listar_evaluadores`, `salir`, `fijar_pin`, `rubrica_json`, `notas_json`, `fijar_usuario` (usuario para la auditoría).', 'Apoyo a la API y a las apps.'],
    ['**Procedimientos (4)**', '', ''],
    ['`guardar_reparto(pares)`', 'Borra las asignaciones sin evaluación e inserta el reparto nuevo; COMMIT al final.', 'Antes eran muchas llamadas: un fallo dejaba el reparto a medias. Ahora es todo o nada.'],
    ['`finalizar_resultados()`', 'Toma los 3 mejores de `ranking_general` y los guarda como ganadores; conserva los reconocimientos manuales.', 'Regla de premiación en la base, reproducible.'],
    ['`guardar_proyecto(datos, id)`', 'Crea o edita un proyecto junto con sus integrantes y profesores.', 'Tres tablas en una transacción.'],
    ['`guardar_rubrica(config)`', 'Reemplaza criterios y niveles; no deja borrar un criterio que ya tiene notas.', 'Protege las evaluaciones hechas.'],
    ['**Vistas (4)**', '', ''],
    ['`vista_proyectos`', 'Proyecto + asignatura + zona + integrantes + profesores + asignados (multitabla).', 'Reconstruye en una fila lo que la normalización separó.'],
    ['`resultados`', 'Promedio, evaluaciones, destacados y si es elegible (multitabla).', 'Tablero del comité y exportación.'],
    ['`ranking_general`', 'Posición de cada proyecto elegible con desempates.', 'La usa `finalizar_resultados`.'],
    ['`avance_evaluadores`', 'Asignados, hechos y pendientes por evaluador.', 'Mandar refuerzos a mesas rezagadas.'],
    ['**Triggers (6)**', '', ''],
    ['Auditoría', 'AFTER en proyectos, evaluaciones, premios y usuarios: guarda la fila antes/después y el usuario.', 'Responder quién cambió una nota o un premio.'],
    ['Validación de asignación', 'BEFORE en asignaciones: invitados, sin mesa, inactivos, cupo y propios estudiantes.', 'Ninguna vía (reparto, ajuste o API) salta las reglas.'],
    ['Recálculo del porcentaje', 'AFTER por sentencia en notas, con tablas de transición.', 'Mantiene el dato derivado sin que la app lo escriba.'],
    ['Fecha de modificación', 'BEFORE UPDATE en proyectos, evaluaciones y puestos del plano.', 'Saber cuándo cambió cada registro.'],
    ['Asignatura por NRC', 'BEFORE en proyectos: la asignatura sale del curso.', 'Dependencia que un CHECK no puede expresar.'],
    ['Cierre de sesiones', 'AFTER al cambiar PIN o desactivar: borra sesiones y bloqueos.', 'Un PIN filtrado deja de servir al cambiarlo.'],
]
t = tabla(['Objeto', 'Qué hace', 'Por qué'], logica, [3.9, 7.8, 5.3], tam=8)
for fila in t.rows:
    if fila.cells[1].text == '' and fila.cells[0].text:
        celda = fila.cells[0].merge(fila.cells[2])
        for p in celda.paragraphs[1:]:          # la unión deja párrafos vacíos de las otras celdas
            if not p.text:
                p._element.getparent().remove(p._element)

# ── 6. Conclusiones ───────────────────────────────────────────────────────
doc.add_heading('6.  Conclusiones', 1)
parrafo('Llevar las reglas a la base de datos fue la decisión con más impacto: el reparto dejó de quedar a medias '
        'gracias a la transacción del procedimiento, y la regla de no evaluar a los propios estudiantes se cumple venga '
        'el cambio de donde venga. Normalizar hizo visibles relaciones N:M que el texto ocultaba (profesores, NRC), lo '
        'que volvió exacta esa regla. Docker permite levantar todo con un comando y con datos de prueba listos. Como '
        'trabajo futuro queda publicar la plataforma en la web y agregar pruebas automáticas.')

salida = RAIZ / 'docs' / 'Documento_GeoExpo_BD.docx'
doc.save(salida)
print('Listo:', salida)
