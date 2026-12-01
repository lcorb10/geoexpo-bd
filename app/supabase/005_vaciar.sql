-- ═══════════════════════════════════════════════════════════════
-- 005 · Dejar la base en blanco (solo el cascarón)
-- Borra TODOS los datos de la feria: evaluaciones, asignaciones, sesiones,
-- bloqueos de PIN, evaluadores, proyectos y zonas. Los contadores de id
-- vuelven a empezar en 1.
-- Se conservan: la lista blanca del comité (comite), la rúbrica, la lista
-- cerrada de asignaturas (el panel no tiene cómo crearlas) y toda la
-- estructura (tablas, funciones, políticas).
--
-- ⚠️ NO SE PUEDE DESHACER. Producción y las vistas previas de Vercel usan la
--    misma base: esto la deja vacía para todos.
-- Cómo usarlo: Supabase → SQL Editor → New query → pegar → Run.
--
-- Fotos: Supabase no permite borrarlas con SQL. Vacía el bucket a mano en
-- Storage → «proyectos» → seleccionar todo → Delete.
-- ═══════════════════════════════════════════════════════════════

truncate table evaluaciones, asignaciones, sesiones, intentos_pin, evaluadores, proyectos, zonas
  restart identity;
