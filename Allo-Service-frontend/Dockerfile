# ─────────────────────────────────────────────────────────────
# React frontend — build with Vite, then serve via nginx
# ─────────────────────────────────────────────────────────────

# ---- Stage 1: build the static bundle ----
FROM node:22-alpine AS dependencies
WORKDIR /app

# Trust any local TLS-intercepting proxy CA (corporate proxy / antivirus such as
# Avast) so npm can reach the registry over HTTPS while building. Bundling avoids
# a hard dependency on the file existing — it's empty (a no-op) on a normal
# network where certs/ only contains the .gitkeep placeholder.
COPY certs/ /tmp/extra-certs/
RUN cat /tmp/extra-certs/*.crt > /tmp/extra-certs/bundle.pem 2>/dev/null || true
ENV NODE_EXTRA_CA_CERTS=/tmp/extra-certs/bundle.pem

COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

FROM dependencies AS build
COPY . .

RUN npm run build

FROM dependencies AS dev
COPY . .
EXPOSE 80
CMD ["npm", "run", "dev"]

# ---- Stage 2: serve with nginx ----
FROM nginx:alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
