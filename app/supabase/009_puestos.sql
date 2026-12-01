-- ═══════════════════════════════════════════════════════════════
-- Migración 009 · Puesto de cada ganador (1.º, 2.º, 3.º…)
-- En Resultados → «Elijo yo», al marcar «Ganador» el comité elige el puesto dentro del grupo.
-- Cómo usarlo: SQL Editor → New query → pegar → Run. Se puede volver a correr.
-- Correr ANTES de fusionar: el panel nuevo guarda esta columna.
-- ═══════════════════════════════════════════════════════════════

alter table premios add column if not exists puesto int check (puesto between 1 and 20);
