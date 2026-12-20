# Local web and Android backend configuration

The web and Android clients have explicit NestJS API entry points, Compose commands, host ports, and URL prefixes. `src/main.web.ts` and `src/main.mobile.ts` configure their own HTTP surface; transport/bootstrap code is split while domain services, persistence, and business modules stay shared so rules cannot drift between clients. The web instance alone enables browser CORS, Swagger, auth bridge access, and scheduled/background workers.

| Client/service | Local address | Configuration |
| --- | --- | --- |
| Web UI and Better Auth | `http://localhost:3001` | `BETTER_AUTH_URL` |
| Web server to NestJS API | `http://api-web:3000/api/v1` inside Compose | `WEB_API_INTERNAL_URL` |
| Web NestJS API | Host port `3000`, prefix `/api/v1` | `src/main.web.ts`, `API_SURFACE=web`, `JWT_ACCESS_SECRET`, `AUTH_BRIDGE_SECRET` |
| Android emulator to mobile NestJS API | `http://10.0.2.2:3002/api/v1/mobile/` | `MOBILE_API_BASE_URL` |
| Mobile NestJS API | Host port `3002`, prefix `/api/v1/mobile` | `src/main.mobile.ts`, `API_SURFACE=mobile`, `JWT_ACCESS_SECRET`; background workers disabled |
| Android emulator to Better Auth | `http://10.0.2.2:3001/api/auth/` | `MOBILE_AUTH_BASE_URL` |
| Android auth request Origin | `http://localhost:3001` | `MOBILE_AUTH_ORIGIN` |

`10.0.2.2` is the Android emulator's route to the development host. For a physical Android device, set the two `MOBILE_*_BASE_URL` values to the computer's LAN IP and keep `MOBILE_AUTH_ORIGIN` on a trusted web origin. Do not use these HTTP addresses for a public release; use HTTPS endpoints.

## Start local services

1. Start Docker Desktop.
2. From the repository root run `docker compose up -d --build postgres redis minio mailpit api-web api-mobile` to start just backend and its dependencies. This deliberately leaves the Next.js `web` service stopped.
3. Check service state with `docker compose ps` and logs with `docker compose logs -f api-web api-mobile`.
4. Build and run Android with `gradlew :app:installDebug` in `mobile/`.

Compose runs the Web NestJS API on host port 3000, the mobile NestJS API on 3002, PostgreSQL on 5432, Redis on 6379, object storage on 9000, and Mailpit on 8025. The Next.js UI on port 3001 is an optional separate service. API containers are capped at 512 MiB/1 CPU each; Postgres at 768 MiB/1 CPU; Redis at 128 MiB/0.25 CPU; RustFS at 512 MiB/0.75 CPU; Mailpit at 128 MiB/0.25 CPU. Both APIs use the same JWT signing secret and database. Only the Web API runs the email outbox dispatcher and account closure processor, preventing duplicate background processing. The Android app reads its platform-specific URLs and the public Google Web Client ID from the ignored root `.env`, Gradle properties, or Android `local.properties` in that order. The Google client secret and auth bridge secret are never packaged in the APK; the mobile API does not receive the auth bridge secret.

## Email code delivery

The default Compose development SMTP host is Mailpit. It captures OTP messages locally; view them at `http://localhost:8025`. It does not deliver messages to a real Gmail inbox. For real Gmail delivery, configure the ignored root `.env` with `SMTP_HOST=smtp.gmail.com`, `SMTP_PORT=587`, `SMTP_USER` as the Gmail address, `SMTP_PASSWORD` as a Google App Password, and `MAIL_FROM` as an authorized sender. Keep that App Password out of source control and do not put it in the Android project.

The web auth server calls the NestJS auth bridge for OTP delivery and session exchange. `AUTH_BRIDGE_SECRET` must match between API and web. `BETTER_AUTH_SECRET`, `JWT_ACCESS_SECRET`, and the Google OAuth client pair are server-side settings. In development, the web auth security helper trusts `http://localhost:3001` automatically; production origins must be configured explicitly with HTTPS. Android configuration precedence is Gradle property, environment variable, Android `local.properties`, root `.env`, then the emulator defaults shown above.
