-- ═══════════════════════════════════════════════════════════════════════════
-- GeoExpo BD · 01 · Esquema (tablas y relaciones)
-- PostgreSQL 17. Modelo normalizado hasta 3FN a partir de la plataforma de la
-- feria GeoExpo-Física 2026: las listas que antes vivían dentro de una columna
-- (integrantes, profesores, NRC, asignaturas del evaluador, apoyo a laboratorios,
-- rúbrica y respuestas en JSON) ahora son tablas propias.
-- Lo cargan los scripts de inicialización del contenedor de la base (orden 01→06).
-- ═══════════════════════════════════════════════════════════════════════════

create extension if not exists pgcrypto;     -- crypt()/gen_salt() para PIN y contraseñas, gen_random_uuid()

-- ── Catálogos ──────────────────────────────────────────────────────────────

-- Zonas físicas de la feria: filas del coliseo (A–F), laterales, pasillo, laboratorios…
create table zonas (
  id      varchar(3)  primary key,
  nombre  text        not null,
  orden   int         not null default 0
);

-- Laboratorios donde también se exponen proyectos; cada uno tiene su asistente evaluador
create table laboratorios (
  codigo  char(2)  primary key,
  nombre  text     not null unique
);

-- Asignaturas de los grupos. «evaluable = false» marca a los invitados (colegios), que no reciben evaluador
create table asignaturas (
  id         serial   primary key,
  nombre     text     not null unique,
  activa     boolean  not null default true,
  evaluable  boolean  not null default true
);

-- ── Personas ───────────────────────────────────────────────────────────────

-- Docentes que evalúan: profesores y asistentes de laboratorio. Entran con nombre + PIN.
create table evaluadores (
  id           serial   primary key,
  nombre       text     not null unique,
  correo       text     unique check (correo is null or correo = lower(correo)),
  pin_hash     text,                                   -- crypt(pin, gen_salt('bf')); null = aún sin PIN
  activo       boolean  not null default true,
  cupo         int      check (cupo is null or cupo >= 1),     -- máximo de proyectos en el reparto
  minimo       int      check (minimo is null or minimo >= 1), -- el reparto le da primero hasta este número
  laboratorio  char(2)  references laboratorios(codigo),        -- no nulo = asistente de ese laboratorio
  creado       timestamptz not null default now(),
  check (cupo is null or minimo is null or minimo <= cupo)
);

-- Cursos (NRC): cada NRC es de una asignatura y lo dicta un docente
create table cursos (
  nrc            varchar(10)  primary key,
  asignatura_id  int          not null references asignaturas(id),
  evaluador_id   int          references evaluadores(id) on delete set null
);

-- Asignaturas que dicta cada docente (N:M). Respaldo de la regla «no evaluar a sus estudiantes»
-- cuando el proyecto no trae NRC ni profesores.
create table evaluador_asignaturas (
  evaluador_id   int  not null references evaluadores(id) on delete cascade,
  asignatura_id  int  not null references asignaturas(id) on delete cascade,
  primary key (evaluador_id, asignatura_id)
);

-- Un profesor del coliseo que además apoya un laboratorio con hasta «cantidad» proyectos
create table apoyos_laboratorio (
  evaluador_id  int      not null references evaluadores(id) on delete cascade,
  laboratorio   char(2)  not null references laboratorios(codigo),
  cantidad      int      not null check (cantidad >= 1),
  primary key (evaluador_id, laboratorio)
);

-- Usuarios del comité organizador (panel de administración)
create table usuarios_comite (
  id              serial   primary key,
  email           text     not null unique check (email = lower(email)),
  nombre          text     not null,
  clave_hash      text     not null,                   -- crypt(clave, gen_salt('bf'))
  activo          boolean  not null default true,
  creado          timestamptz not null default now(),
  ultimo_ingreso  timestamptz
);

-- ── Proyectos ──────────────────────────────────────────────────────────────

create table proyectos (
  id             serial       primary key,
  mesa           int          not null unique check (mesa > 0),   -- ≥ 1000 = «por ubicar»: no se evalúa
  titulo         text         not null,
  institucion    text,
  asignatura_id  int          references asignaturas(id),
  nrc            varchar(10)  references cursos(nrc) on update cascade on delete set null,
  zona_id        varchar(3)   references zonas(id) on update cascade,
  area           text check (area in ('Mecánica','Electromagnetismo','Calor y Ondas','Física Moderna','Biofísica','Geofísica')),
  modalidad      char(1)      check (modalidad in ('A','B')),
  categoria      text         check (categoria in ('Primaria','Bachillerato','Universitario')),
  estado         text         not null default 'confirmado'
                              check (estado in ('confirmado','por confirmar','no confirmado')),
  publicado      boolean      not null default true,
  video_url      text,
  requisitos     text,                                 -- lo que necesita en la mesa (agua, oscuridad…)
  imagen_ruta    text,                                 -- archivo de la foto en el volumen de fotos
  creado         timestamptz  not null default now(),
  actualizado    timestamptz  not null default now()
);
create index proyectos_asignatura_idx on proyectos (asignatura_id);
create index proyectos_zona_idx       on proyectos (zona_id);

