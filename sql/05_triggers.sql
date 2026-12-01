-- ═══════════════════════════════════════════════════════════════════════════
-- GeoExpo BD · 05 · Triggers
-- ═══════════════════════════════════════════════════════════════════════════

-- 1) AUDITORÍA · proyectos, evaluaciones, premios y usuarios del comité
--    Guarda en «auditoria» la fila antes y después de cada cambio, con el usuario
--    que la API puso en app.usuario. Así se puede responder «¿quién cambió esta nota?».
--    Un UPDATE que solo toca la fecha de modificación no se registra.
create or replace function trg_auditoria()
returns trigger
language plpgsql as $$
declare v_antes jsonb; v_despues jsonb; v_llave text;
begin
  if tg_op <> 'INSERT' then v_antes := to_jsonb(old) - 'pin_hash' - 'clave_hash'; end if;
  if tg_op <> 'DELETE' then v_despues := to_jsonb(new) - 'pin_hash' - 'clave_hash'; end if;
  if tg_op = 'UPDATE'
     and (v_antes - 'actualizado' - 'actualizada' - 'ultimo_ingreso') = (v_despues - 'actualizado' - 'actualizada' - 'ultimo_ingreso') then
    return null;
  end if;
  v_llave := coalesce(v_despues, v_antes) ->> case tg_table_name when 'premios' then 'proyecto_id' else 'id' end;
  insert into auditoria (tabla, operacion, registro, antes, despues, usuario)
  values (tg_table_name, tg_op, v_llave, v_antes, v_despues,
          coalesce(nullif(current_setting('app.usuario', true), ''), current_user));
  return null;
end $$;

create trigger auditar_proyectos       after insert or update or delete on proyectos       for each row execute function trg_auditoria();
create trigger auditar_evaluaciones    after insert or update or delete on evaluaciones    for each row execute function trg_auditoria();
create trigger auditar_premios         after insert or update or delete on premios         for each row execute function trg_auditoria();
create trigger auditar_usuarios_comite after insert or update or delete on usuarios_comite for each row execute function trg_auditoria();

-- 2) VALIDACIÓN · asignaciones
--    Reglas del reparto que antes solo cumplía el JavaScript del navegador. Ahora ninguna
--    asignación las puede saltar, venga del reparto automático, del ajuste a mano o de la API:
--      · los invitados (asignatura no evaluable) y los proyectos «no confirmado» no reciben evaluador;
--      · un proyecto sin mesa (≥ 1000) no se asigna;
--      · el evaluador debe estar activo y no puede pasar de su cupo;
--      · nadie evalúa a sus propios estudiantes (función es_propio).
create or replace function trg_validar_asignacion()
returns trigger
language plpgsql as $$
declare p record; e record; v_carga int;
begin
  select pr.mesa, pr.estado, coalesce(a.evaluable, true) as evaluable
    into p from proyectos pr left join asignaturas a on a.id = pr.asignatura_id
   where pr.id = new.proyecto_id;
  select activo, cupo, nombre into e from evaluadores where id = new.evaluador_id;

  if not p.evaluable then
    raise exception 'asignacion_invalida: el proyecto % es de un invitado y no se evalúa', new.proyecto_id using errcode = '23514';
  end if;
  if p.estado = 'no confirmado' then
    raise exception 'asignacion_invalida: el proyecto % no está confirmado', new.proyecto_id using errcode = '23514';
  end if;
  if p.mesa >= 1000 then
    raise exception 'asignacion_invalida: el proyecto % no tiene mesa', new.proyecto_id using errcode = '23514';
  end if;
  if not e.activo then
    raise exception 'asignacion_invalida: % está inactivo', e.nombre using errcode = '23514';
  end if;
  if es_propio(new.proyecto_id, new.evaluador_id) then
    raise exception 'asignacion_invalida: % no puede evaluar a sus propios estudiantes (proyecto %)', e.nombre, new.proyecto_id
      using errcode = '23514';
  end if;
  if e.cupo is not null then
    select count(*) into v_carga from asignaciones
     where evaluador_id = new.evaluador_id and proyecto_id <> new.proyecto_id;
    if v_carga >= e.cupo then
      raise exception 'asignacion_invalida: % ya llegó a su cupo de %', e.nombre, e.cupo using errcode = '23514';
    end if;
  end if;
  return new;
end $$;

create trigger validar_asignacion before insert or update on asignaciones
  for each row execute function trg_validar_asignacion();

-- 3) ACTUALIZACIÓN AUTOMÁTICA · porcentaje de la evaluación
--    Cuando se guardan, cambian o borran notas, recalcula el porcentaje de las evaluaciones
--    afectadas. Es por sentencia (no por fila) y usa tablas de transición: enviar 4 notas
--    hace un solo recálculo por evaluación.
create or replace function trg_recalcular_porcentaje()
returns trigger
language plpgsql as $$
begin
  if tg_op = 'DELETE' then
    update evaluaciones e set porcentaje = calcular_porcentaje(e.id)
     where e.id in (select distinct evaluacion_id from viejas);
  else
    update evaluaciones e set porcentaje = calcular_porcentaje(e.id)
     where e.id in (select distinct evaluacion_id from nuevas);
  end if;
  return null;
end $$;

create trigger recalcular_tras_insertar after insert on notas
  referencing new table as nuevas for each statement execute function trg_recalcular_porcentaje();
create trigger recalcular_tras_cambiar after update on notas
  referencing new table as nuevas for each statement execute function trg_recalcular_porcentaje();
create trigger recalcular_tras_borrar after delete on notas
  referencing old table as viejas for each statement execute function trg_recalcular_porcentaje();

-- 4) ACTUALIZACIÓN AUTOMÁTICA · fechas de modificación
create or replace function trg_marcar_actualizado()
returns trigger
language plpgsql as $$
begin
  if tg_table_name = 'evaluaciones' then new.actualizada := now(); else new.actualizado := now(); end if;
  return new;
end $$;

create trigger marcar_proyecto     before update on proyectos     for each row execute function trg_marcar_actualizado();
create trigger marcar_evaluacion   before update on evaluaciones  for each row execute function trg_marcar_actualizado();
create trigger marcar_puesto_mapa  before update on puestos_mapa  for each row execute function trg_marcar_actualizado();

-- 5) CONSISTENCIA · asignatura del proyecto según su NRC
--    Si el proyecto trae NRC, su asignatura es la del curso. Evita guardar un NRC de Física
--    Eléctrica en un proyecto marcado como Mecánica (dependencia que no cabe en un CHECK).
create or replace function trg_asignatura_por_nrc()
returns trigger
language plpgsql as $$
begin
  if new.nrc is not null then
    select asignatura_id into new.asignatura_id from cursos where nrc = new.nrc;
  end if;
  return new;
end $$;

create trigger asignatura_por_nrc before insert or update of nrc, asignatura_id on proyectos
  for each row execute function trg_asignatura_por_nrc();

-- 6) SEGURIDAD · al cambiar el PIN o desactivar a un evaluador se cierran sus sesiones abiertas
--    y se borra su bloqueo por intentos fallidos.
create or replace function trg_cerrar_sesiones()
returns trigger
language plpgsql as $$
begin
  delete from sesiones where evaluador_id = new.id;
  delete from intentos_pin where evaluador_id = new.id;
  return null;
end $$;

create trigger cerrar_sesiones after update of pin_hash, activo on evaluadores
  for each row when (old.pin_hash is distinct from new.pin_hash or (old.activo and not new.activo))
  execute function trg_cerrar_sesiones();
