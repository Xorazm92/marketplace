# INBOLA web (Next standalone). API_URL ishga tushishda beriladi, build'da emas.
FROM node:22-bookworm-slim AS build
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
# Ulashish rasmlari uchun toʻliq manzil (app/layout.tsx metadataBase). docker-compose.prod.yml beradi.
ARG SITE_URL
ENV SITE_URL=$SITE_URL
# Footer'dagi telefon statik sahifalarga build paytida yoziladi.
ARG SUPPORT_PHONE
ENV SUPPORT_PHONE=$SUPPORT_PHONE
# public/ hozircha repoda yo'q (git bo'sh papkani saqlamaydi); usiz quyidagi
# `COPY --from=build /app/public` butun build'ni yiqitadi.
RUN mkdir -p public && npm run build

FROM node:22-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3000 HOSTNAME=0.0.0.0
COPY --from=build --chown=node:node /app/.next/standalone ./
COPY --from=build --chown=node:node /app/.next/static ./.next/static
COPY --from=build --chown=node:node /app/public ./public
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:3000/login').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "server.js"]
