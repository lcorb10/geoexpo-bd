-- ═══════════════════════════════════════════════════════════════════════════
-- GeoExpo BD · 02 · Funciones
-- Lógica que la API llama en una sola consulta. Las funciones del jurado validan
-- el token de sesión dentro de la base: la API solo lo pasa.
-- Quien hace cada cambio queda en la variable de sesión «app.usuario», que lee el
-- trigger de auditoría (05_triggers.sql).
-- ═══════════════════════════════════════════════════════════════════════════

-- Usuario que se registra en la auditoría dentro de la transacción actual
create or replace function fijar_usuario(p_usuario text)
returns void language sql as $$
  select set_config('app.usuario', coalesce(nullif(p_usuario, ''), 'sistema'), true);
$$;

-- Porcentaje 0–100 de una evaluación: promedio ponderado por criterio de (nota − 1) ÷ 4.
-- Nota 1 = 0 %, 3 = 50 %, 5 = 100 %. Lo usa el trigger que mantiene evaluaciones.porcentaje.
create or replace function calcular_porcentaje(p_evaluacion bigint)
returns numeric
language sql stable as $$
  select coalesce(round(sum(c.peso * (n.nota - 1) / 4.0) / nullif(sum(c.peso), 0) * 100, 2), 0)
    from notas n
    join criterios c on c.id = n.criterio_id
   where n.evaluacion_id = p_evaluacion;
$$;

-- Las notas de una evaluación en el formato que usan las apps: {"C1": 4, "C2": 5, …}
create or replace function notas_json(p_evaluacion bigint)
returns jsonb
language sql stable as $$
  select coalesce(jsonb_object_agg(c.codigo, n.nota), '{}'::jsonb)
    from notas n join criterios c on c.id = n.criterio_id
   where n.evaluacion_id = p_evaluacion;
$$;

-- La rúbrica vigente en un solo documento (criterios con sus 5 niveles), como la pide la app del jurado
create or replace function rubrica_json()
returns jsonb
language sql stable as $$
  select jsonb_build_object(
           'formato', 'escala',
           'minimo_evaluaciones', r.minimo_evaluaciones,
           'criterios', coalesce((
             select jsonb_agg(jsonb_build_object(
                      'id', c.codigo, 'nombre', c.nombre, 'peso', c.peso,
                      'niveles', (select jsonb_agg(n.descriptor order by n.nota) from niveles n where n.criterio_id = c.id))
                    order by c.orden, c.id)
               from criterios c where c.rubrica_id = r.id), '[]'::jsonb))
    from rubrica r where r.id = 1;
$$;

-- ¿El proyecto es de un estudiante de este evaluador? Regla «nadie evalúa a sus propios estudiantes»:
--   1) el evaluador figura como profesor del proyecto, o
--   2) dicta el NRC del proyecto, o
--   3) si el proyecto no trae ni profesores ni NRC, dicta la misma asignatura.
create or replace function es_propio(p_proyecto int, p_evaluador int)
returns boolean
language sql stable as $$
  select exists (select 1 from proyecto_profesores pp
                  where pp.proyecto_id = p_proyecto and pp.evaluador_id = p_evaluador)
      or exists (select 1 from proyectos p join cursos c on c.nrc = p.nrc
                  where p.id = p_proyecto and c.evaluador_id = p_evaluador)
      or exists (select 1 from proyectos p join evaluador_asignaturas ea on ea.asignatura_id = p.asignatura_id
                  where p.id = p_proyecto and ea.evaluador_id = p_evaluador and p.nrc is null
                    and not exists (select 1 from proyecto_profesores pp where pp.proyecto_id = p.id));
$$;

-- ── Jurado: ingreso con PIN y sesiones ─────────────────────────────────────

-- Nombres para la pantalla de ingreso (sin PIN)
create or replace function listar_evaluadores()
returns table (id int, nombre text)
language sql stable as $$
  select e.id, e.nombre from evaluadores e where e.activo and e.pin_hash is not null order by e.nombre;
$$;

-- Nombre + PIN → token de sesión. PIN incorrecto → null. 5 fallos seguidos → bloqueado 10 minutos.
create or replace function ingresar(p_evaluador int, p_pin text)
returns uuid
language plpgsql as $$
declare v_token uuid; v_hasta timestamptz;
begin
  select bloqueado_hasta into v_hasta from intentos_pin where evaluador_id = p_evaluador;
  if v_hasta is not null and v_hasta > now() then
    raise exception 'bloqueado:%', ceil(extract(epoch from v_hasta - now()) / 60)::int using errcode = 'P0001';
  end if;

  if exists (select 1 from evaluadores
              where id = p_evaluador and activo and pin_hash is not null and pin_hash = crypt(p_pin, pin_hash)) then
    delete from intentos_pin where evaluador_id = p_evaluador;
    delete from sesiones where expira < now();
    insert into sesiones (evaluador_id) values (p_evaluador) returning token into v_token;
    return v_token;
  end if;

  if exists (select 1 from evaluadores where id = p_evaluador) then
    insert into intentos_pin (evaluador_id, fallos) values (p_evaluador, 1)
    on conflict (evaluador_id) do update
      set fallos = case when intentos_pin.bloqueado_hasta <= now() then 1 else intentos_pin.fallos + 1 end,
          bloqueado_hasta = case when (case when intentos_pin.bloqueado_hasta <= now() then 1 else intentos_pin.fallos + 1 end) >= 5
                                 then now() + interval '10 minutes' end;
  end if;
  perform pg_sleep(0.5);   -- frena a quien intente adivinar el PIN
  return null;
