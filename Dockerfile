# Stage 1: Build the React frontend with Vite
FROM node:20-alpine AS client-build
WORKDIR /app/client

COPY client/package*.json ./
RUN npm ci

COPY client/ ./
RUN npm run build

# Stage 2: Production Express server serving API + built frontend
FROM node:20-alpine AS production
WORKDIR /app/server

ENV NODE_ENV=production
ENV PORT=5000

COPY server/package*.json ./
RUN npm ci --omit=dev

COPY server/ ./
COPY --from=client-build /app/client/dist ./public

RUN mkdir -p uploads

EXPOSE 5000

CMD ["node", "server.js"]
