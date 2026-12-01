-- ═══════════════════════════════════════════════════════════════════════════
-- GeoExpo BD · 06 · Datos de prueba (seed)
-- Todos los datos son FICTICIOS: ningún nombre, correo ni NRC es de una persona real.
-- Credenciales de prueba:
--   Comité: admin@geoexpo.local / GeoExpo2026!    ·    comite@geoexpo.local / Comite2026!
--   Jurado: cualquier evaluador con el PIN 1234
-- El seed pasa por los mismos triggers que la app: las asignaciones respetan las reglas
-- y los porcentajes los calcula la base a partir de las notas.
-- ═══════════════════════════════════════════════════════════════════════════

select set_config('app.usuario', 'seed', false);   -- toda la sesión del seed queda a nombre de «seed» en la auditoría

-- ── Catálogos ──────────────────────────────────────────────────────────────
insert into zonas (id, nombre, orden) values
  ('A', 'Coliseo · mesas 1–16', 1),  ('B', 'Coliseo · mesas 17–32', 2), ('C', 'Coliseo · mesas 33–48', 3),
  ('D', 'Coliseo · mesas 49–64', 4), ('E', 'Coliseo · mesas 65–80', 5), ('F', 'Coliseo · mesas 81–96', 6),
  ('LT', 'Coliseo · puestos laterales', 7),
  ('LM', 'Laboratorio de Mecánica', 10), ('LC', 'Laboratorio de Calor y Ondas', 11), ('LE', 'Laboratorio de Electricidad', 12),
  ('P', 'Pasillo Externo del Coliseo', 13), ('U', 'Coliseo · ubicaciones adicionales', 9);

insert into laboratorios (codigo, nombre) values
  ('LM', 'Laboratorio de Mecánica'), ('LC', 'Laboratorio de Calor y Ondas'), ('LE', 'Laboratorio de Electricidad');

insert into asignaturas (nombre, evaluable) values
  ('Física Mecánica', true), ('Física Eléctrica', true), ('Física Calor y Ondas', true),
  ('Teoría Electromagnética', true), ('Hidrogeología', true), ('Geología', true),
  ('Grupo CEIM', true), ('Colegio invitado', false);

-- ── Personas ───────────────────────────────────────────────────────────────
insert into evaluadores (nombre, correo, pin_hash, cupo, minimo, laboratorio) values
  ('Andrea Paola Restrepo', 'arestrepo@geoexpo.local', crypt('1234', gen_salt('bf')), null, 6, null),
  ('Bernardo Quintero Lara', 'bquintero@geoexpo.local', crypt('1234', gen_salt('bf')), 8, null, null),
  ('Camila Ortega Ruiz',     'cortega@geoexpo.local',   crypt('1234', gen_salt('bf')), null, null, null),
  ('Diego Fernando Salas',   'dsalas@geoexpo.local',    crypt('1234', gen_salt('bf')), null, null, null),
  ('Elena Márquez Torres',   'emarquez@geoexpo.local',  crypt('1234', gen_salt('bf')), 6, null, null),
  ('Fabián Rojas Peña',      'frojas@geoexpo.local',    crypt('1234', gen_salt('bf')), null, null, null),
  ('Gloria Inés Cárdenas',   'gcardenas@geoexpo.local', crypt('1234', gen_salt('bf')), 4, null, null),
  ('Hernán Vidal Ospina',    'hvidal@geoexpo.local',    crypt('1234', gen_salt('bf')), null, null, null),
  ('Isabel Mendoza Prieto',  'imendoza@geoexpo.local',  crypt('1234', gen_salt('bf')), 3, null, null),
  ('Julián Arias (asistente)',  'jarias@geoexpo.local',  crypt('1234', gen_salt('bf')), null, null, 'LM'),
  ('Karen Molina (asistente)',  'kmolina@geoexpo.local', crypt('1234', gen_salt('bf')), null, null, 'LC'),
  ('Luis Pardo (asistente)',    'lpardo@geoexpo.local',  crypt('1234', gen_salt('bf')), null, null, 'LE');

-- Un evaluador que ya no participa (inactivo) y uno registrado sin PIN todavía
insert into evaluadores (nombre, correo, activo) values
  ('Mario Beltrán Suárez', 'mbeltran@geoexpo.local', false),
  ('Natalia Gómez Rivas',  'ngomez@geoexpo.local',   true);

