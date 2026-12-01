# Plan · Proyecto Final de Bases de Datos

Entrega: **miércoles 2 de diciembre de 2026, en la tarde**. Universidad del Norte.

Equipo, por apellido: Valerie Angulo, Sahory Blanco, Sebastián Corbacho, Juan Díaz, Cristian Viloria.

## Decisiones tomadas (1 de diciembre)
- Proyecto nuevo, separado de la feria: no se usa la Supabase ni el Vercel de GeoExpo. Todo corre **local en Docker**.
  Se sube a la web solo al final, cuando todo funcione en local, para no gastar despliegues gratis. **Pendiente: decidir dónde publicarlo.**
- Motor: **solo PostgreSQL** (sin NoSQL).
- API: **Node + Express** con `pg`, documentada con **Swagger** en `/docs`.
- Las **3 apps** (sitio, jurado y comité) usan la API propia en vez de Supabase y se sirven desde el contenedor de la app.
- Login del comité propio: contraseña con hash bcrypt en la BD y token JWT en la API. Jurado: PIN como en la feria.
- Fotos de proyectos: se suben a la API y se guardan en un volumen de Docker. La BD guarda solo la ruta.
- Regla de ganadores (`finalizar_resultados`): **top 3 general** por promedio de porcentaje; un empate se rompe por el número de «destacar».
- Seed **ficticio**: sin nombres ni correos reales.
- Entregables de esta tanda: diagrama ER, diccionario de datos, documento Word de máximo 5 páginas en blanco y negro
  (con el estilo del informe de Redes) y guion de la demo. Las diapositivas las hace el grupo.

## Fases
1. Modelo normalizado (3FN) y diagrama ER → `docs/`
2. `sql/01_schema.sql` … `sql/06_seed.sql`
3. API Express + Swagger → `app/` (contenedor de la app)
4. `docker-compose.yml`: servicios `app` y `db`, red interna, volúmenes `pgdata` y `fotos`
5. Las 3 apps React contra la API
6. Documento Word, guion de la demo y README
7. Publicar en la web (después de terminar en local)
