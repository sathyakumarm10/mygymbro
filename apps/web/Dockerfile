FROM node:22-alpine

WORKDIR /app

# Copy npm workspace manifests so npm ci can resolve the lock file.
# Build context is the repository root (see docker-compose.yml).
COPY package.json package-lock.json ./
COPY apps/web/package.json apps/web/package.json
COPY apps/api/package.json apps/api/package.json

# Install all workspace dependencies from the lock file.
RUN npm ci

# Copy the web application source.
COPY apps/web apps/web

WORKDIR /app/apps/web

# Build the Vite application so TypeScript errors surface at build time.
RUN npm run build

# Run Vite's dev server (with HMR) as a non-root user.
RUN addgroup -S nodejs && adduser -S nodejs -G nodejs \
    && chown -R nodejs:nodejs /app
USER nodejs

EXPOSE 5173

CMD ["npm", "run", "dev", "--", "--host", "0.0.0.0"]