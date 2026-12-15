# syntax=docker/dockerfile:1

# Local development image. The app is bind-mounted at runtime so edits on the
# host trigger Next.js hot reload; node_modules and .next live in named volumes
# so macOS doesn't have to sync them.
FROM node:22-bookworm-slim AS base
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1

FROM base AS deps
COPY package.json package-lock.json ./
RUN npm ci
# Record the lockfile hash so the runtime `deps` service can tell whether the
# shared node_modules volume matches this image.
RUN node -e "const c=require('node:crypto');const f=require('node:fs');process.stdout.write(c.createHash('sha256').update(f.readFileSync('package-lock.json')).digest('hex'))" > node_modules/.yow-package-lock.sha256

FROM base AS dev
ENV NODE_ENV=development
COPY --from=deps /app/node_modules ./node_modules
COPY . .
EXPOSE 3000
CMD ["npm", "run", "dev"]