insert into cursos (nrc, asignatura_id, evaluador_id)
select c.nrc, a.id, e.id
  from (values ('10101', 'Física Mecánica',         'Andrea Paola Restrepo'),
               ('10102', 'Física Mecánica',         'Bernardo Quintero Lara'),
               ('10103', 'Física Mecánica',         'Fabián Rojas Peña'),
               ('20201', 'Física Eléctrica',        'Camila Ortega Ruiz'),
               ('20202', 'Física Eléctrica',        'Diego Fernando Salas'),
               ('30301', 'Física Calor y Ondas',    'Elena Márquez Torres'),
               ('30302', 'Física Calor y Ondas',    'Hernán Vidal Ospina'),
               ('40401', 'Teoría Electromagnética', 'Diego Fernando Salas'),
               ('50501', 'Hidrogeología',           'Gloria Inés Cárdenas'),
               ('60601', 'Geología',                'Isabel Mendoza Prieto'),
               ('70701', 'Grupo CEIM',              'Hernán Vidal Ospina'))
       as c(nrc, asignatura, profesor)
  join asignaturas a on a.nombre = c.asignatura
  join evaluadores e on e.nombre = c.profesor;

-- Asignaturas que dicta cada docente: las de sus cursos, y Hernán además dicta Física Mecánica
insert into evaluador_asignaturas (evaluador_id, asignatura_id)
select distinct evaluador_id, asignatura_id from cursos where evaluador_id is not null
union
select e.id, a.id from evaluadores e, asignaturas a where e.nombre = 'Hernán Vidal Ospina' and a.nombre = 'Física Mecánica';

-- Fabián apoya al asistente de Mecánica con hasta 3 proyectos
insert into apoyos_laboratorio (evaluador_id, laboratorio, cantidad)
select id, 'LM', 3 from evaluadores where nombre = 'Fabián Rojas Peña';

insert into usuarios_comite (email, nombre, clave_hash) values
  ('admin@geoexpo.local',  'Administración GeoExpo', crypt('GeoExpo2026!', gen_salt('bf'))),
  ('comite@geoexpo.local', 'Comité organizador',     crypt('Comite2026!',  gen_salt('bf')));

-- ── Rúbrica (escala 1–5 por criterio, mismo peso) ──────────────────────────
insert into rubrica (id, minimo_evaluaciones) values (1, 2);

insert into criterios (codigo, nombre, orden, peso) values
  ('C1', 'Estética', 1, 1), ('C2', 'Explicación física', 2, 1), ('C3', 'Funcionamiento', 3, 1), ('C4', 'Impacto social', 4, 1);

insert into niveles (criterio_id, nota, descriptor)
select c.id, n.nota, n.descriptor
  from (values
    ('C1', 1, 'Stand desordenado, sin material visual.'),
    ('C1', 2, 'Material visual mínimo o ilegible.'),
    ('C1', 3, 'Stand ordenado con póster básico (título y objetivo).'),
    ('C1', 4, 'Póster claro con diagramas; montaje bien terminado.'),
    ('C1', 5, 'Stand impecable: póster claro con diagramas, montaje bien terminado y presentación que se entiende a distancia.'),
    ('C2', 1, 'No identifica ningún principio físico.'),
    ('C2', 2, 'Menciona una ley, pero no la relaciona con el proyecto.'),
    ('C2', 3, 'Relaciona la ley con el proyecto de forma general.'),
    ('C2', 4, 'Explica cada parte del montaje con la física correcta.'),
    ('C2', 5, 'Explica cada parte con la física correcta y responde preguntas con soltura, usando magnitudes y unidades.'),
    ('C3', 1, 'El prototipo no funciona ni se muestra.'),
    ('C3', 2, 'Funciona parcialmente o solo se describe.'),
    ('C3', 3, 'Funciona en la mesa, con fallas o varios intentos.'),
    ('C3', 4, 'Funciona de forma estable y demuestra el fenómeno en vivo.'),
    ('C3', 5, 'Funciona de forma estable, demuestra el fenómeno en vivo y muestra mediciones o resultados.'),
    ('C4', 1, 'No identifica problemática ni ley a comprobar.'),
    ('C4', 2, 'Problemática o ley vaga, sin aplicación clara.'),
    ('C4', 3, 'Problemática o ley clara, aplicación general.'),
    ('C4', 4, 'Aplicación o beneficiario concreto y justificado.'),
    ('C4', 5, 'Aplicación concreta y justificada que compara la teoría con los resultados o demuestra su viabilidad.'))
    as n(codigo, nota, descriptor)
  join criterios c on c.codigo = n.codigo;

