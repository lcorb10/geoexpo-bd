-- ═══════════════════════════════════════════════════════════════
-- Migración 011 · Asistentes de laboratorio
-- Los proyectos de cada laboratorio los evalúa solo su asistente (Carlos → Mecánica, Roberto → Calor y Ondas,
-- Handel → Electricidad). El asistente no recibe mesas del coliseo. Vacío = profesor normal.
-- Cómo usarlo: SQL Editor → New query → pegar → Run. Se puede volver a correr.
-- Correr ANTES de fusionar: el panel nuevo lee y guarda esta columna.
-- ═══════════════════════════════════════════════════════════════

alter table evaluadores add column if not exists laboratorio text;
alter table evaluadores drop constraint if exists evaluadores_laboratorio_check;
alter table evaluadores add constraint evaluadores_laboratorio_check check (laboratorio is null or laboratorio in ('LM', 'LC', 'LE'));
