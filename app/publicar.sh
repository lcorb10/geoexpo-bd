#!/usr/bin/env bash
# Publica las tres apps en Vercel, cada una como proyecto independiente.
# Uso:  bash publicar.sh            (requiere haber hecho antes: npx vercel@63.1.2 login)
set -euo pipefail
cd "$(dirname "$0")"

VERCEL="npx --yes vercel@63.1.2"
SITIO=geoexpofisica-2026
JURADO=gx26-mesa-jm54t
COMITE=gx26-panel-6cmyk

# Direcciones finales (se incrustan en cada build)
export VITE_URL_SITIO="https://$SITIO.vercel.app"
export VITE_URL_JURADO="https://$JURADO.vercel.app"
export VITE_URL_COMITE="https://$COMITE.vercel.app"

npm run build

rm -rf publicar && mkdir -p publicar
cp -r dist/sitio  "publicar/$SITIO"
cp -r dist/jurado "publicar/$JURADO"
cp -r dist/comite "publicar/$COMITE"

# Cada app lleva solo lo suyo: nada del jurado en el sitio público ni en el comité
for d in "$SITIO" "$COMITE"; do rm -f "publicar/$d/sw-jurado.js" "publicar/$d/jurado.webmanifest"; rm -rf "publicar/$d/iconos"; done
if grep -rqiE "jurado|$JURADO|evaluador" "publicar/$SITIO"; then echo "ALTO: el sitio público menciona al jurado"; exit 1; fi

SEG='{"key":"X-Content-Type-Options","value":"nosniff"},{"key":"Referrer-Policy","value":"strict-origin-when-cross-origin"},{"key":"X-Frame-Options","value":"DENY"},{"key":"Permissions-Policy","value":"camera=(), microphone=(), geolocation=()"}'
NOINDEX='{"key":"X-Robots-Tag","value":"noindex, nofollow, noarchive"}'
echo "{\"headers\":[{\"source\":\"/(.*)\",\"headers\":[$SEG]}]}" > "publicar/$SITIO/vercel.json"
echo "{\"headers\":[{\"source\":\"/(.*)\",\"headers\":[$SEG,$NOINDEX]},{\"source\":\"/sw-jurado.js\",\"headers\":[{\"key\":\"Cache-Control\",\"value\":\"no-cache\"}]}]}" > "publicar/$JURADO/vercel.json"
echo "{\"headers\":[{\"source\":\"/(.*)\",\"headers\":[$SEG,$NOINDEX]}]}" > "publicar/$COMITE/vercel.json"
printf 'User-agent: *\nDisallow: /\n' | tee "publicar/$JURADO/robots.txt" > "publicar/$COMITE/robots.txt"

if [ "${SOLO_PREPARAR:-}" = 1 ]; then echo "Preparado en ./publicar (sin publicar)"; exit 0; fi
for d in "$SITIO" "$JURADO" "$COMITE"; do
  echo "── Publicando $d"
  (cd "publicar/$d" && $VERCEL deploy --prod --yes)
done
echo "Listo:"; echo "  Sitio:  $VITE_URL_SITIO"; echo "  Jurado: $VITE_URL_JURADO"; echo "  Comité: $VITE_URL_COMITE"
