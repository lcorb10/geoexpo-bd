-- ═══════════════════════════════════════════════════════════════
-- Migración 010 · Cupo de cada evaluador
-- Cada profesor tiene un tiempo distinto: el cupo es el máximo de mesas que le puede dar el reparto.
-- Mínimo 5 por profesor; vacío = sin límite. Cómo usarlo: SQL Editor → New query → pegar → Run. Se puede volver a correr.
-- Correr ANTES de fusionar: el panel nuevo lee y guarda esta columna.
-- ═══════════════════════════════════════════════════════════════

alter table evaluadores add column if not exists cupo int check (cupo is null or cupo >= 5);
-- Si ya se había corrido la versión sin mínimo, se reemplaza la regla
alter table evaluadores drop constraint if exists evaluadores_cupo_check;
alter table evaluadores add constraint evaluadores_cupo_check check (cupo is null or cupo >= 5);
