# Contenedor de aplicación: API REST (Express) + las tres apps web compiladas.
# Se construye desde la raíz del repositorio (ver docker-compose.yml: context: .).

# ── Etapa 1: compilar las apps web (React + Vite) ──
FROM node:22-alpine AS web
WORKDIR /web
COPY web/package.json web/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY web/ ./
RUN npm run build

# ── Etapa 2: imagen final, solo dependencias de producción ──
FROM node:22-alpine
WORKDIR /srv
ENV NODE_ENV=production
COPY app/package.json app/package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund
COPY app/src ./src
# Scripts SQL: solo se usan si INICIALIZAR_BD=true (bases administradas sin scripts de arranque)
COPY sql ./sql
COPY --from=web /web/dist ./web
# Carpeta del volumen de fotos, con permisos para el usuario sin privilegios
RUN mkdir -p /datos/fotos && chown -R node:node /datos
USER node
EXPOSE 3000
HEALTHCHECK --interval=15s --timeout=3s --start-period=20s CMD wget -qO- http://localhost:3000/api/salud || exit 1
CMD ["node", "src/index.js"]
