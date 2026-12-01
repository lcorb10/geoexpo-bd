-- ═══════════════════════════════════════════════════════════════
-- Migración 014 · Nombre visible de las ubicaciones nuevas
-- Una ubicación creada en «Editar plano» puede mostrarse con su número (117) o como «Lateral N».
-- En ese caso el número de mesa queda solo por dentro (170+) y en el sitio, el jurado y el comité se ve «Lateral N».
-- Cómo usarlo: SQL Editor → New query → pegar → Run. Se puede volver a correr.
-- Correr ANTES de fusionar: las tres apps leen esta columna.
-- ═══════════════════════════════════════════════════════════════

alter table puestos_mapa add column if not exists etiqueta text;
alter table puestos_mapa drop constraint if exists puestos_mapa_etiqueta_unica;
alter table puestos_mapa add constraint puestos_mapa_etiqueta_unica unique (etiqueta);