-- ── Proyectos (40) ─────────────────────────────────────────────────────────
-- mesa · título · NRC (o asignatura si no tiene) · zona · área · categoría · institución · estado
insert into proyectos (mesa, titulo, nrc, asignatura_id, zona_id, area, modalidad, categoria, institucion, estado, requisitos)
select x.mesa, x.titulo, x.nrc,
       case when x.nrc is null then (select id from asignaturas where nombre = x.asignatura) end,
       x.zona, x.area, 'B', x.categoria, x.institucion, x.estado, x.requisitos
  from (values
    (  1, 'Péndulo de Foucault casero',                    '10101', null, 'A', 'Mecánica',          'Universitario', 'Universidad del Norte', 'confirmado', null),
    (  2, 'Plano inclinado con sensor de velocidad',       '10101', null, 'A', 'Mecánica',          'Universitario', 'Universidad del Norte', 'confirmado', null),
    (  3, 'Catapulta de torsión y tiro parabólico',        '10102', null, 'A', 'Mecánica',          'Universitario', 'Universidad del Norte', 'confirmado', 'Espacio libre de 3 m'),
    (  4, 'Giroscopio y conservación del momento angular', '10102', null, 'A', 'Mecánica',          'Universitario', 'Universidad del Norte', 'confirmado', null),
    (  5, 'Puente de palitos: carga máxima',               '10103', null, 'A', 'Mecánica',          'Universitario', 'Universidad del Norte', 'por confirmar', null),
    ( 17, 'Motor homopolar',                               '20201', null, 'B', 'Electromagnetismo', 'Universitario', 'Universidad del Norte', 'confirmado', 'Toma eléctrica'),
    ( 18, 'Bobina de Tesla de baja potencia',              '20201', null, 'B', 'Electromagnetismo', 'Universitario', 'Universidad del Norte', 'confirmado', 'Toma eléctrica'),
    ( 19, 'Levitación magnética con imanes de neodimio',   '20202', null, 'B', 'Electromagnetismo', 'Universitario', 'Universidad del Norte', 'confirmado', null),
    ( 20, 'Generador eléctrico de bicicleta',              '20202', null, 'B', 'Electromagnetismo', 'Universitario', 'Universidad del Norte', 'confirmado', null),
    ( 21, 'Freno magnético por corrientes de Foucault',    '40401', null, 'B', 'Electromagnetismo', 'Universitario', 'Universidad del Norte', 'confirmado', null),
    ( 33, 'Purificador solar de agua',                     '30301', null, 'C', 'Calor y Ondas',     'Universitario', 'Universidad del Norte', 'confirmado', 'Lugar con sol o lámpara'),
    ( 34, 'Tubo de Rubens: ondas de sonido visibles',      '30301', null, 'C', 'Calor y Ondas',     'Universitario', 'Universidad del Norte', 'confirmado', 'Gas y extintor'),
    ( 35, 'Nevera termoeléctrica con celdas Peltier',      '30302', null, 'C', 'Calor y Ondas',     'Universitario', 'Universidad del Norte', 'confirmado', 'Toma eléctrica'),
    ( 36, 'Placas de Chladni',                             '30302', null, 'C', 'Calor y Ondas',     'Universitario', 'Universidad del Norte', 'confirmado', null),
    ( 37, 'Horno solar de caja',                           '30301', null, 'C', 'Calor y Ondas',     'Universitario', 'Universidad del Norte', 'confirmado', null),
    ( 49, 'Simulador de acuífero confinado',               '50501', null, 'D', 'Geofísica',         'Universitario', 'Universidad del Norte', 'confirmado', 'Agua'),
    ( 50, 'Filtro de arena para aguas grises',             '50501', null, 'D', 'Geofísica',         'Universitario', 'Universidad del Norte', 'confirmado', 'Agua'),
    ( 51, 'Sismógrafo con acelerómetro',                   '60601', null, 'D', 'Geofísica',         'Universitario', 'Universidad del Norte', 'confirmado', null),
    ( 52, 'Maqueta de erosión costera',                    '60601', null, 'D', 'Geofísica',         'Universitario', 'Universidad del Norte', 'confirmado', 'Agua'),
    ( 53, 'Brazo robótico hidráulico',                     '70701', null, 'D', 'Mecánica',          'Universitario', 'Universidad del Norte', 'confirmado', null),
    ( 65, 'Cámara de niebla para rayos cósmicos',          null, 'Física Calor y Ondas', 'E', 'Física Moderna', 'Universitario', 'Universidad del Norte', 'confirmado', 'Oscuridad'),
    ( 66, 'Efecto fotoeléctrico con LED',                  null, 'Teoría Electromagnética', 'E', 'Física Moderna', 'Universitario', 'Universidad del Norte', 'confirmado', null),
    ( 67, 'Oxímetro de pulso casero',                      null, 'Física Eléctrica', 'E', 'Biofísica', 'Universitario', 'Universidad del Norte', 'confirmado', null),
    ( 68, 'Electromiografía con Arduino',                  '20201', null, 'E', 'Biofísica',         'Universitario', 'Universidad del Norte', 'confirmado', null),
    ( 81, 'Ondas estacionarias en una cuerda',             '30302', null, 'F', 'Calor y Ondas',     'Universitario', 'Universidad del Norte', 'confirmado', null),
    ( 82, 'Cohete de agua con medición de altura',         '10103', null, 'F', 'Mecánica',          'Universitario', 'Universidad del Norte', 'confirmado', 'Espacio exterior'),
    ( 97, 'Banda transportadora clasificadora',            '70701', null, 'LT','Mecánica',          'Universitario', 'Universidad del Norte', 'confirmado', 'Puesto grande'),
    ( 98, 'Túnel de viento didáctico',                     '10101', null, 'LT','Mecánica',          'Universitario', 'Universidad del Norte', 'confirmado', 'Puesto grande'),
    (501, 'Riel de aire y choques elásticos',              '10102', null, 'LM','Mecánica',          'Universitario', 'Universidad del Norte', 'confirmado', null),
    (502, 'Máquina de Atwood digital',                     '10103', null, 'LM','Mecánica',          'Universitario', 'Universidad del Norte', 'confirmado', null),
    (503, 'Resortes en serie y en paralelo',               '10101', null, 'LM','Mecánica',          'Universitario', 'Universidad del Norte', 'confirmado', null),
    (601, 'Dilatación térmica de varillas',                '30301', null, 'LC','Calor y Ondas',     'Universitario', 'Universidad del Norte', 'confirmado', null),
    (602, 'Calorímetro de mezclas',                        '30302', null, 'LC','Calor y Ondas',     'Universitario', 'Universidad del Norte', 'confirmado', null),
    (701, 'Ley de Ohm con materiales caseros',             '20202', null, 'LE','Electromagnetismo', 'Universitario', 'Universidad del Norte', 'confirmado', null),
    (702, 'Carga y descarga de un capacitor',              '20201', null, 'LE','Electromagnetismo', 'Universitario', 'Universidad del Norte', 'confirmado', null),
    (  6, 'Volcán de bicarbonato con sensor de presión',   null, 'Colegio invitado', 'A', 'Geofísica', 'Bachillerato', 'Colegio Los Almendros', 'confirmado', null),
    (  7, 'Energía eólica para la escuela',                null, 'Colegio invitado', 'A', 'Electromagnetismo', 'Bachillerato', 'Colegio Los Almendros', 'confirmado', null),
    ( 22, 'Lentes de agua y refracción',                   null, 'Colegio invitado', 'B', 'Calor y Ondas', 'Primaria', 'Escuela Brisas del Mar', 'confirmado', null),
    (107, 'Carro solar seguidor de luz',                   '20202', null, 'P', 'Electromagnetismo', 'Universitario', 'Universidad del Norte', 'confirmado', 'Exterior'),
    (1001,'Estación meteorológica escolar (por ubicar)',   '60601', null, null,'Geofísica',         'Universitario', 'Universidad del Norte', 'no confirmado', null))
    as x(mesa, titulo, nrc, asignatura, zona, area, categoria, institucion, estado, requisitos);

