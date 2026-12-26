FROM node:24.22.3-bookworm-slim@sha256:221646a62126710eec41d5acdb3e220ce1f16fa0a5ae223ebe339853a78b4824 AS build
WORKDIR /workspace
COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/package.json
COPY apps/web/package.json apps/web/package.json
COPY blockchain/package.json blockchain/package.json
RUN npm ci --ignore-scripts --no-fund
COPY apps/api apps/api
COPY blockchain/contracts blockchain/contracts
COPY blockchain/hardhat.config.ts blockchain/hardhat.config.ts
COPY scripts/export-contract.mjs scripts/export-contract.mjs
RUN npm run build -w blockchain
RUN node scripts/export-contract.mjs
RUN npm run build -w apps/api

FROM node:24.22.3-bookworm-slim@sha256:221646a62126710eec41d5acdb3e220ce1f16fa0a5ae223ebe339853a78b4824 AS production-deps
WORKDIR /workspace
COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/package.json
COPY apps/web/package.json apps/web/package.json
COPY blockchain/package.json blockchain/package.json
RUN npm ci --ignore-scripts --omit=dev --workspace=@hgs/api --include-workspace-root --no-fund

FROM node:24.22.3-bookworm-slim@sha256:221646a62126710eec41d5acdb3e220ce1f16fa0a5ae223ebe339853a78b4824
ARG LAB_SOURCE_SHA=unverified
LABEL org.hgs.source-sha=$LAB_SOURCE_SHA
WORKDIR /workspace
COPY --from=production-deps /workspace/node_modules ./node_modules
COPY --from=build /workspace/apps/api/dist ./apps/api/dist
COPY package.json ./
COPY apps/api/package.json apps/api/package.json
COPY infrastructure/demo.json infrastructure/demo.json
COPY --from=build /workspace/infrastructure/.generated/contract-source.json ./infrastructure/.generated/contract-source.json
COPY --from=build /workspace/infrastructure/.generated/contract-source-v2.json ./infrastructure/.generated/contract-source-v2.json
USER node
CMD ["node", "apps/api/dist/index.js"]
