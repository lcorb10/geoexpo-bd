-- ═══════════════════════════════════════════════════════════════════════════
-- Consultas útiles para la demo. Se pegan en Adminer (http://localhost:8081 → Comando SQL),
-- en el editor SQL de DBeaver o en psql (docker compose exec db psql -U geoexpo -d geoexpo).
-- PostgreSQL no tiene SHOW TABLES (eso es de MySQL): aquí están sus equivalentes.
-- ═══════════════════════════════════════════════════════════════════════════

-- ── Ver qué hay en la base ─────────────────────────────────────────────────
-- Equivalente a SHOW TABLES   (en psql: \dt)
select table_name from information_schema.tables
 where table_schema = 'public' and table_type = 'BASE TABLE' order by 1;

-- Equivalente a DESCRIBE proyectos   (en psql: \d proyectos)
select column_name, data_type, is_nullable, column_default
  from information_schema.columns where table_name = 'proyectos' order by ordinal_position;

-- Vistas   (en psql: \dv)
select table_name as vista from information_schema.views where table_schema = 'public' order by 1;

-- Funciones y procedimientos propios (sin los de la extensión pgcrypto)   (en psql: \df)
select p.proname as nombre, case p.prokind when 'p' then 'procedimiento' else 'función' end as tipo,
       pg_get_function_identity_arguments(p.oid) as argumentos
  from pg_proc p
 where p.pronamespace = 'public'::regnamespace
   and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e')
   and p.prorettype <> 'trigger'::regtype
 order by tipo, nombre;

-- Triggers: en qué tabla, cuándo y qué función ejecutan
select event_object_table as tabla, trigger_name as trigger, action_timing as cuando,
       string_agg(event_manipulation, ', ') as eventos
  from information_schema.triggers where trigger_schema = 'public'
 group by 1, 2, 3 order by 1, 2;

-- Llaves foráneas: qué tabla apunta a cuál
select tc.table_name as tabla, kcu.column_name as columna, ccu.table_name as apunta_a
  from information_schema.table_constraints tc
  join information_schema.key_column_usage kcu using (constraint_name, table_schema)
  join information_schema.constraint_column_usage ccu using (constraint_name, table_schema)
 where tc.constraint_type = 'FOREIGN KEY' and tc.table_schema = 'public' order by 1, 2;

-- Cuántas filas tiene cada tabla
select relname as tabla, n_live_tup as filas from pg_stat_user_tables order by 1;

-- ── Datos ──────────────────────────────────────────────────────────────────
select * from vista_proyectos order by mesa;            -- vista multitabla
select * from resultados order by promedio desc nulls last;
select * from ranking_general limit 5;
select * from avance_evaluadores order by nombre;
select * from auditoria order by id desc limit 10;      -- últimos cambios y quién los hizo

-- ── Funciones ──────────────────────────────────────────────────────────────
select es_propio(1, 1);                -- true: Andrea dicta el NRC del proyecto 1
select calcular_porcentaje(1);         -- porcentaje de la evaluación 1, calculado desde sus notas
select rubrica_json();                 -- la rúbrica completa como la recibe la app

-- ── Reglas en acción (cada una debe dar error) ─────────────────────────────
-- Un profesor no puede evaluar a sus propios estudiantes (trigger de validación)
insert into asignaciones (proyecto_id, evaluador_id) values (1, 1);
-- Una nota fuera de 1 a 5 (CHECK de la tabla notas)
update notas set nota = 9 where evaluacion_id = 1;

-- ── Procedimientos ─────────────────────────────────────────────────────────
-- Ganadores: top 3 general (escribe en premios y en la auditoría)
call finalizar_resultados('demo', null);
select * from premios order by puesto nulls last;
