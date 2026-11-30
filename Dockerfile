# syntax=docker/dockerfile:1
#
# Single-image build for the whole Aquarium Store stack:
#   * RabbitMQ 4.4 (broker + management UI)
#   * Spring Boot backend (Java 21)
#   * Next.js frontend (Node 22, standalone server)
#
# The build context is this frontend repo; the backend repo (DACN) is passed
# as the named build context `backend`, so the two repos can live anywhere.
#
# Easiest: from this folder run `docker compose up --build` (see
# docker-compose.yml, which sets the backend path).
#
# Manual build and run, from this folder:
#   docker buildx build --build-context backend=../../be-DACN/DACN -t aquarium-store --load .
#   docker run --rm -p 3000:3000 -p 8080:8080 -p 15672:15672 aquarium-store
#
# Notes:
#   * PostgreSQL and Redis are external services; their connection settings
#     come from the backend's .env (baked in as the default, mount a
#     replacement at /app/backend/.env to override).
#   * NEXT_PUBLIC_* values are compiled into the frontend bundle, so change
#     the build args below (or pass --build-arg) if the public URLs differ.

############################  Backend build  ############################
FROM maven:3.9-eclipse-temurin-21 AS backend-build
WORKDIR /build/DACN
COPY --from=backend pom.xml ./
COPY --from=backend src ./src
RUN mvn -B -ntp -DskipTests package

############################  Frontend build  ############################
FROM node:22-bookworm-slim AS frontend-build
WORKDIR /build/fe-dacn
ENV NEXT_TELEMETRY_DISABLED=1

COPY package.json package-lock.json ./
RUN npm ci

COPY . ./

# Public values baked into the browser bundle (same defaults as fe-dacn/.env.local).
ARG NEXT_PUBLIC_SITE_URL=http://localhost:3000
ARG NEXT_PUBLIC_API_BASE_URL=http://localhost:8080/api/v1
ARG NEXT_PUBLIC_GOOGLE_CLIENT_ID=1034418225520-ms2fofhcgqvdg8b2k1msl9p5it141ru7.apps.googleusercontent.com
ARG NEXT_PUBLIC_SUPABASE_URL=https://wdnewfdxkzbnarkvpqnm.supabase.co
ARG NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_DN_LW01oZGnIrC9KtzYjBw_tVMwCmuB
ENV NEXT_PUBLIC_SITE_URL=$NEXT_PUBLIC_SITE_URL \
    NEXT_PUBLIC_API_BASE_URL=$NEXT_PUBLIC_API_BASE_URL \
    NEXT_PUBLIC_GOOGLE_CLIENT_ID=$NEXT_PUBLIC_GOOGLE_CLIENT_ID \
    NEXT_PUBLIC_SUPABASE_URL=$NEXT_PUBLIC_SUPABASE_URL \
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=$NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY

RUN npm run build

############################  Runtime image  ############################
FROM rabbitmq:4.4-management

# Run as root so supervisord can own all three services; the RabbitMQ program
# drops to the `rabbitmq` user via the image entrypoint.
USER root

RUN apt-get update \
 && apt-get install -y --no-install-recommends supervisor curl ca-certificates \
 && rm -rf /var/lib/apt/lists/*

# Java 21 (from the same Ubuntu 26.04 base as this image) and Node.js.
COPY --from=eclipse-temurin:21-jre /opt/java/openjdk /opt/java/openjdk
COPY --from=node:22-bookworm-slim /usr/local/bin/node /usr/local/bin/node
ENV JAVA_HOME=/opt/java/openjdk
ENV PATH="$JAVA_HOME/bin:$PATH"

# ---- Backend ----
RUN mkdir -p /app/backend
COPY --from=backend-build /build/DACN/target/dacn-0.0.1-SNAPSHOT.jar /app/backend/app.jar
# dotenv-java reads .env from the process working directory.
COPY --from=backend .env /app/backend/.env

# ---- Frontend (Next.js standalone) ----
RUN mkdir -p /app/frontend
COPY --from=frontend-build /build/fe-dacn/.next/standalone/ /app/frontend/
COPY --from=frontend-build /build/fe-dacn/.next/static /app/frontend/.next/static
COPY --from=frontend-build /build/fe-dacn/public /app/frontend/public

# ---- Process supervision ----
COPY docker/supervisord.conf /etc/supervisor/conf.d/dacn.conf
COPY docker/wait-for-rabbitmq.sh /app/wait-for-rabbitmq.sh
RUN chmod +x /app/wait-for-rabbitmq.sh

# RabbitMQ 4.4 creates this user on first boot (fresh /var/lib/rabbitmq).
ENV RABBITMQ_DEFAULT_USER=dacn \
    RABBITMQ_DEFAULT_PASS=dacn-dev \
    RABBITMQ_DEFAULT_USER_TAGS=administrator

WORKDIR /app

# Frontend, backend API, AMQP, management UI
EXPOSE 3000 8080 5672 15672

CMD ["supervisord", "-c", "/etc/supervisor/conf.d/dacn.conf", "-n"]
