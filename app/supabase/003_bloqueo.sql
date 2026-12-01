-- ═══════════════════════════════════════════════════════════════
-- Migración 003 · Bloqueo por intentos fallidos de PIN
-- 5 PIN incorrectos seguidos → ese evaluador queda bloqueado 10 minutos.
-- Con PIN de 4 dígitos, adivinar uno así tomaría semanas.
-- Cómo usarlo: SQL Editor → New query → pegar → Run. Se puede volver a correr.
-- ═══════════════════════════════════════════════════════════════

create table if not exists intentos_pin (
  evaluador_id    int primary key references evaluadores(id) on delete cascade,
  fallos          int not null default 0,
  bloqueado_hasta timestamptz
);
alter table intentos_pin enable row level security;
drop policy if exists "comite todo" on intentos_pin;
create policy "comite todo" on intentos_pin for all to authenticated using (es_comite()) with check (es_comite());
grant select, insert, update, delete on intentos_pin to authenticated;

create or replace function ingresar(p_evaluador int, p_pin text)
returns uuid
language plpgsql security definer set search_path = public, extensions as $$
declare v_token uuid; v_hasta timestamptz;
begin
  select bloqueado_hasta into v_hasta from intentos_pin where evaluador_id = p_evaluador;
  if v_hasta is not null and v_hasta > now() then
    raise exception 'bloqueado:%', ceil(extract(epoch from v_hasta - now()) / 60)::int using errcode = 'P0001';
  end if;

  if exists (select 1 from evaluadores
             where id = p_evaluador and activo and pin_hash = crypt(p_pin, pin_hash)) then
    delete from intentos_pin where evaluador_id = p_evaluador;
    delete from sesiones where expira < now();
    insert into sesiones (evaluador_id) values (p_evaluador) returning token into v_token;
    return v_token;
  end if;

  if exists (select 1 from evaluadores where id = p_evaluador) then
    insert into intentos_pin (evaluador_id, fallos) values (p_evaluador, 1)
    on conflict (evaluador_id) do update
      set fallos = case when intentos_pin.bloqueado_hasta is not null and intentos_pin.bloqueado_hasta <= now() then 1 else intentos_pin.fallos + 1 end,
          bloqueado_hasta = case when (case when intentos_pin.bloqueado_hasta is not null and intentos_pin.bloqueado_hasta <= now() then 1 else intentos_pin.fallos + 1 end) >= 5
                                 then now() + interval '10 minutes' else null end;
  end if;
  perform pg_sleep(0.8);
  return null;
end $$;

grant execute on function ingresar(int, text) to anon, authenticated;

-- El comité puede desbloquear a alguien al instante (también lo hace «Nuevo PIN»)
create or replace function fijar_pin(p_nombre text, p_pin text)
returns void
language plpgsql security definer set search_path = public, extensions as $$
declare v_id int;
begin
  if not es_comite() then raise exception 'solo_comite' using errcode = '42501'; end if;
  if p_pin !~ '^[0-9]{4,6}$' then raise exception 'pin_invalido' using errcode = '22023'; end if;
  insert into evaluadores (nombre, pin_hash) values (trim(p_nombre), crypt(p_pin, gen_salt('bf')))
  on conflict (nombre) do update set pin_hash = excluded.pin_hash, activo = true
  returning id into v_id;
  delete from sesiones where evaluador_id = v_id;
  delete from intentos_pin where evaluador_id = v_id;
end $$;
