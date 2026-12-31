# syntax=docker/dockerfile:1
#
# Website-Image, siehe docs/DEPLOYMENT.md. Die Adresse der Schnittstelle wird
# beim Bauen fest eingebaut, auch in die Content-Security-Policy. Eine andere
# Adresse braucht deshalb ein neues Image:
#   docker build --build-arg PUBLIC_API_BASE=https://api.example.org .
# Die Betreiberangaben (OPERATOR_*) kommen erst beim Start dazu.

ARG NODE_IMAGE=node:24-bookworm-slim

FROM ${NODE_IMAGE} AS build
WORKDIR /app
# CI=true: pnpm darf node_modules ohne Rueckfrage neu aufbauen.
ENV CI=true
RUN corepack enable
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc ./
RUN pnpm install --frozen-lockfile
COPY . .
ARG PUBLIC_API_BASE
RUN pnpm build && pnpm install --prod --frozen-lockfile

FROM ${NODE_IMAGE}
WORKDIR /app
ENV NODE_ENV=production PORT=3000
COPY --from=build /app/package.json /app/server.js ./
COPY --from=build /app/server ./server
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/build ./build
USER node
EXPOSE 3000
# Prueft eine statische Datei statt einer Seite: Seiten antworten im
# Wartungsmodus absichtlich mit 503.
HEALTHCHECK --interval=15s --timeout=5s --start-period=20s --retries=4 \
  CMD ["node", "-e", "fetch(`http://127.0.0.1:${process.env.PORT}/favicon.ico`).then((r) => process.exit(r.ok ? 0 : 1), () => process.exit(1))"]
CMD ["node", "server.js"]
