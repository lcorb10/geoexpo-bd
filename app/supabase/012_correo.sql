-- ═══════════════════════════════════════════════════════════════
-- Migración 012 · Correo de cada evaluador
-- Solo lo ve el comité (la tabla evaluadores no es pública). Los PIN se siguen entregando en persona.
-- Cómo usarlo: SQL Editor → New query → pegar → Run. Se puede volver a correr.
-- Correr ANTES de fusionar: el panel nuevo lee y guarda esta columna.
-- ═══════════════════════════════════════════════════════════════

alter table evaluadores add column if not exists correo text;
