FROM node:20-alpine
RUN corepack enable pnpm

WORKDIR /app
COPY pnpm-workspace.yaml package.json pnpm-lock.yaml* ./
COPY packages/db/package.json ./packages/db/
COPY apps/mcp-server/package.json ./apps/mcp-server/

RUN pnpm install --frozen-lockfile

COPY packages/db ./packages/db
COPY apps/mcp-server ./apps/mcp-server
COPY tsconfig.base.json ./

RUN pnpm --filter @mirmis/db build
RUN pnpm --filter @mirmis/mcp-server build

EXPOSE 3001
CMD ["node", "apps/mcp-server/dist/index.js"]
