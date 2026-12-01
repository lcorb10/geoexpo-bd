# Geo-ExpoFísica 2026 · tres apps, una base de datos

| App | Carpeta | Local | Para quién |
|---|---|---|---|
| Sitio público | `sitio/` | http://localhost:5173 | Visitantes y participantes («Encuentra tu mesa») |
| App del jurado | `jurado/` | http://localhost:5174 | Los evaluadores (nombre + PIN) |
| Panel del comité | `comite/` | http://localhost:5175 | Organizadores (correo + contraseña, lista blanca) |

Las tres se publican por separado, cada una con su propio dominio. Si el sitio público recibe mucho tráfico, no afecta al jurado. Comparten `shared/` (estilos, cliente de Supabase), `public/` (logos e imágenes) y la base de datos.

## Arrancar
```bash
npm install
npm run dev:sitio     # o dev:jurado / dev:comite
npm run build         # genera dist/sitio, dist/jurado y dist/comite
```

## Base de datos (Supabase → SQL Editor, en este orden)
1. `supabase/schema.sql`: tablas, seguridad y funciones del jurado.
2. `supabase/002_comite.sql`: lista blanca del comité. **Antes de correrlo, pon los correos reales del comité.**
3. Opcional: `supabase/prueba.sql`, con datos de prueba (al final trae las líneas para borrarlos).

## Cuentas del comité
Ve a Supabase → **Authentication → Users → Add user → Create new user**: correo y contraseña, con *Auto Confirm User* marcado.
El correo debe estar en la tabla `comite`. Recomendado: en **Authentication → Sign In / Providers**, desactiva *Allow new users to sign up*.

## `.env`
`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` (la clave **publicable**, nunca la secreta) y `VITE_URL_SITIO / JURADO / COMITE` (en producción, los dominios reales).

## Publicar (automático)
El repositorio `lcorb10/geoexpo-2026` está conectado a Vercel (equipo «geo-expo»). **Cada `git push` a `main` publica las tres apps solas**:

| Proyecto Vercel | Carpeta raíz | Dirección |
|---|---|---|
| `geoexpofisica-2026` | `app/sitio` | https://geoexpofisica-2026.vercel.app |
| `gx26-mesa-jm54t` | `app/jurado` | https://gx26-mesa-jm54t.vercel.app |
| `gx26-panel-6cmyk` | `app/comite` | https://gx26-panel-6cmyk.vercel.app |

Cada carpeta tiene su `vercel.json` (cabeceras de seguridad y `noindex` para jurado y comité) y se construye con `node construir.mjs <app>`. Los valores de producción están en `.env.production`, que solo lleva la clave publicable. Las ramas distintas de `main` generan vistas previas, que no tocan producción.
`publicar.sh` queda como respaldo manual.
