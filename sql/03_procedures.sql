-- ═══════════════════════════════════════════════════════════════════════════
-- GeoExpo BD · 03 · Procedimientos almacenados
-- Operaciones de varios pasos que deben quedar completas o no quedar: cada una
-- termina con COMMIT y, si algo falla en el camino, la transacción se revierte
-- entera (ROLLBACK implícito al propagar el error). La API los invoca con CALL
-- fuera de una transacción abierta, para que el COMMIT del procedimiento aplique.
-- ═══════════════════════════════════════════════════════════════════════════

-- 1) guardar_reparto: reemplaza el reparto de evaluadores en un solo paso.
--    Borra las asignaciones que todavía no tienen evaluación y crea las nuevas.
--    Antes se hacía con muchas llamadas desde el navegador y un fallo a mitad dejaba
--    el reparto incompleto. Cada fila nueva pasa por el trigger de validación
--    (cupo, no evaluar a sus estudiantes…): si una falla, no se guarda ninguna.
--    p_pares: [{"proyecto_id": 1, "evaluador_id": 3}, …]
create or replace procedure guardar_reparto(
  p_pares       jsonb,
  p_usuario     text,
  inout p_borradas   int default null,
  inout p_insertadas int default null)
language plpgsql as $$
begin
  if jsonb_typeof(p_pares) is distinct from 'array' then
    raise exception 'reparto_invalido: se esperaba una lista de parejas' using errcode = '22023';
  end if;

  begin
    perform fijar_usuario(p_usuario);

    delete from asignaciones a
     where not exists (select 1 from evaluaciones e
                        where e.proyecto_id = a.proyecto_id and e.evaluador_id = a.evaluador_id);
    get diagnostics p_borradas = row_count;

    insert into asignaciones (proyecto_id, evaluador_id, origen)
    select distinct (x->>'proyecto_id')::int, (x->>'evaluador_id')::int, 'reparto'
      from jsonb_array_elements(p_pares) x
    on conflict (proyecto_id, evaluador_id) do nothing;
    get diagnostics p_insertadas = row_count;
  exception when others then
    -- Se deshace todo lo de este bloque (borrado incluido) y se informa el motivo
    raise exception 'reparto_rechazado: %', sqlerrm using errcode = sqlstate;
  end;

  commit;
end $$;

-- 2) finalizar_resultados: calcula y guarda los ganadores con la regla acordada:
--    los 3 mejores promedios de toda la feria entre los proyectos elegibles
--    (con el mínimo de evaluaciones de la rúbrica y de asignatura evaluable).
--    Empate: más «destacar», luego más evaluaciones, luego la mesa menor.
--    Reemplaza los ganadores anteriores; los reconocimientos que el comité marcó a mano se conservan.
create or replace procedure finalizar_resultados(
  p_usuario        text,
  inout p_ganadores int default null)
language plpgsql as $$
begin
  begin
    perform fijar_usuario(p_usuario);

    delete from premios where resultado = 'Ganador';

    insert into premios (proyecto_id, resultado, puesto, origen)
    select r.proyecto_id, 'Ganador', r.puesto, 'automatico'
      from ranking_general r
     where r.puesto <= 3
    on conflict (proyecto_id) do update
      set resultado = 'Ganador', puesto = excluded.puesto, origen = 'automatico', elegido = now();
    get diagnostics p_ganadores = row_count;

    if p_ganadores = 0 then
      raise exception 'sin_elegibles: ningún proyecto tiene las evaluaciones mínimas' using errcode = 'P0001';
    end if;
  exception when others then
    raise exception 'resultados_no_finalizados: %', sqlerrm using errcode = sqlstate;
  end;

  commit;
end $$;

-- 3) guardar_proyecto: crea (p_id nulo) o actualiza un proyecto junto con sus integrantes y profesores.
--    Son tres tablas: si falla cualquiera (mesa repetida, profesor que no existe…), no se guarda nada.
--    Solo cambia los campos presentes en p_datos, así sirve para crear, reemplazar y editar parcialmente.
--    p_datos: {"mesa": 12, "titulo": "…", "integrantes": ["Ana", "Luis"], "profesores": [3, 7], …}
create or replace procedure guardar_proyecto(
  p_datos   jsonb,
  p_usuario text,
  inout p_id int default null)
