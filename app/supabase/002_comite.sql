-- ═══════════════════════════════════════════════════════════════
-- Migración 002 · Panel del comité
-- 1) Lista blanca de correos del comité: ya no basta con estar autenticado.
-- 2) Asignaturas que dicta cada evaluador, para que nadie evalúe a sus estudiantes.
-- Cómo usarlo: SQL Editor → New query → pegar → Run. Se puede volver a correr.
-- ANTES de correrlo: cambia el correo de ejemplo por los correos reales del comité.
-- ═══════════════════════════════════════════════════════════════

create table if not exists comite (
  email  text primary key check (email = lower(email)),
  nombre text
);
alter table comite enable row level security;

-- ⚠️ Cambia este correo por el tuyo (y agrega una línea por cada miembro del comité)
insert into comite (email, nombre) values
  ('admin@ejemplo.edu.co', 'Administrador')
on conflict (email) do nothing;
delete from comite where email = 'otro@ejemplo.com';

create or replace function es_comite()
returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from comite where email = lower(coalesce(auth.jwt()->>'email', '')));
$$;
grant execute on function es_comite() to anon, authenticated;

-- Reemplaza «comite todo» (cualquier autenticado) por «solo correos de la lista»
do $$ declare t text; begin
  foreach t in array array['zonas','asignaturas','proyectos','evaluadores','asignaciones','sesiones','rubrica','evaluaciones','comite'] loop
    execute format('drop policy if exists "comite todo" on %I', t);
    execute format('create policy "comite todo" on %I for all to authenticated using (es_comite()) with check (es_comite())', t);
  end loop;
end $$;
grant select, insert, update, delete on comite to authenticated;

-- Asignaturas que dicta cada evaluador (ids de la tabla asignaturas)
alter table evaluadores add column if not exists asignaturas int[] not null default '{}';

-- fijar_pin: solo comité de la lista
create or replace function fijar_pin(p_nombre text, p_pin text)
returns void
language plpgsql security definer set search_path = public, extensions as $$
begin
  if not es_comite() then raise exception 'solo_comite' using errcode = '42501'; end if;
  if p_pin !~ '^[0-9]{4,6}$' then raise exception 'pin_invalido' using errcode = '22023'; end if;
  insert into evaluadores (nombre, pin_hash) values (trim(p_nombre), crypt(p_pin, gen_salt('bf')))
  on conflict (nombre) do update set pin_hash = excluded.pin_hash, activo = true;
  -- al cambiar el PIN se cierran sus sesiones abiertas
  delete from sesiones where evaluador_id = (select id from evaluadores where nombre = trim(p_nombre));
end $$;

-- Vista de resultados: además del promedio, cuántos evaluadores tiene asignados
drop view if exists resultados;
create view resultados with (security_invoker = true) as
select p.id as proyecto_id, p.mesa, p.titulo, a.nombre as asignatura, p.categoria, p.zona_id, p.area,
       (select count(*) from asignaciones s where s.proyecto_id = p.id) as asignados,
       count(e.id)                         as evaluaciones,
       round(avg(e.porcentaje), 2)         as promedio,
       count(*) filter (where e.destacar)  as destacados,
       count(e.id) >= coalesce((select (config->>'minimo_evaluaciones')::int from rubrica where id = 1), 2) as elegible
  from proyectos p
  left join asignaturas a on a.id = p.asignatura_id
  left join evaluaciones e on e.proyecto_id = p.id
 group by p.id, a.nombre;
revoke all on resultados from anon;
grant select on resultados to authenticated;

-- Avance por evaluador (para «mandar a alguien a las mesas rezagadas»)
drop view if exists avance_evaluadores;
create view avance_evaluadores with (security_invoker = true) as
select v.id as evaluador_id, v.nombre, v.activo,
       (select count(*) from asignaciones s where s.evaluador_id = v.id) as asignadas,
       (select count(*) from evaluaciones e where e.evaluador_id = v.id) as hechas,
       (select max(e.actualizada) from evaluaciones e where e.evaluador_id = v.id) as ultima
  from evaluadores v;
revoke all on avance_evaluadores from anon;
grant select on avance_evaluadores to authenticated;
