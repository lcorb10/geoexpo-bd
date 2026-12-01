# GeoExpo BD

Proyecto Final de Bases de Datos · Universidad del Norte · 2026-30

Plataforma para evaluar los proyectos de la feria de física y geología **GeoExpo**. El comité registra proyectos y evaluadores, reparte las mesas, los profesores califican desde el celular con un PIN y el sistema calcula los resultados y los ganadores. Está construida sobre una base **PostgreSQL** con su lógica de negocio adentro (funciones, procedimientos, vistas y triggers), una **API REST** propia y **Docker**.

**Equipo:** Valerie Angulo · Sahory Blanco · Sebastián Corbacho · Juan Díaz · Mateo Gómez · Cristian Viloria

## Cómo levantarlo

Requisitos: Docker Desktop (o Docker Engine con Compose v2).

```bash
git clone https://github.com/lcorb10/geoexpo-bd.git
cd geoexpo-bd
docker compose up -d --build
```

La primera vez, la base carga sola los scripts `sql/01…06`, y en unos 30 segundos queda lista:

| Qué | Dirección | Acceso |
|---|---|---|
| Sitio público | http://localhost:8080/ | libre |
| App del jurado | http://localhost:8080/jurado/ | cualquier evaluador · PIN `1234` |
| Panel del comité | http://localhost:8080/comite/ | `admin@geoexpo.local` · `GeoExpo2026!` |
| API REST | http://localhost:8080/api/ | ver Swagger |
| Swagger (documentación y pruebas) | http://localhost:8080/docs/ | «Authorize» con el token |

Todos los datos de prueba son **ficticios**.

Comandos útiles:

```bash
docker compose ps                                     # estado de los contenedores
docker compose logs -f app                            # registro de la API
docker compose exec db psql -U geoexpo -d geoexpo     # consola SQL dentro del contenedor de la base
docker compose down                                   # apagar (los datos quedan en los volúmenes)
docker compose down -v                                # apagar y BORRAR los datos (vuelve a cargar el seed)
```

Para cambiar contraseñas, puerto o secreto del JWT, copie `.env.example` como `.env`.

## En la web

Publicado en Render: **https://geoexpo-bd.onrender.com** (sitio en `/`, jurado en `/jurado/`, comité en `/comite/`, Swagger en `/docs/`).
El plan gratis duerme la app tras 15 minutos sin uso: la primera visita tarda cerca de un minuto en despertarla.

## Panel web para la base (Adminer)

`docker compose up -d` también levanta **Adminer**, un panel en el navegador para ver tablas, datos y correr SQL, **solo en este PC**: http://localhost:8081

| Campo | Valor |
|---|---|
| Motor | PostgreSQL |
| Servidor | `db` |
| Usuario | `geoexpo` |
| Contraseña | `geoexpo-local` |
| Base de datos | `geoexpo` |

En «Comando SQL» se escriben consultas. PostgreSQL no tiene `SHOW TABLES` (es de MySQL): las equivalentes y otras consultas útiles para la demo están en [`docs/consultas_demo.sql`](docs/consultas_demo.sql).

## Abrir la base con un editor (DBeaver o pgAdmin)

En local, la base escucha **solo en este computador** (`127.0.0.1:5432`), para poder mostrarla y editarla en la demo. Nadie más en la red puede conectarse.

| Campo | Valor |
|---|---|
| Host | `localhost` |
| Puerto | `5432` |
| Base de datos | `geoexpo` |
| Usuario | `geoexpo` |
| Contraseña | `geoexpo-local` |

En DBeaver: Nueva conexión → PostgreSQL → esos datos → Probar conexión (la primera vez ofrece descargar el driver). Las tablas están en `geoexpo → Schemas → public`; las funciones, procedimientos y vistas, en sus carpetas. Lo que se cambie a mano pasa por los mismos triggers: por ejemplo, insertar en `asignaciones` una pareja inválida es rechazado.

**Base de Render.** Está cerrada a internet, salvo para la IP del computador de la demo. Para (re)abrirla solo a la IP actual, con el Render CLI con sesión iniciada (`render login`):

```bash
node herramientas/permitir-mi-ip-render.mjs            # permite solo la IP pública actual de este PC
node herramientas/permitir-mi-ip-render.mjs --cerrar   # la vuelve a cerrar
```

La IP se consulta en el momento y **nunca se escribe en el repositorio**. En DBeaver: host `dpg-dc78tvbrjlhs7398qgm0-a.virginia-postgres.render.com`, puerto `5432`, base y usuario `geoexpo`, SSL `require`; la contraseña se copia del panel de Render (geoexpo-db → Connect). Lo que se cambie en https://geoexpo-bd.onrender.com se ve ahí al refrescar (F5), y al revés.

## Ensayo de la demo

```bash
node herramientas/ensayo-demo.mjs                                   # contra local
node herramientas/ensayo-demo.mjs https://geoexpo-bd.onrender.com   # contra Render
```

Recorre los pasos de la demo (login, CRUD, trigger que rechaza, rollback del reparto, jurado, auditoría, ganadores, sitio) y no deja cambios. Sirve como plan B si algo falla en vivo.

## Desplegar en Render

El servicio quedó sin el webhook de GitHub, así que un push no despliega solo. Para publicar el último commit: `render deploys create srv-dc78uhbrjlhs7398sg00 --wait`. (O conectar GitHub en el panel: servicio → Settings → Build & Deploy.)

