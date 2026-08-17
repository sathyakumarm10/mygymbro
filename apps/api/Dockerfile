FROM node:22-alpine

WORKDIR /app

# Copy npm workspace manifests so npm ci can resolve the lock file.
# Build context is the repository root (see docker-compose.yml).
COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/package.json
COPY apps/web/package.json apps/web/package.json

# Install all workspace dependencies from the lock file.
RUN npm ci

# Copy the API source.
COPY apps/api apps/api

WORKDIR /app/apps/api

# Prisma needs the schema before generate runs.
ARG DATABASE_URL
ENV DATABASE_URL=${DATABASE_URL}
RUN npx prisma generate

# Compile TypeScript to dist/.
RUN npm run build

# Run the Express API as a non-root user.
RUN addgroup -S nodejs && adduser -S nodejs -G nodejs \
    && chown -R nodejs:nodejs /app
USER nodejs

EXPOSE 5000

# Runtime environment variables (PORT, OPENROUTER_API_KEY, etc.) are supplied
# through docker-compose.yml and never baked into this image.
CMD ["npm", "start"]