-- El proyecto no confirmado está oculto del sitio público
update proyectos set publicado = false where estado = 'no confirmado';

-- Integrantes: de 2 a 4 por proyecto, con nombres inventados a partir de dos listas
insert into integrantes (proyecto_id, nombre, orden)
select p.id,
       (array['Alejandro','Valentina','Santiago','Mariana','Sebastián','Daniela','Mateo','Gabriela','Samuel','Laura',
              'Nicolás','Sofía','Tomás','Paula','Emilio','Juliana','Andrés','Melissa','Felipe','Carolina',
              'Jerónimo','Lucía','Martín','Antonella','David','Isabella','Simón','Manuela','Esteban','Ximena'])[1 + (p.id * 7 + k * 13) % 30]
       || ' ' ||
       (array['Acosta','Barrios','Castro','De la Hoz','Escobar','Fontalvo','Guerrero','Herrera','Iriarte','Jiménez',
              'Lozano','Manjarrés','Navarro','Ochoa','Polo','Quiroz','Rada','Silvera','Torres','Urueta',
              'Vásquez','Wilches','Yepes','Zapata','Bolaño','Charris','Donado','Estrada','Fuentes','Gutiérrez'])[1 + (p.id * 11 + k * 17) % 30],
       k
  from proyectos p
  cross join generate_series(1, 4) k
 where k <= 2 + p.id % 3
