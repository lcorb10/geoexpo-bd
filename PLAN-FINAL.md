# Plan · Proyecto Final de Bases de Datos

Entrega: **miércoles 2 de diciembre de 2026, en la tarde**. Universidad del Norte.

Equipo, por apellido: Valerie Angulo, Sahory Blanco, Sebastián Corbacho, Juan Díaz, Mateo Gómez, Cristian Viloria.

## Decisiones tomadas (1 de diciembre)
- Proyecto nuevo, separado de la feria: no se usa la Supabase ni el Vercel de GeoExpo. Todo corre **local en Docker**.
  Se sube a la web solo al final, cuando todo funcione en local, para no gastar despliegues gratis.
- Motor: **solo PostgreSQL** (sin NoSQL).
- API: **Node + Express** con `pg`, documentada con **Swagger** en `/docs`.
- Las **3 apps** (sitio, jurado y comité) usan la API propia en vez de Supabase y se sirven desde el contenedor de la app.
- Login del comité propio: contraseña con hash bcrypt en la BD y token JWT en la API. Jurado: PIN como en la feria.
- Fotos de proyectos: se suben a la API y se guardan en un volumen de Docker. La BD guarda solo la ruta.
- Regla de ganadores (`finalizar_resultados`): **top 3 general** por promedio de porcentaje; un empate se rompe por el número de «destacar».
- Seed **ficticio**: sin nombres ni correos reales.
- Entregables de esta tanda: diagrama ER, diccionario de datos, documento Word de máximo 5 páginas en blanco y negro
  (con el estilo del informe de Redes) y guion de la demo. Las diapositivas las hace el grupo.

## Estado (1 de diciembre, madrugada)
| Fase | Estado |
|---|---|
| 1. Modelo 3FN y diagrama ER | Listo: 22 tablas, `docs/diagrama_er.png` (generado desde la base con Graphviz) |
| 2. SQL 01–06 | Listo y probado en PostgreSQL 17 |
| 3. API Express + Swagger | Listo: CRUD de todo, jurado, reparto, resultados, fotos, auditoría |
| 4. docker-compose | Listo: app + db, red interna, volúmenes `pgdata` y `fotos`; probada la persistencia |
| 5. Las 3 apps contra la API | Listo, probado en Chrome sin errores de consola |
| 6. Documento, diccionario, guion | Listo: `docs/Documento_GeoExpo_BD.docx` (5 páginas con portada), `docs/diccionario_datos.md`, `docs/guion_demo.md` |
| 7. Publicar en la web | Listo: geoexpo-bd.onrender.com |
| 8. Diapositivas | Listo: 13 diapositivas en pptx y PDF |

## Pendiente
- [ ] Nombre del docente y userid de cada integrante en la portada (si el profesor lo pide).
- [x] Diapositivas: docs/Presentacion_GeoExpo_BD.pptx (13, con notas del orador) y su PDF.
- [x] Ensayo de la demo: herramientas/ensayo-demo.mjs, 8 pasos OK en local y en Render.
- [ ] Repartir Persona 1 a 6 entre los integrantes y ensayar en voz alta con el guion en PDF.
- [x] Publicado en https://geoexpo-bd.onrender.com

## Regenerar los documentos
```bash
docker compose exec -T db psql -U geoexpo -d geoexpo -tA -F"|" -f - < docs/catalogo.sql > columnas.txt
python docs/generar_diccionario.py columnas.txt          # docs/diccionario_datos.md
python docs/generar_er.py columnas.txt                   # docs/diagrama_er.dot → dot -Tpng (Graphviz)
python docs/generar_documento.py docs/logo_uninorte.png columnas.txt   # docs/Documento_GeoExpo_BD.docx (requiere python-docx)
```
