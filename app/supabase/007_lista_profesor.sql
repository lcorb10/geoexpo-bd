-- ═══════════════════════════════════════════════════════════════
-- Migración 007 · Datos de la lista del profesor (OneDrive)
-- Cada proyecto guarda sus profesores, el video de YouTube, lo que necesita en la mesa
-- (agua, fuego, oscuridad, puesto grande) y si está confirmado.
--   confirmado     → sale en el sitio y entra al reparto de evaluadores
--   por confirmar  → sale en el sitio y entra al reparto; el comité lo revisa
--   no confirmado  → oculto (publicado = false) y fuera del reparto, pero guardado
-- Cómo usarlo: SQL Editor → New query → pegar → Run. Se puede volver a correr.
-- Correr ANTES de fusionar: el sitio nuevo pide estas columnas y solo agrega, no cambia nada existente.
-- ═══════════════════════════════════════════════════════════════

alter table proyectos add column if not exists profesores text;
alter table proyectos add column if not exists video_url  text;
alter table proyectos add column if not exists requisitos text;
alter table proyectos add column if not exists estado     text not null default 'confirmado';

alter table proyectos drop constraint if exists proyectos_estado_check;
alter table proyectos add constraint proyectos_estado_check
  check (estado in ('confirmado', 'por confirmar', 'no confirmado'));