## Arquitectura

![Arquitectura](docs/arquitectura.png)

- **db** (`postgres:17-alpine`): modelo y lógica programable. La app la alcanza por la red interna con el host `db`; su puerto solo se abre en `127.0.0.1` del propio PC, para el editor de la demo. Los datos viven en el volumen `pgdata`.
- **app** (Node 22 + Express): la API REST en `/api`, Swagger en `/docs` y las tres apps React compiladas. Las fotos de los proyectos se guardan en el volumen `fotos`.
- **adminer** (`adminer:4.8.1`): panel web de administración en http://localhost:8081, solo para este PC. Se usa en la demo para ver tablas y correr SQL.
- El navegador solo habla con la app (puerto 8080). Nunca toca la base de datos.

## Estructura

```
geoexpo-bd/
├── docker-compose.yml
├── .env.example
├── app/                      # contenedor de aplicación
│   ├── Dockerfile            # 2 etapas: compila las apps web y arma la imagen de la API
│   └── src/                  # API REST (Express)
│       ├── index.js          # servidor, rutas estáticas y Swagger
│       ├── db.js             # conexión a PostgreSQL (host db)
│       ├── auth.js           # JWT del comité y token del jurado
│       ├── openapi.js        # especificación OpenAPI que muestra Swagger
│       └── rutas/            # publico.js (sitio + jurado) · comite.js (CRUD)
├── web/                      # apps React + Vite: sitio/, jurado/, comite/ y shared/
├── sql/
│   ├── 01_schema.sql         # 22 tablas y relaciones
│   ├── 02_functions.sql      # 13 funciones
│   ├── 03_procedures.sql     # 4 procedimientos con transacciones
│   ├── 04_views.sql          # 4 vistas
│   ├── 05_triggers.sql       # 6 triggers (auditoría, validación, actualización)
│   └── 06_seed.sql           # datos de prueba ficticios
└── docs/
    ├── diagrama_er.png       # modelo entidad-relación (generado desde la base: generar_er.py → Graphviz)
    ├── arquitectura.png
    ├── diccionario_datos.md
    ├── guion_demo.md         # pasos de la demostración en vivo (en local, por Chrome Remote Desktop)
    ├── consultas_demo.sql    # consultas para Adminer: equivalentes de SHOW TABLES, triggers, reglas
    ├── Guion_Sustentacion_GeoExpo_BD.pdf   # qué dice cada persona (Persona 1 a 6) y qué se muestra
    ├── Presentacion_GeoExpo_BD.pptx        # diapositivas editables (y su PDF); notas del orador por diapositiva
    ├── presentacion/         # generador de las diapositivas y sus capturas
    ├── Documento_GeoExpo_BD.docx   # documento de máximo 5 páginas (y su PDF)
    └── generar_*.py          # scripts que generan diccionario, ER y documento
```

## Base de datos

**Modelo** (22 tablas, 3FN): ver [diagrama ER](docs/diagrama_er.png) y [diccionario de datos](docs/diccionario_datos.md). Frente a la versión original de la feria se normalizaron las listas guardadas en una sola columna: integrantes, profesores, NRC, asignaturas del docente, apoyo a laboratorios, rúbrica y respuestas en JSON.

| Tipo | Objetos |
|---|---|
| Funciones | `ingresar`, `evaluador_de`, `mi_recorrido`, `enviar_evaluacion`, `calcular_porcentaje`, `es_propio`, `login_comite`, `fijar_pin`, `listar_evaluadores`, `salir`, `rubrica_json`, `notas_json`, `fijar_usuario` |
| Procedimientos | `guardar_reparto`, `finalizar_resultados`, `guardar_proyecto`, `guardar_rubrica` (con `COMMIT` y reversión total si algo falla) |
| Vistas | `vista_proyectos` y `resultados` (multitabla), `ranking_general`, `avance_evaluadores` |
| Triggers | auditoría de cambios, validación de asignaciones, recálculo del porcentaje (tablas de transición), fechas de modificación, asignatura según NRC, cierre de sesiones al cambiar el PIN |

## API REST

La documentación completa está en Swagger (`/docs`). Resumen:

| Recurso | Operaciones |
|---|---|
| `/api/auth/login` | inicio de sesión del comité (JWT) |
| `/api/proyectos` | CRUD completo + foto + importación masiva |
| `/api/evaluadores` | CRUD completo + PIN |
| `/api/zonas`, `/api/asignaturas`, `/api/cursos` | catálogos |
| `/api/asignaciones`, `/api/reparto` | asignación a mano y reparto en una transacción |
| `/api/resultados`, `/api/ranking`, `/api/avance`, `/api/premios` | vistas y premios; `POST /api/resultados/finalizar` |
| `/api/rubrica` | lectura pública y edición |
| `/api/jurado/*` | ingreso con PIN, recorrido, envío de evaluaciones |
| `/api/auditoria` | bitácora de cambios |

## Desarrollo sin Docker (opcional)

```bash
# 1) una base PostgreSQL con los scripts de sql/ cargados
# 2) API
cd app && npm install && PGHOST=localhost PGPASSWORD=... npm run dev
# 3) apps web con recarga en vivo (redirigen /api a localhost:3000)
cd web && npm install && npm run dev:comite
```
