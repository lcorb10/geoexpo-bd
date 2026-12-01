-- ═══════════════════════════════════════════════════════════════
-- Migración 004 · NRC y foto del grupo
-- 1) NRC que dicta cada profesor y NRC de cada proyecto: la asignación
--    nunca da a un profesor un proyecto de un NRC suyo.
-- 2) Foto opcional del grupo, guardada en Supabase Storage (bucket «proyectos»).
--    Lectura pública; solo el comité sube, cambia o borra.
-- Cómo usarlo: SQL Editor → New query → pegar → Run. Se puede volver a correr.
-- ═══════════════════════════════════════════════════════════════

alter table evaluadores add column if not exists nrcs text[] not null default '{}';
alter table proyectos   add column if not exists nrc text;
alter table proyectos   add column if not exists imagen_url text;
create index if not exists proyectos_nrc_idx on proyectos (nrc);

-- Bucket público para las fotos (máx. 3 MB; la app ya las reduce antes de subir)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('proyectos', 'proyectos', true, 3145728, array['image/webp','image/jpeg','image/png'])
on conflict (id) do update set public = true, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "fotos lectura publica" on storage.objects;
drop policy if exists "fotos comite sube" on storage.objects;
drop policy if exists "fotos comite cambia" on storage.objects;
drop policy if exists "fotos comite borra" on storage.objects;
create policy "fotos lectura publica" on storage.objects for select using (bucket_id = 'proyectos');
create policy "fotos comite sube"     on storage.objects for insert to authenticated with check (bucket_id = 'proyectos' and public.es_comite());
create policy "fotos comite cambia"   on storage.objects for update to authenticated using (bucket_id = 'proyectos' and public.es_comite());
create policy "fotos comite borra"    on storage.objects for delete to authenticated using (bucket_id = 'proyectos' and public.es_comite());

-- El recorrido del evaluador ahora incluye la foto y el NRC
drop function if exists mi_recorrido(uuid);
create function mi_recorrido(p_token uuid)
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
   order by coalesce(z.orden, 999), p.mesa;
end $$;
grant execute on function mi_recorrido(uuid) to anon, authenticated;
