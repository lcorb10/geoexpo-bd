-- ═══════════════════════════════════════════════════════════════
-- Geo-ExpoFísica 2026 · Esquema de base de datos (Supabase / Postgres)
-- Cómo usarlo: Supabase → SQL Editor → New query → pegar todo → Run.
-- Se puede volver a correr: borra y recrea las funciones y políticas.
--
-- Seguridad:
--   · Público (anon): lee proyectos publicados, zonas, asignaturas y rúbrica.
--   · Evaluadores: NO tienen cuenta. Eligen su nombre + PIN → reciben un
--     token de sesión. Todo lo hacen por funciones (RPC) que validan el token.
--   · Comité: usuarios de Supabase Auth (correo + contraseña, los crea el
--     dueño del proyecto en Authentication → Users). Tienen acceso total.
-- ═══════════════════════════════════════════════════════════════

create extension if not exists pgcrypto with schema extensions;

-- ── Tablas ──────────────────────────────────────────────────────
create table if not exists zonas (
  id      text primary key,               -- 'A', 'B', …
  nombre  text not null,                  -- 'Pasillo norte'
  orden   int  not null default 0
);

create table if not exists asignaturas (
  id      serial primary key,
  nombre  text not null unique,
  activa  boolean not null default true
);

create table if not exists proyectos (
  id             serial primary key,
  mesa           int  not null unique check (mesa > 0),
  titulo         text not null,
  integrantes    text,
  institucion    text,
  asignatura_id  int  references asignaturas(id),
  zona_id        text references zonas(id),
  area           text check (area in ('Mecánica','Electromagnetismo','Calor y Ondas','Física Moderna','Biofísica','Geofísica')),
  modalidad      char(1) check (modalidad in ('A','B')),
  categoria      text check (categoria in ('Primaria','Bachillerato','Universitario')),
  publicado      boolean not null default true,
  creado         timestamptz not null default now()
);

create table if not exists evaluadores (
  id        serial primary key,
  nombre    text not null unique,
  pin_hash  text not null,                -- crypt(pin, gen_salt('bf'))
  activo    boolean not null default true
);

create table if not exists asignaciones (
  proyecto_id   int not null references proyectos(id) on delete cascade,
  evaluador_id  int not null references evaluadores(id) on delete cascade,
  primary key (proyecto_id, evaluador_id)
);

create table if not exists sesiones (
  token         uuid primary key default gen_random_uuid(),
  evaluador_id  int not null references evaluadores(id) on delete cascade,
  creada        timestamptz not null default now(),
  expira        timestamptz not null default now() + interval '14 hours'
);

-- Una sola fila: la rúbrica vigente (editable por el comité, sin programar)
create table if not exists rubrica (
  id      int primary key default 1 check (id = 1),
  config  jsonb not null,
  editada timestamptz not null default now()
);

create table if not exists evaluaciones (
  id            bigserial primary key,
  proyecto_id   int not null references proyectos(id) on delete cascade,
  evaluador_id  int not null references evaluadores(id) on delete cascade,
  respuestas    jsonb not null,           -- {"C1":[true,false,true,true], …}
  porcentaje    numeric(5,2) not null,    -- 0–100, calculado en el servidor
  destacar      boolean not null default false,
  creada        timestamptz not null default now(),
  actualizada   timestamptz not null default now(),
  unique (proyecto_id, evaluador_id)
);

-- ── Datos iniciales ────────────────────────────────────────────
-- Asignaturas: lista cerrada conocida de la feria pasada (editable por el comité)
insert into asignaturas (nombre) values
  ('Física Mecánica'),('Física Eléctrica'),('Física Calor y Ondas'),('Teoría Electromagnética'),
  ('Hidrogeología'),('Geología'),('Grupo CEIM'),('Colegio invitado')
on conflict (nombre) do nothing;