on conflict (proyecto_id, nombre) do nothing;

-- Profesor de cada proyecto: quien dicta su NRC
insert into proyecto_profesores (proyecto_id, evaluador_id)
select p.id, c.evaluador_id from proyectos p join cursos c on c.nrc = p.nrc where c.evaluador_id is not null;

-- Un puesto del plano movido por el comité
insert into puestos_mapa (mesa, x, y, nuevo) values (98, 30, 300, false);

-- ── Asignaciones: 2 evaluadores por proyecto del coliseo, 1 por proyecto de laboratorio ──
-- Se eligen los de menor carga que puedan evaluarlo; el trigger de validación revisa cada fila.
do $$
declare p record; e record; v_meta int; v_lab text; v_puestos int;
begin
  perform setseed(0.2026);
  for p in select pr.id, pr.mesa from proyectos pr join asignaturas a on a.id = pr.asignatura_id
            where a.evaluable and pr.estado <> 'no confirmado' and pr.mesa < 1000 order by pr.mesa loop
    v_lab := case when p.mesa between 501 and 599 then 'LM' when p.mesa between 601 and 699 then 'LC'
                  when p.mesa between 701 and 799 then 'LE' end;
    v_meta := case when v_lab is null then 2 else 1 end;
    v_puestos := 0;
    for e in select v.id from evaluadores v
              where v.activo and v.pin_hash is not null
                and (case when v_lab is null then v.laboratorio is null
                          else v.laboratorio = v_lab or exists (select 1 from apoyos_laboratorio ap
                                where ap.evaluador_id = v.id and ap.laboratorio = v_lab
                                  and ap.cantidad > (select count(*) from asignaciones s join proyectos q on q.id = s.proyecto_id
                                                      where s.evaluador_id = v.id and q.mesa between 501 and 799)) end)
                and not es_propio(p.id, v.id)
                and (v.cupo is null or v.cupo > (select count(*) from asignaciones s where s.evaluador_id = v.id))
              order by (select count(*) from asignaciones s where s.evaluador_id = v.id), random()
    loop
      exit when v_puestos >= v_meta;
      insert into asignaciones (proyecto_id, evaluador_id, origen) values (p.id, e.id, 'reparto');
      v_puestos := v_puestos + 1;
    end loop;
  end loop;
end $$;

-- ── Evaluaciones: ~75 % de las asignaciones ya calificadas, con notas 2–5 ──
-- Solo se insertan las notas: el trigger calcula el porcentaje de cada evaluación.
do $$
declare a record; v_ev bigint;
begin
  perform setseed(0.31);
  for a in select proyecto_id, evaluador_id from asignaciones order by proyecto_id, evaluador_id loop
    continue when random() > 0.75;
    insert into evaluaciones (proyecto_id, evaluador_id, destacar)
    values (a.proyecto_id, a.evaluador_id, random() < 0.2)
    returning id into v_ev;
    insert into notas (evaluacion_id, criterio_id, nota)
    select v_ev, c.id, least(5, 2 + floor(random() * 3.6))::smallint from criterios c;
  end loop;
end $$;

-- Un reconocimiento marcado a mano por el comité
insert into premios (proyecto_id, resultado, origen)
select id, 'Reconocimiento', 'manual' from proyectos where mesa = 36;
