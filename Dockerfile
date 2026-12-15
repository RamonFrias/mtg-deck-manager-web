# Imagem do web: build com Node e só os arquivos estáticos servidos por um Caddy sem privilégios.
# Atrás do proxy reverso do deploy (guia no README da API, ADR 0011 de lá), que cuida de HTTPS, compressão e
# cabeçalhos de segurança. Aqui ficam só o fallback de SPA e o cache.
#   docker build -t mtgdecks-web .

# ---- build ---------------------------------------------------------------------------------------
# slim (glibc) e não alpine: o TypeScript 7, o oxlint e o Vite usam binários nativos por plataforma.
FROM node:24-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

# ---- estáticos -----------------------------------------------------------------------------------
FROM caddy:2-alpine AS web
# Usuário sem privilégios; /data e /config são onde o Caddy grava o próprio estado.
RUN addgroup -S web && adduser -S -G web -H web \
    && chown -R web:web /data /config
COPY Caddyfile /etc/caddy/Caddyfile
COPY --from=build /app/dist /srv
USER web
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s CMD wget -q --spider http://127.0.0.1:8080/ || exit 1
