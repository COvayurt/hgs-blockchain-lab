FROM node:24.22.3-bookworm-slim@sha256:221646a62126710eec41d5acdb3e220ce1f16fa0a5ae223ebe339853a78b4824
WORKDIR /workspace
COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/package.json
COPY apps/web/package.json apps/web/package.json
COPY blockchain/package.json blockchain/package.json
RUN npm ci --ignore-scripts --no-fund
COPY . .
RUN npm run build -w blockchain
RUN node scripts/export-contract.mjs
RUN npm run build -w apps/api
ARG LAB_SOURCE_SHA=unverified
LABEL org.hgs.source-sha=$LAB_SOURCE_SHA
USER node
