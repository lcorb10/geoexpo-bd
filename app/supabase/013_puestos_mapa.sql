-- ═══════════════════════════════════════════════════════════════
-- Migración 013 · Ubicaciones del plano que el comité crea y arrastra
-- Cada fila es un puesto del plano del coliseo con su posición (coordenadas del plano):
--   nuevo = true  → ubicación creada por el comité, con el número que eligió (no choca con ninguna mesa)
--   nuevo = false → una mesa fija (1–107, laterales) que se arrastró a otro lugar; su número y zona no cambian
-- Todos la leen (sitio, jurado); solo el comité la escribe.
-- Cómo usarlo: SQL Editor → New query → pegar → Run. Se puede volver a correr.
-- Correr ANTES de fusionar: el panel nuevo guarda en esta tabla.
-- ═══════════════════════════════════════════════════════════════

create table if not exists puestos_mapa (
  mesa        int primary key check (mesa > 0 and mesa < 1000),
  x           real not null,
  y           real not null,
  nuevo       boolean not null default false,
  actualizado timestamptz not null default now()
);
alter table puestos_mapa enable row level security;
drop policy if exists "todos leen" on puestos_mapa;
create policy "todos leen" on puestos_mapa for select to anon, authenticated using (true);
drop policy if exists "comite escribe" on puestos_mapa;
create policy "comite escribe" on puestos_mapa for all to authenticated using (es_comite()) with check (es_comite());
grant select on puestos_mapa to anon, authenticated;
grant insert, update, delete on puestos_mapa to authenticated;

-- Zona de las ubicaciones nuevas
insert into zonas (id, nombre, orden) values ('U', 'Coliseo · ubicaciones adicionales', 9)
  on conflict (id) do nothing;
