-- ═══════════════════════════════════════════════════════════════════════════
-- GeoExpo BD · 04 · Vistas
-- Consultas de lectura que usan el sitio público, el jurado y el comité.
-- ═══════════════════════════════════════════════════════════════════════════

-- 1) vista_proyectos (multitabla): cada proyecto con su asignatura, zona, integrantes y profesores
--    juntos en una fila. Reemplaza las columnas de texto que se eliminaron al normalizar.
create or replace view vista_proyectos as
select p.id, p.mesa, p.titulo, p.institucion, p.asignatura_id, a.nombre as asignatura,
       coalesce(a.evaluable, true) as evaluable, p.nrc, p.zona_id, z.nombre as zona, z.orden as zona_orden,
       p.area, p.modalidad, p.categoria, p.estado, p.publicado, p.video_url, p.requisitos, p.imagen_ruta,
       (select string_agg(i.nombre, ', ' order by i.orden, i.id) from integrantes i where i.proyecto_id = p.id) as integrantes,
       (select coalesce(jsonb_agg(i.nombre order by i.orden, i.id), '[]') from integrantes i where i.proyecto_id = p.id) as lista_integrantes,
       (select string_agg(e.nombre, ', ' order by e.nombre) from proyecto_profesores pp join evaluadores e on e.id = pp.evaluador_id
         where pp.proyecto_id = p.id) as profesores,
       (select coalesce(jsonb_agg(pp.evaluador_id order by pp.evaluador_id), '[]') from proyecto_profesores pp
         where pp.proyecto_id = p.id) as profesor_ids,
       (select count(*) from asignaciones s where s.proyecto_id = p.id) as asignados,
       p.creado, p.actualizado
  from proyectos p
  left join asignaturas a on a.id = p.asignatura_id
  left join zonas z on z.id = p.zona_id;

-- 2) resultados (multitabla): promedio, evaluaciones recibidas y si ya es elegible para premio
create or replace view resultados as
select p.id as proyecto_id, p.mesa, p.titulo, a.nombre as asignatura, coalesce(a.evaluable, true) as evaluable,
       p.categoria, p.zona_id, p.area,
       (select string_agg(i.nombre, ', ' order by i.orden, i.id) from integrantes i where i.proyecto_id = p.id) as integrantes,
       (select string_agg(e2.nombre, ', ' order by e2.nombre) from proyecto_profesores pp join evaluadores e2 on e2.id = pp.evaluador_id
         where pp.proyecto_id = p.id) as profesores,
       (select count(*) from asignaciones s where s.proyecto_id = p.id) as asignados,
       count(e.id)                        as evaluaciones,
       round(avg(e.porcentaje), 2)        as promedio,
       count(*) filter (where e.destacar) as destacados,
       count(e.id) >= (select minimo_evaluaciones from rubrica where id = 1) as elegible
  from proyectos p
  left join asignaturas a on a.id = p.asignatura_id
  left join evaluaciones e on e.proyecto_id = p.id
 group by p.id, a.nombre, a.evaluable;

-- 3) ranking_general: posición de cada proyecto elegible en toda la feria (lo usa finalizar_resultados)
create or replace view ranking_general as
select row_number() over (order by r.promedio desc, r.destacados desc, r.evaluaciones desc, r.mesa) as puesto,
       r.proyecto_id, r.mesa, r.titulo, r.asignatura, r.promedio, r.destacados, r.evaluaciones
  from resultados r
 where r.elegible and r.evaluable;

-- 4) avance_evaluadores: cuántos proyectos tiene y ya calificó cada evaluador (para mandar refuerzos)
create or replace view avance_evaluadores as
select v.id as evaluador_id, v.nombre, v.activo, v.laboratorio,
       count(distinct s.proyecto_id)                         as asignadas,
       count(distinct e.id)                                  as hechas,
       count(distinct s.proyecto_id) - count(distinct e.id)  as pendientes,
       max(e.actualizada)                                    as ultima
  from evaluadores v
  left join asignaciones s on s.evaluador_id = v.id
  left join evaluaciones e on e.evaluador_id = v.id
 group by v.id;
