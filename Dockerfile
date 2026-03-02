# Flexit Dashboard — production image
FROM node:22-alpine

WORKDIR /app

# Install dependencies (use lockfile for reproducible builds)
COPY package.json package-lock.json ./
RUN npm ci --omit=dev

# Application code
COPY server.js ./
COPY public ./public

# Run as non-root
RUN addgroup -g 1001 -S app && adduser -u 1001 -S app -G app
USER app

EXPOSE 3000
ENV NODE_ENV=production
ENV PORT=3000

CMD ["node", "server.js"]