language plpgsql as $$
declare d jsonb := p_datos;
begin
  begin
    perform fijar_usuario(p_usuario);

    if p_id is null then
      insert into proyectos (mesa, titulo, institucion, asignatura_id, nrc, zona_id, area, modalidad, categoria,
                             estado, publicado, video_url, requisitos, imagen_ruta)
      values ((d->>'mesa')::int, d->>'titulo', d->>'institucion', (d->>'asignatura_id')::int, nullif(d->>'nrc', ''),
              nullif(d->>'zona_id', ''), nullif(d->>'area', ''), nullif(d->>'modalidad', ''), nullif(d->>'categoria', ''),
              coalesce(d->>'estado', 'confirmado'), coalesce((d->>'publicado')::boolean, true),
              nullif(d->>'video_url', ''), nullif(d->>'requisitos', ''), nullif(d->>'imagen_ruta', ''))
      returning id into p_id;
    else
      update proyectos set
        mesa          = case when d ? 'mesa'          then (d->>'mesa')::int           else mesa end,
        titulo        = case when d ? 'titulo'        then d->>'titulo'                else titulo end,
        institucion   = case when d ? 'institucion'   then d->>'institucion'           else institucion end,
        asignatura_id = case when d ? 'asignatura_id' then (d->>'asignatura_id')::int  else asignatura_id end,
        nrc           = case when d ? 'nrc'           then nullif(d->>'nrc', '')       else nrc end,
        zona_id       = case when d ? 'zona_id'       then nullif(d->>'zona_id', '')   else zona_id end,
        area          = case when d ? 'area'          then nullif(d->>'area', '')      else area end,
        modalidad     = case when d ? 'modalidad'     then nullif(d->>'modalidad', '') else modalidad end,
        categoria     = case when d ? 'categoria'     then nullif(d->>'categoria', '') else categoria end,
        estado        = case when d ? 'estado'        then d->>'estado'                else estado end,
        publicado     = case when d ? 'publicado'     then (d->>'publicado')::boolean  else publicado end,
        video_url     = case when d ? 'video_url'     then nullif(d->>'video_url', '') else video_url end,
        requisitos    = case when d ? 'requisitos'    then nullif(d->>'requisitos', '') else requisitos end,
        imagen_ruta   = case when d ? 'imagen_ruta'   then nullif(d->>'imagen_ruta', '') else imagen_ruta end
      where id = p_id;
      if not found then raise exception 'proyecto_no_existe' using errcode = 'P0002'; end if;
    end if;

    if d ? 'integrantes' then
      delete from integrantes where proyecto_id = p_id;
      insert into integrantes (proyecto_id, nombre, orden)
      select p_id, trim(x.nombre), min(x.n)
        from jsonb_array_elements_text(coalesce(d->'integrantes', '[]')) with ordinality as x(nombre, n)
       where trim(x.nombre) <> ''
       group by trim(x.nombre);
    end if;

    if d ? 'profesores' then
      delete from proyecto_profesores where proyecto_id = p_id;
      insert into proyecto_profesores (proyecto_id, evaluador_id)
      select distinct p_id, x::int from jsonb_array_elements_text(coalesce(d->'profesores', '[]')) x;
    end if;
  exception when others then
    raise exception 'proyecto_no_guardado: %', sqlerrm using errcode = sqlstate;
  end;

  commit;
end $$;

-- 4) guardar_rubrica: reemplaza criterios y niveles de la rúbrica vigente.
--    Actualiza por código (C1, C2…); un criterio que ya tiene notas no se puede quitar
--    (la llave foránea de notas lo impide y se revierte todo el cambio).
--    p_config: {"minimo_evaluaciones": 2, "criterios": [{"id": "C1", "nombre": "…", "peso": 1, "niveles": ["…" ×5]}]}
create or replace procedure guardar_rubrica(p_config jsonb, p_usuario text)
language plpgsql as $$
declare c jsonb; v_orden int := 0; v_id int;
begin
  begin
    perform fijar_usuario(p_usuario);
    update rubrica set minimo_evaluaciones = coalesce((p_config->>'minimo_evaluaciones')::int, minimo_evaluaciones),
                       editada = now()
     where id = 1;

    delete from criterios
     where codigo not in (select x->>'id' from jsonb_array_elements(p_config->'criterios') x);

    for c in select * from jsonb_array_elements(p_config->'criterios') loop
      v_orden := v_orden + 1;
      if jsonb_array_length(coalesce(c->'niveles', '[]')) <> 5 then
        raise exception 'criterio %: debe tener 5 niveles', c->>'id' using errcode = '22023';
      end if;
      insert into criterios (codigo, nombre, orden, peso)
      values (c->>'id', c->>'nombre', v_orden, coalesce((c->>'peso')::numeric, 1))
      on conflict (codigo) do update set nombre = excluded.nombre, orden = excluded.orden, peso = excluded.peso
      returning id into v_id;

      insert into niveles (criterio_id, nota, descriptor)
      select v_id, n::smallint, d from jsonb_array_elements_text(c->'niveles') with ordinality as x(d, n)
      on conflict (criterio_id, nota) do update set descriptor = excluded.descriptor;
    end loop;
  exception when others then
    raise exception 'rubrica_no_guardada: %', sqlerrm using errcode = sqlstate;
  end;

  commit;
end $$;
