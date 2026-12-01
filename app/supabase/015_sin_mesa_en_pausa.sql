-- ═══════════════════════════════════════════════════════════════
-- Migración 015 · Un proyecto sin mesa no se evalúa
-- Mesa ≥ 1000 = «por ubicar» (o «no vino»). Su asignación se conserva, pero queda en pausa:
--   · mi_recorrido no lo muestra al evaluador, salvo que ese evaluador YA lo haya calificado (lo sigue viendo y corrigiendo);
--   · enviar_evaluacion NO se bloquea por la mesa: si el evaluador ya calificó al grupo (también sin señal, guardado en
--     el celular), su respuesta llega igual. Una evaluación nueva no se puede empezar porque el proyecto no sale en el recorrido.
-- Cuando el comité le pone mesa, vuelve a aparecer con los mismos evaluadores.
-- (Versión 2: si ya corrió la primera, vuelva a correr esta; reemplaza las dos funciones.)
-- Cómo usarlo: SQL Editor → New query → pegar → Run. Se puede volver a correr.
-- ═══════════════════════════════════════════════════════════════

create or replace function mi_recorrido(p_token uuid)
returns table (proyecto_id int, mesa int, titulo text, integrantes text, asignatura text, nrc text, imagen_url text,
               zona_id text, zona text, zona_orden int, area text, modalidad char(1), categoria text,
               mi_porcentaje numeric, mis_respuestas jsonb, mi_destacar boolean, recibidas bigint)
language plpgsql security definer set search_path = public as $$
declare v int := _evaluador_de(p_token);
begin
  return query
  select p.id, p.mesa, p.titulo, p.integrantes, a.nombre, p.nrc, p.imagen_url, z.id, z.nombre, coalesce(z.orden, 999),
         p.area, p.modalidad, p.categoria, ev.porcentaje, ev.respuestas, ev.destacar,
         (select count(*) from evaluaciones x where x.proyecto_id = p.id)
    from asignaciones s
    join proyectos p on p.id = s.proyecto_id
    left join asignaturas a on a.id = p.asignatura_id
    left join zonas z on z.id = p.zona_id
    left join evaluaciones ev on ev.proyecto_id = p.id and ev.evaluador_id = v
   where s.evaluador_id = v
     and (p.mesa < 1000 or ev.proyecto_id is not null)
   order by coalesce(z.orden, 999), p.mesa;
end $$;
grant execute on function mi_recorrido(uuid) to anon, authenticated;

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
grant execute on function enviar_evaluacion(uuid, int, jsonb, boolean) to anon, authenticated;