-- Rúbrica por defecto: Formato 3 (16 subítems sí/no), pesos 15/30/30/25.
-- PENDIENTE DE APROBACIÓN por el comité: se cambia aquí o desde el panel.
insert into rubrica (id, config) values (1, '{
  "formato": "subitems",
  "minimo_evaluaciones": 2,
  "criterios": [
    {"id":"C1","nombre":"Estética","peso":15,"subitems":["Stand ordenado","Póster legible: título, objetivo e integrantes","Montaje terminado","Usa diagramas o esquemas"]},
    {"id":"C2","nombre":"Explicación física","peso":30,"subitems":["Identifica la ley o principio","La relaciona con cada parte del montaje","Usa vocabulario y unidades correctas","Responde bien las preguntas del evaluador"]},
    {"id":"C3","nombre":"Funcionamiento","peso":30,"subitems":["Funciona en la mesa","Demuestra el fenómeno en vivo","Funciona de forma repetible","Muestra mediciones o resultados"]},
    {"id":"C4","nombre":"Impacto social","peso":25,"subitems":["Problemática o ley a comprobar claramente definida","Aplicación o beneficiario real","Compara teoría y resultados o justifica viabilidad","Originalidad"]}
  ]
}'::jsonb)
on conflict (id) do nothing;

-- ── Seguridad por filas ────────────────────────────────────────
alter table zonas        enable row level security;
alter table asignaturas  enable row level security;
alter table proyectos    enable row level security;
alter table evaluadores  enable row level security;
alter table asignaciones enable row level security;
alter table sesiones     enable row level security;
alter table rubrica      enable row level security;
alter table evaluaciones enable row level security;

drop policy if exists "publico lee zonas" on zonas;
drop policy if exists "publico lee asignaturas" on asignaturas;
drop policy if exists "publico lee proyectos" on proyectos;
drop policy if exists "publico lee rubrica" on rubrica;
create policy "publico lee zonas"       on zonas       for select using (true);
create policy "publico lee asignaturas" on asignaturas for select using (activa);
create policy "publico lee proyectos"   on proyectos   for select using (publicado);
create policy "publico lee rubrica"     on rubrica     for select using (true);

-- Comité (usuarios autenticados): acceso total a todo
do $$ declare t text; begin
  foreach t in array array['zonas','asignaturas','proyectos','evaluadores','asignaciones','sesiones','rubrica','evaluaciones'] loop
    execute format('drop policy if exists "comite todo" on %I', t);
    execute format('create policy "comite todo" on %I for all to authenticated using (true) with check (true)', t);
  end loop;
end $$;
-- evaluadores, asignaciones, sesiones y evaluaciones NO tienen política para anon:
-- el público no puede leerlas ni escribirlas directamente.

-- ── Funciones para evaluadores (RPC) ───────────────────────────
-- Lista de nombres para la pantalla de ingreso (sin PIN)
create or replace function listar_evaluadores()
returns table (id int, nombre text)
language sql security definer set search_path = public as $$
  select id, nombre from evaluadores where activo order by nombre;
$$;

-- Ingreso: nombre + PIN → token de sesión (o null si el PIN no coincide)
create or replace function ingresar(p_evaluador int, p_pin text)
returns uuid
language plpgsql security definer set search_path = public, extensions as $$
declare v_token uuid;
begin
  if exists (select 1 from evaluadores
             where id = p_evaluador and activo and pin_hash = crypt(p_pin, pin_hash)) then
    delete from sesiones where expira < now();
    insert into sesiones (evaluador_id) values (p_evaluador) returning token into v_token;
    return v_token;
  end if;
  perform pg_sleep(0.6);   -- frena intentos de adivinar el PIN
  return null;
end $$;

-- Valida el token y devuelve el id del evaluador (error si no es válido)
create or replace function _evaluador_de(p_token uuid)
returns int
language plpgsql security definer set search_path = public as $$
declare v int;
begin
  select s.evaluador_id into v from sesiones s join evaluadores e on e.id = s.evaluador_id
   where s.token = p_token and s.expira > now() and e.activo;
  if v is null then raise exception 'sesion_invalida' using errcode = '28000'; end if;
  return v;
end $$;

-- Mi recorrido: proyectos asignados, con estado y cuántas evaluaciones tiene cada uno
create or replace function mi_recorrido(p_token uuid)
returns table (proyecto_id int, mesa int, titulo text, integrantes text, asignatura text,
               zona_id text, zona text, zona_orden int, area text, modalidad char(1), categoria text,
               mi_porcentaje numeric, mis_respuestas jsonb, mi_destacar boolean, recibidas bigint)