end $$;

-- Valida el token y devuelve el evaluador (error si la sesión no sirve)
create or replace function evaluador_de(p_token uuid)
returns int
language plpgsql stable as $$
declare v int;
begin
  select s.evaluador_id into v
    from sesiones s join evaluadores e on e.id = s.evaluador_id
   where s.token = p_token and s.expira > now() and e.activo;
  if v is null then raise exception 'sesion_invalida' using errcode = '28000'; end if;
  return v;
end $$;

create or replace function salir(p_token uuid)
returns void language sql as $$
  delete from sesiones where token = p_token;
$$;

-- Crear o cambiar el PIN (4 a 6 dígitos). El trigger de evaluadores cierra sus sesiones y lo desbloquea.
create or replace function fijar_pin(p_evaluador int, p_pin text)
returns void
language plpgsql as $$
begin
  if p_pin !~ '^[0-9]{4,6}$' then raise exception 'pin_invalido' using errcode = '22023'; end if;
  update evaluadores set pin_hash = crypt(p_pin, gen_salt('bf')), activo = true where id = p_evaluador;
  if not found then raise exception 'evaluador_no_existe' using errcode = 'P0002'; end if;
end $$;

-- Recorrido del evaluador: sus proyectos con su nota y cuántas evaluaciones lleva cada uno.
-- Un proyecto sin mesa (≥ 1000) queda en pausa: no sale, salvo que este evaluador ya lo haya calificado.
create or replace function mi_recorrido(p_token uuid)
returns table (proyecto_id int, mesa int, titulo text, integrantes text, asignatura text, nrc text, imagen_ruta text,
               zona_id text, zona text, zona_orden int, area text, modalidad char(1), categoria text,
               mi_porcentaje numeric, mis_respuestas jsonb, mi_destacar boolean, recibidas bigint)
language plpgsql stable as $$
declare v int := evaluador_de(p_token);
begin
  return query
  select p.id, p.mesa, p.titulo,
         (select string_agg(i.nombre, ', ' order by i.orden, i.id) from integrantes i where i.proyecto_id = p.id),
         a.nombre, p.nrc::text, p.imagen_ruta, z.id::text, z.nombre, coalesce(z.orden, 999),
         p.area, p.modalidad, p.categoria,
         ev.porcentaje, case when ev.id is null then null else notas_json(ev.id) end, ev.destacar,
         (select count(*) from evaluaciones x where x.proyecto_id = p.id)
    from asignaciones s
    join proyectos p on p.id = s.proyecto_id
    left join asignaturas a on a.id = p.asignatura_id
    left join zonas z on z.id = p.zona_id
    left join evaluaciones ev on ev.proyecto_id = p.id and ev.evaluador_id = v
   where s.evaluador_id = v
     and (p.mesa < 1000 or ev.id is not null)
   order by coalesce(z.orden, 999), p.mesa;
end $$;

-- Enviar o corregir una evaluación: valida sesión, asignación y que estén todas las notas 1–5.
-- Guarda las notas por criterio; el porcentaje lo calcula el trigger de notas. Devuelve el porcentaje.
create or replace function enviar_evaluacion(p_token uuid, p_proyecto int, p_notas jsonb, p_destacar boolean default false)
returns numeric
language plpgsql as $$
declare v int := evaluador_de(p_token); v_ev bigint; crit record; v_nota text;
begin
  if not exists (select 1 from asignaciones where proyecto_id = p_proyecto and evaluador_id = v) then
    raise exception 'proyecto_no_asignado' using errcode = '42501';
  end if;
  for crit in select id, codigo from criterios order by orden loop
    v_nota := p_notas->>crit.codigo;
    if v_nota is null or v_nota !~ '^[1-5]$' then
      raise exception 'nota_invalida:%', crit.codigo using errcode = '22023';
    end if;
  end loop;

  perform fijar_usuario('jurado:' || (select nombre from evaluadores where id = v));
  insert into evaluaciones (proyecto_id, evaluador_id, destacar)
  values (p_proyecto, v, coalesce(p_destacar, false))
  on conflict (proyecto_id, evaluador_id) do update set destacar = excluded.destacar
  returning id into v_ev;

  insert into notas (evaluacion_id, criterio_id, nota)
  select v_ev, c.id, (p_notas->>c.codigo)::smallint from criterios c
  on conflict (evaluacion_id, criterio_id) do update set nota = excluded.nota;

  return (select porcentaje from evaluaciones where id = v_ev);
end $$;

-- ── Comité ─────────────────────────────────────────────────────────────────

-- Correo + contraseña → datos del usuario (sin filas si no coinciden). La API emite el JWT.
create or replace function login_comite(p_email text, p_clave text)
returns table (id int, nombre text, email text)
language plpgsql as $$
begin
  return query
  update usuarios_comite u set ultimo_ingreso = now()
   where u.email = lower(trim(p_email)) and u.activo and u.clave_hash = crypt(p_clave, u.clave_hash)
  returning u.id, u.nombre, u.email;
  if not found then perform pg_sleep(0.5); end if;
end $$;
