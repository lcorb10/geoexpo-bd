# Guion de la sustentación · GeoExpo BD

Duración total: 15–20 min. La estructura sigue la del enunciado. La demo en vivo (momento 5) está escrita paso a paso para que cualquiera del grupo la pueda hacer.

## Antes de entrar (10 min antes)

La demo corre en el PC de la casa, al que se entra desde el salón por **Chrome Remote Desktop**. Todo es local: la app en `localhost:8080` y Adminer en `localhost:8081`. Render queda como enlace público para mostrar al final.

```bash
docker compose down -v          # base limpia: vuelve a cargar el seed
docker compose up -d            # app, db y adminer
docker compose ps               # los tres contenedores arriba
node herramientas/ensayo-demo.mjs   # los 8 pasos deben decir OK
docker compose down -v && docker compose up -d   # volver a dejar la base limpia tras el ensayo
```

Pestañas abiertas en Chrome:

1. La presentación (`docs/Presentacion_GeoExpo_BD.pptx` o su PDF)
2. http://localhost:8080/docs (Swagger)
3. http://localhost:8080/comite/ (panel, ya con sesión iniciada: `admin@geoexpo.local` / `GeoExpo2026!`)
4. http://localhost:8080/jurado/ en modo celular (F12 → icono de celular)
5. http://localhost:8081 (Adminer, ya con sesión iniciada: servidor `db`, usuario `geoexpo`, contraseña `geoexpo-local`, base `geoexpo`)

Una terminal abierta en la carpeta del proyecto y `docs/consultas_demo.sql` a mano para copiar consultas.

## 1. Problema y alcance · 2 min

- La feria GeoExpo tiene más de 150 proyectos y unos 20 profesores evaluadores en un coliseo y tres laboratorios.
- Antes se calificaba en papel. Los problemas eran repartir las mesas sin que un profesor evaluara a sus propios estudiantes, recoger las notas a tiempo y calcular los ganadores sin errores.
- Alcance: registro de proyectos y evaluadores, reparto, evaluación desde el celular con PIN, resultados y auditoría.

## 2. Modelo de datos · 3 min

- Mostrar `docs/diagrama_er.png`: 22 tablas en 3FN.
- Contar la normalización. En la versión original los integrantes, profesores y NRC eran texto separado por comas, y la rúbrica y las respuestas eran JSON. Ahora están en las tablas `integrantes`, `proyecto_profesores`, `cursos`, `evaluador_asignaturas`, `criterios`, `niveles` y `notas`.
- Detalle para resaltar: `evaluaciones` tiene una llave foránea compuesta a `asignaciones`, así que no puede existir una evaluación sin asignación.
- `evaluaciones.porcentaje` es un dato derivado. Se guarda para ordenar rápido y lo mantiene un trigger, nunca la aplicación.

## 3. Arquitectura y contenedores · 3 min

- Mostrar `docs/arquitectura.png` y `docker-compose.yml`.
- En la terminal:

```bash
docker compose ps                 # app (8080), db y adminer (solo 127.0.0.1)
docker network inspect geoexpo-bd_interna --format "{{range .Containers}}{{.Name}} {{end}}"
docker volume ls | findstr geoexpo
```

- Puntos clave: el cliente solo ve el puerto 8080, la app llega a la base por el nombre `db` y los scripts `sql/01…06` se cargan solos en el primer arranque. Los datos sobreviven a `docker compose down` porque están en el volumen `pgdata`.
- Adminer es un tercer contenedor de administración: solo escucha en el propio PC y el cliente web nunca pasa por él.

## 4. Funciones, procedimientos, vistas y triggers · 4 min

En Adminer (`localhost:8081` → Comando SQL), copiando de `docs/consultas_demo.sql`:

1. La consulta de funciones y procedimientos: lista los 13 y los 4.
2. `select * from ranking_general limit 5;` (vista multitabla)
3. `select es_propio(1, 1);` → true: Andrea dicta el NRC de ese proyecto.
4. La consulta de triggers, y después `insert into asignaciones (proyecto_id, evaluador_id) values (1, 1);`, que sale en rojo con el error del trigger: ni siquiera el administrador se salta la regla.

Explicar un objeto de cada tipo (la justificación de todos está en el documento):

- **Función** `enviar_evaluacion`: valida el token, la asignación y que estén las 4 notas.
- **Procedimiento** `guardar_reparto`: borra e inserta en una transacción. Si una pareja incumple una regla, no se guarda nada.
- **Vista** `resultados`: une proyectos, asignaturas, integrantes, profesores y evaluaciones.
- **Triggers**: el de auditoría registra quién cambió qué, el de validación hace cumplir las reglas del reparto y el de notas recalcula el porcentaje.

## 5. Demo en vivo de la API · 4 min

En Swagger (`/docs`):

1. **Login del comité.** `POST /api/auth/login` con el ejemplo, copiar el `token` y ponerlo en Authorize → comite.
2. **CRUD.** Mostrar los cuatro pasos en orden:
   1. `POST /api/proyectos` con el ejemplo (mesa 40). Responde 201 con los integrantes y el profesor ya unidos, porque viene de la vista.
   2. `PATCH /api/proyectos/{id}` cambiando el `titulo`.
   3. `GET /api/proyectos/{id}`.
   4. `DELETE /api/proyectos/{id}`, que responde 204.
3. **El trigger protege una regla.** `POST /api/asignaciones` con `{"proyecto_id": 1, "evaluador_id": 1}` responde **422**: «Andrea Paola Restrepo no puede evaluar a sus propios estudiantes».
4. **Transacción.** `POST /api/reparto` con `{"pares":[{"proyecto_id":6,"evaluador_id":5},{"proyecto_id":1,"evaluador_id":1}]}` responde 422 y `GET /api/asignaciones` muestra que **no cambió nada**: rollback completo.
5. **Jurado.** Ingresar en la pestaña del celular: elegir «Elena Márquez Torres», PIN `1234`, evaluar un proyecto pendiente y enviarlo.
6. **Trigger de notas y auditoría.** En Adminer, `select * from auditoria order by id desc limit 5;` muestra la evaluación recién enviada, con el porcentaje calculado y el usuario `jurado:Elena Márquez Torres`. Respaldo: `GET /api/auditoria?tabla=evaluaciones&limite=3` en Swagger.
7. **Procedimiento de resultados.** En el panel → Resultados → «Calcular top 3», o en Swagger `POST /api/resultados/finalizar`, que devuelve los 3 ganadores.
8. Cerrar mostrando el sitio público con los proyectos.

Para mostrar la base en vivo: cambiar algo en la página y recargar la consulta en Adminer: el cambio aparece, y en `auditoria` queda quién lo hizo.

Plan B si algo falla en vivo: `node herramientas/ensayo-demo.mjs` recorre todos estos pasos en la terminal y dice OK o FALLA en cada uno. Si el PC de la casa no responde, la misma demo funciona en https://geoexpo-bd.onrender.com, sin Adminer. DBeaver queda instalado en el PC como respaldo de Adminer.

## 6. Conclusiones y lecciones aprendidas · 2 min

- Poner las reglas en la base (triggers y procedimientos) garantiza que ninguna aplicación las salte. Antes vivían en JavaScript y un fallo a mitad de camino dejaba el reparto incompleto.
- Normalizar obligó a pensar en relaciones N:M que el texto ocultaba (profesores y NRC), y gracias a eso la regla «no evaluar a sus estudiantes» es exacta.
- Docker permite que cualquiera levante el sistema completo con un solo comando.
- Pendiente: publicarlo en la web y agregar pruebas automáticas.
