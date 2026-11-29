# ==============================================================================
# SaansSaathi Backend Multi-Stage Dockerfile
# Java 17 + Spring Boot 3 + SQLite / MySQL Support
# ==============================================================================

# Stage 1: Build JAR using Maven & Eclipse Temurin 17
FROM eclipse-temurin:17-jdk-alpine AS build
WORKDIR /app

COPY pom.xml .
RUN apk add --no-cache maven && \
    mvn dependency:go-offline -B || true

COPY src ./src
RUN mvn clean package -DskipTests

# Stage 2: Minimal Production JRE Runtime
FROM eclipse-temurin:17-jre-alpine
WORKDIR /app

RUN apk add --no-cache curl && \
    mkdir -p /data && \
    chmod 777 /data

COPY --from=build /app/target/*.jar app.jar

VOLUME /data
EXPOSE 8080

ENV PORT=8080 \
    SPRING_PROFILES_ACTIVE=prod \
    DB_URL="jdbc:sqlite:/data/saanssaathi.db"

HEALTHCHECK --interval=30s --timeout=10s --start-period=60s --retries=3 \
  CMD sh -c 'curl -f "http://localhost:${PORT:-8080}/api/health" || exit 1'

ENTRYPOINT ["sh", "-c", "exec java -Dserver.port=${PORT:-8080} -Dspring.profiles.active=${SPRING_PROFILES_ACTIVE:-prod} -XX:MaxRAMPercentage=75 -XX:+UseContainerSupport -Djava.security.egd=file:/dev/./urandom -jar app.jar"]