language plpgsql security definer set search_path = public as $$
declare v int := _evaluador_de(p_token);
begin
  return query
  select p.id, p.mesa, p.titulo, p.integrantes, a.nombre, z.id, z.nombre, coalesce(z.orden, 999),
         p.area, p.modalidad, p.categoria, ev.porcentaje, ev.respuestas, ev.destacar,
         (select count(*) from evaluaciones x where x.proyecto_id = p.id)
    from asignaciones s
    join proyectos p on p.id = s.proyecto_id
    left join asignaturas a on a.id = p.asignatura_id
    left join zonas z on z.id = p.zona_id
    left join evaluaciones ev on ev.proyecto_id = p.id and ev.evaluador_id = v
   where s.evaluador_id = v
   order by coalesce(z.orden, 999), p.mesa;
end $$;

-- Calcula el porcentaje 0–100 con la rúbrica vigente
create or replace function _calcular_porcentaje(p_respuestas jsonb)
returns numeric
language plpgsql stable security definer set search_path = public as $$
declare cfg jsonb; c jsonb; total numeric := 0; pesos numeric := 0; marcadas int; n int;
begin
  select config into cfg from rubrica where id = 1;
  for c in select * from jsonb_array_elements(cfg->'criterios') loop
    n := jsonb_array_length(c->'subitems');
    select count(*) into marcadas
      from jsonb_array_elements(coalesce(p_respuestas->(c->>'id'), '[]'::jsonb)) e
     where e = 'true'::jsonb;
    if n > 0 then
      total := total + (c->>'peso')::numeric * least(marcadas, n)::numeric / n;
      pesos := pesos + (c->>'peso')::numeric;
    end if;
  end loop;
  if pesos = 0 then return 0; end if;
  return round(total / pesos * 100, 2);
end $$;

-- Enviar (o corregir) una evaluación. Solo para proyectos asignados.
create or replace function enviar_evaluacion(p_token uuid, p_proyecto int, p_respuestas jsonb, p_destacar boolean default false)
returns numeric
language plpgsql security definer set search_path = public as $$
declare v int := _evaluador_de(p_token); pct numeric;
begin
  if not exists (select 1 from asignaciones where proyecto_id = p_proyecto and evaluador_id = v) then
    raise exception 'proyecto_no_asignado' using errcode = '42501';
  end if;
  pct := _calcular_porcentaje(p_respuestas);
  insert into evaluaciones (proyecto_id, evaluador_id, respuestas, porcentaje, destacar)
  values (p_proyecto, v, p_respuestas, pct, coalesce(p_destacar, false))
  on conflict (proyecto_id, evaluador_id) do update
    set respuestas = excluded.respuestas, porcentaje = excluded.porcentaje,
        destacar = excluded.destacar, actualizada = now();
  return pct;
end $$;

create or replace function salir(p_token uuid)
returns void language sql security definer set search_path = public as $$
  delete from sesiones where token = p_token;
$$;

-- Ayuda para el comité: crear o cambiar el PIN de un evaluador
create or replace function fijar_pin(p_nombre text, p_pin text)
returns void
language plpgsql security definer set search_path = public, extensions as $$
begin
  if auth.role() <> 'authenticated' then raise exception 'solo_comite' using errcode = '42501'; end if;
  insert into evaluadores (nombre, pin_hash) values (p_nombre, crypt(p_pin, gen_salt('bf')))
  on conflict (nombre) do update set pin_hash = excluded.pin_hash, activo = true;
end $$;

-- Permisos de ejecución
revoke all on function _evaluador_de(uuid), _calcular_porcentaje(jsonb) from public, anon, authenticated;
grant execute on function listar_evaluadores(), ingresar(int, text), mi_recorrido(uuid),
  enviar_evaluacion(uuid, int, jsonb, boolean), salir(uuid) to anon, authenticated;
revoke all on function fijar_pin(text, text) from public, anon;
grant execute on function fijar_pin(text, text) to authenticated;

-- ── Resultados (solo comité) ───────────────────────────────────
drop view if exists resultados;
create view resultados with (security_invoker = true) as
select p.id as proyecto_id, p.mesa, p.titulo, a.nombre as asignatura, p.categoria, p.zona_id,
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

-- ── Permisos explícitos (el proyecto NO expone tablas automáticamente) ──
grant usage on schema public to anon, authenticated;
grant select on zonas, asignaturas, proyectos, rubrica to anon;
grant all on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;
revoke all on resultados from anon;
