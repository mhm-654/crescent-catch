# Build from the repository root:  docker build -f apps/api/Dockerfile -t crescent-api .
FROM node:22-slim
WORKDIR /app
COPY package.json package-lock.json ./
COPY packages/crescent-core/package.json packages/crescent-core/
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
RUN npm ci --omit=dev --workspace @crescent/api --include-workspace-root=false
COPY packages/crescent-core packages/crescent-core
COPY apps/api apps/api
ENV NODE_ENV=production PORT=8080 HOST=0.0.0.0
EXPOSE 8080
CMD ["npm", "start", "-w", "@crescent/api"]
