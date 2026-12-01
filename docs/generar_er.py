"""Genera docs/diagrama_er.dot (Graphviz) desde el catálogo de la base (columnas.txt de catalogo.sql).

Uso:  python docs/generar_er.py columnas.txt
      dot -Tpng -Gdpi=200 docs/diagrama_er.dot -o docs/diagrama_er.png
Notación pata de gallo: el lado «muchos» lleva el pie de cuervo; la línea discontinua indica FK opcional (nula).
"""
import sys
from collections import OrderedDict
from html import escape

cols = OrderedDict()
for linea in open(sys.argv[1], encoding='utf-8'):
    if not linea.strip():
        continue
    t, c, tipo, nulo, pk, fk, _ = linea.rstrip('\n').split('|')
    cols.setdefault(t, []).append(dict(col=c, tipo=tipo, nulo=nulo == 'YES', pk=pk == 't', fk=fk))

GRUPOS = [
    ('Personas', ['evaluadores', 'evaluador_asignaturas', 'cursos', 'apoyos_laboratorio', 'laboratorios', 'sesiones', 'intentos_pin']),
    ('Proyectos', ['proyectos', 'integrantes', 'proyecto_profesores', 'asignaturas', 'zonas', 'premios']),
    ('Evaluación', ['asignaciones', 'evaluaciones', 'notas', 'criterios', 'niveles', 'rubrica']),
    ('Independientes', ['usuarios_comite', 'puestos_mapa', 'auditoria']),
]

out = ['digraph ER {',
       '  graph [rankdir=LR, splines=true, nodesep=0.25, ranksep=0.9, fontname="Helvetica", bgcolor="white", pad=0.2];',
       '  node [shape=plain, fontname="Helvetica", fontsize=10];',
       '  edge [color="#333333", arrowsize=0.8, penwidth=1.0, dir=both];']
for g, tablas in GRUPOS:
    for t in tablas:
        filas = [f'<tr><td colspan="3" bgcolor="#222222" align="center"><font color="white"><b>{t.upper()}</b></font></td></tr>']
        for c in cols[t]:
            llave = 'PK' if c['pk'] else ''
            if c['fk']:
                llave = (llave + ' FK').strip()
            nombre = f"<b>{escape(c['col'])}</b>" if c['pk'] else escape(c['col'])
            filas.append(f'<tr><td align="left" port="{c["col"]}_i">{nombre}</td><td align="left"><font color="#555555">{escape(c["tipo"])}</font></td><td align="left" port="{c["col"]}_d">{llave}</td></tr>')
        tabla = '<table border="1" cellborder="0" cellspacing="0" cellpadding="3">' + ''.join(filas) + '</table>'
        out.append(f'  {t} [label=<{tabla}>];')

# Relaciones: una por cada FK (lado hijo = muchos, salvo cuando la FK es toda la PK de una sola columna → 1:1)
for t, cs in cols.items():
    pks = [c for c in cs if c['pk']]
    for c in cs:
        if not c['fk']:
            continue
        for ref in c['fk'].split(', '):
            rt, rc = ref.split('.')
            if rt == t and rc == c['col']:
                continue
            if t == 'evaluaciones' and rt == 'asignaciones':
                continue   # FK compuesta: se dibuja una sola vez abajo
            uno_a_uno = c['pk'] and len(pks) == 1
            cola = 'teeodot' if uno_a_uno else 'crowodot'
            if not c['nulo'] and not uno_a_uno:
                cola = 'crowtee'
            estilo = 'dashed' if c['nulo'] else 'solid'
            out.append(f'  {rt}:{rc}_d:e -> {t}:{c["col"]}_i:w [arrowtail=teetee, arrowhead={cola}, style={estilo}];')
out.append('  asignaciones:evaluador_id_d:e -> evaluaciones:evaluador_id_i:w [arrowtail=teetee, arrowhead=teeodot, label=<<font point-size="8">FK compuesta</font>>];')
out.append('}')
open('docs/diagrama_er.dot', 'w', encoding='utf-8').write('\n'.join(out) + '\n')
print('listo')