-- Integrantes (estudiantes) de cada proyecto: antes era un texto con nombres separados por comas
create table integrantes (
  id           serial    primary key,
  proyecto_id  int       not null references proyectos(id) on delete cascade,
  nombre       text      not null,
  orden        smallint  not null default 1,
  unique (proyecto_id, nombre)
);

-- Profesores que guían cada proyecto (N:M con evaluadores). Sirve para no evaluar a sus propios estudiantes
create table proyecto_profesores (
  proyecto_id   int  not null references proyectos(id) on delete cascade,
  evaluador_id  int  not null references evaluadores(id) on delete cascade,
  primary key (proyecto_id, evaluador_id)
);

-- Posición en el plano de los puestos que el comité arrastra o crea (no depende de que haya proyecto)
create table puestos_mapa (
  mesa         int      primary key check (mesa > 0 and mesa < 1000),
  x            real     not null,
  y            real     not null,
  nuevo        boolean  not null default false,
  etiqueta     text     unique,                        -- «Lateral 5»: nombre visible en vez del número
  actualizado  timestamptz not null default now()
);

-- ── Evaluación ─────────────────────────────────────────────────────────────

-- Rúbrica vigente (una sola fila) y sus criterios con niveles 1–5
create table rubrica (
  id                   smallint  primary key default 1 check (id = 1),
  minimo_evaluaciones  int       not null default 2 check (minimo_evaluaciones >= 1),
  editada              timestamptz not null default now()
);

create table criterios (
  id          serial        primary key,
  rubrica_id  smallint      not null default 1 references rubrica(id),
  codigo      varchar(5)    not null unique,             -- 'C1', 'C2'…
  nombre      text          not null,
  orden       smallint      not null default 1,
  peso        numeric(5,2)  not null default 1 check (peso > 0)
);

create table niveles (
  criterio_id  int       not null references criterios(id) on delete cascade,
  nota         smallint  not null check (nota between 1 and 5),
  descriptor   text      not null,
  primary key (criterio_id, nota)
);

-- Qué evaluador califica qué proyecto (lo arma el reparto o el comité a mano)
create table asignaciones (
  proyecto_id   int   not null references proyectos(id) on delete cascade,
  evaluador_id  int   not null references evaluadores(id) on delete cascade,
  origen        text  not null default 'manual' check (origen in ('reparto','manual')),
  creada        timestamptz not null default now(),
  primary key (proyecto_id, evaluador_id)
);
create index asignaciones_evaluador_idx on asignaciones (evaluador_id);

-- Una evaluación por pareja proyecto–evaluador. Solo existe si hay asignación (llave foránea compuesta).
-- «porcentaje» es un dato derivado de las notas: se guarda para ordenar resultados sin recalcular y lo
-- mantiene el trigger de notas (05_triggers.sql); la aplicación nunca lo escribe.
create table evaluaciones (
  id            bigserial     primary key,
  proyecto_id   int           not null references proyectos(id) on delete cascade,
  evaluador_id  int           not null references evaluadores(id) on delete cascade,
  porcentaje    numeric(5,2)  not null default 0 check (porcentaje between 0 and 100),
  destacar      boolean       not null default false,
  creada        timestamptz   not null default now(),
  actualizada   timestamptz   not null default now(),
  unique (proyecto_id, evaluador_id),
  foreign key (proyecto_id, evaluador_id) references asignaciones (proyecto_id, evaluador_id)
);

-- Nota 1–5 de cada criterio en cada evaluación (antes: JSON {"C1":4,…})
create table notas (
  evaluacion_id  bigint    not null references evaluaciones(id) on delete cascade,
  criterio_id    int       not null references criterios(id),
  nota           smallint  not null check (nota between 1 and 5),
  primary key (evaluacion_id, criterio_id)
);

-- ── Sesiones del jurado ────────────────────────────────────────────────────

create table sesiones (
  token         uuid  primary key default gen_random_uuid(),
  evaluador_id  int   not null references evaluadores(id) on delete cascade,
  creada        timestamptz not null default now(),
  expira        timestamptz not null default now() + interval '14 hours'
);

-- 5 PIN incorrectos seguidos bloquean al evaluador 10 minutos
create table intentos_pin (
  evaluador_id     int  primary key references evaluadores(id) on delete cascade,
  fallos           int  not null default 0,
  bloqueado_hasta  timestamptz
);

-- ── Resultados y auditoría ─────────────────────────────────────────────────

create table premios (
  proyecto_id  int   primary key references proyectos(id) on delete cascade,
  resultado    text  not null check (resultado in ('Ganador','Reconocimiento')),
  puesto       int   check (puesto between 1 and 20),
  origen       text  not null default 'manual' check (origen in ('manual','automatico')),
  elegido      timestamptz not null default now()
);

-- Bitácora que llena el trigger de auditoría: quién cambió qué y cuándo
create table auditoria (
  id        bigserial  primary key,
  tabla     text       not null,
  operacion text       not null check (operacion in ('INSERT','UPDATE','DELETE')),
  registro  text       not null,                       -- llave del registro afectado
  antes     jsonb,
  despues   jsonb,
  usuario   text       not null,
  fecha     timestamptz not null default now()
);
create index auditoria_tabla_fecha_idx on auditoria (tabla, fecha desc);
