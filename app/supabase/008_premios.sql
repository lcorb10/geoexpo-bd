-- ═══════════════════════════════════════════════════════════════
-- Migración 008 · Ganadores elegidos a mano por el comité
-- En Resultados → «Elijo yo», el comité marca cada proyecto como Ganador o Reconocimiento.
-- Solo el comité lee y escribe esta tabla. Si se borra el proyecto, se borra su marca.
-- Cómo usarlo: SQL Editor → New query → pegar → Run. Se puede volver a correr.
-- Correr ANTES de fusionar: el panel nuevo lee esta tabla.
-- ═══════════════════════════════════════════════════════════════

create table if not exists premios (
  proyecto_id int primary key references proyectos(id) on delete cascade,
  resultado   text not null check (resultado in ('Ganador', 'Reconocimiento')),
  elegido     timestamptz not null default now()
);
alter table premios enable row level security;
drop policy if exists "comite todo" on premios;
create policy "comite todo" on premios for all to authenticated using (es_comite()) with check (es_comite());
revoke all on premios from anon;
grant select, insert, update, delete on premios to authenticated;
