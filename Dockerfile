FROM maven:3.9.9-eclipse-temurin-21 AS build
WORKDIR /build
COPY backend/pom.xml .
RUN mvn -B -ntp dependency:go-offline
COPY backend/src/main/ src/main/
RUN mvn -B -ntp -DskipTests package

FROM eclipse-temurin:21.0.7_6-jre-jammy
WORKDIR /app
COPY --from=build /build/target/mvp-*.jar app.jar
USER 10001
EXPOSE 8080
ENTRYPOINT ["java","-jar","app.jar"]
