-- ═══════════════════════════════════════════════════════════════
-- Migración 016 · Mínimo por evaluador y apoyo en laboratorio
-- minimo: el reparto le da a ese evaluador primero hasta llegar a este número (vacío = sin mínimo).
-- apoyo_lab: un profesor del coliseo que además evalúa hasta N proyectos de un laboratorio, junto al
--   asistente. Ej.: {"LE": 4, "LM": 3}. Vacío = no apoya.
-- El cupo ahora puede ser desde 1 (Felipe Lamus evalúa máximo 3).
-- Cambios del 30 de octubre: salen Juan Carlos Ortiz, Álvaro González y Juan Carlos Miranda (inactivos);
-- Roberto → Electricidad, Handel → Mecánica, Carlos → Calor y Ondas; Hager Rivera y Frank Bula mínimo 10;
-- Frank apoya 4 de Electricidad y 3 de Mecánica; Felipe Lamus cupo 3 y dicta Geología.
-- Cómo usarlo: SQL Editor → New query → pegar → Run. Se puede volver a correr.
-- Correr ANTES de fusionar: el panel nuevo lee y guarda estas columnas.
-- ═══════════════════════════════════════════════════════════════

alter table evaluadores add column if not exists minimo int;
alter table evaluadores drop constraint if exists evaluadores_minimo_check;
alter table evaluadores add constraint evaluadores_minimo_check check (minimo is null or minimo >= 1);

alter table evaluadores add column if not exists apoyo_lab jsonb not null default '{}';

alter table evaluadores drop constraint if exists evaluadores_cupo_check;
alter table evaluadores add constraint evaluadores_cupo_check check (cupo is null or cupo >= 1);

-- Datos del 30 de octubre (por nombre; si alguien aún no existe, esa línea no cambia nada)
update evaluadores set activo = false
  where nombre ilike '%juan carlos ortiz%' or nombre ilike '%lvaro gonz%' or nombre ilike '%juan carlos miranda%';

update evaluadores set laboratorio = 'LE' where laboratorio is not null and nombre ilike '%roberto%';
update evaluadores set laboratorio = 'LM' where laboratorio is not null and nombre ilike '%handel%';
update evaluadores set laboratorio = 'LC' where laboratorio is not null and nombre ilike '%carlos%'
  and nombre not ilike '%juan carlos%';

update evaluadores set minimo = 10 where nombre ilike '%hager%' or nombre ilike '%frank%bula%';
update evaluadores set apoyo_lab = '{"LE": 4, "LM": 3}' where nombre ilike '%frank%bula%';

update evaluadores set cupo = 3,
  asignaturas = (select array_agg(distinct x) from unnest(asignaturas || array[(select id from asignaturas where nombre = 'Geología')]) x)
  where nombre ilike '%felipe%lamus%';

-- Para revisar
select nombre, activo, laboratorio, cupo, minimo, apoyo_lab from evaluadores order by activo desc, nombre;
