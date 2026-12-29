# Sites do monorepo na VPS. Montado no GitHub Actions (.github/workflows/imagens-vps.yml).
# Uso: docker build -f deploy/vps/Dockerfile --build-arg APP=mypet --secret id=site_env,src=site.env .
FROM node:22-slim AS build
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1 CI=1
RUN npm install -g pnpm@10.28.0
COPY . .
ARG APP
RUN pnpm install --frozen-lockfile --filter "${APP}..."
# As paginas prontas ja saem com o catalogo do banco. As chaves entram como
# segredo so durante a montagem e nao ficam gravadas na imagem.
RUN --mount=type=secret,id=site_env,required=true \
    set -a && . /run/secrets/site_env && set +a && \
    test -n "$NEXT_PUBLIC_SUPABASE_URL" && test -n "$NEXT_PUBLIC_SUPABASE_ANON_KEY" && test -n "$SUPABASE_SERVICE_ROLE_KEY" && \
    pnpm --filter "$APP" build && \
    mkdir -p /saida && cp -a "apps/$APP/.next/standalone/." /saida/ && \
    cp -a "apps/$APP/.next/static" "/saida/apps/$APP/.next/static" && \
    if [ -d "apps/$APP/public" ]; then cp -a "apps/$APP/public" "/saida/apps/$APP/public"; fi && \
    ! grep -rqF "$SUPABASE_SERVICE_ROLE_KEY" /saida

FROM node:22-slim
WORKDIR /app
ARG APP
ENV APP=$APP NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3000 HOSTNAME=0.0.0.0
COPY --from=build --chown=node:node /saida ./
USER node
EXPOSE 3000
CMD ["sh", "-c", "exec node apps/$APP/server.js"]
