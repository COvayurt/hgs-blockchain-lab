FROM node:24.22.3-bookworm-slim@sha256:221646a62126710eec41d5acdb3e220ce1f16fa0a5ae223ebe339853a78b4824 AS build
WORKDIR /workspace
COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/package.json
COPY apps/web/package.json apps/web/package.json
COPY blockchain/package.json blockchain/package.json
RUN npm ci --ignore-scripts --no-fund
COPY apps/web apps/web
COPY apps/api/src/types.ts apps/api/src/types.ts
RUN npm run build -w apps/web

FROM nginx/nginx-unprivileged:1.30.8-alpine@sha256:c26a4969100104930c4da225ae4684adb02d4b5753c97366ea8b5c92b4ba297a
USER root
RUN apk add --no-cache iptables=1.8.13-r0 setpriv=2.42.3-r1 \
      libmnl=1.0.5-r2 libnftnl=1.3.1-r0 libxtables=1.8.13-r0 \
      libcap-ng=0.8.5-r2 libeconf=0.8.3-r0 \
    && /bin/setpriv --help | grep -q -- '--bounding-set' \
    && mkdir -p /etc/hgs \
    && sed -i 's#include /etc/nginx/conf.d/\*.conf;#include /tmp/hgs-server.conf;#' /etc/nginx/nginx.conf \
    && sed -i 's#error_log .*;#error_log stderr notice;#; s#access_log .*;#access_log off;#' /etc/nginx/nginx.conf \
    && apk list --installed > /etc/hgs/runtime-packages.txt
COPY infrastructure/docker/nginx.conf /etc/hgs/server.conf.template
COPY --chmod=0555 infrastructure/docker/web-entrypoint.sh /usr/local/bin/hgs-web-entrypoint
COPY --from=build /workspace/apps/web/dist /usr/share/nginx/html
ARG LAB_SOURCE_SHA=unverified
LABEL org.hgs.source-sha=$LAB_SOURCE_SHA
ENTRYPOINT ["/usr/local/bin/hgs-web-entrypoint"]
EXPOSE 8080
