# Tìm Việc Làm

Nền tảng demo tìm việc và phát triển năng lực, kết hợp tuyển dụng truyền thống kiểu TopCV với marketplace freelance kiểu Upwork. Hệ thống giữ backend NestJS hiện có, bổ sung web Next.js và các luồng ứng tuyển, quản lý hồ sơ, AI, thanh toán sandbox và admin.

## Stack

- Next.js App Router, React, TypeScript, Tailwind CSS và next-intl (tiếng Việt/Anh).
- NestJS 11, TypeScript, REST API `/api/v1`, Swagger `/docs`.
- PostgreSQL 17 + Prisma 6; Redis 7 + BullMQ cho email nền và transactional outbox.
- Better Auth Google và email OTP cho web; API phát access/refresh token HttpOnly qua BFF và giữ RBAC theo quan hệ nghiệp vụ.
- Socket.IO cho chat; RustFS cung cấp S3-compatible storage local cho CV; Mailpit cho email local.
- DeepSeek là tùy chọn cho Navi trên Mobile API qua `DEEPSEEK_API_KEY`; khóa không được đưa vào Android hoặc API web.
- VND mặc định cho tin tuyển dụng; tin freelance mới và escrow freelance dùng USD. Ví/escrow nội bộ là mô phỏng; Stripe milestone checkout chỉ chạy test mode, dùng USD và không thu tiền thật.
- Jest/Supertest cho API, Playwright được dành cho E2E, GitHub Actions cho lint/build.

## Chạy nhanh trên Windows

Yêu cầu: Node.js 22+, pnpm, Docker Desktop đang chạy.

```powershell
Copy-Item .env.example .env
pnpm install
docker compose up -d --build postgres redis minio mailpit api-web api-mobile
```

Web API: <http://localhost:3000/api/v1>, Mobile API: <http://localhost:3002/api/v1/mobile>, Swagger (Web API only): <http://localhost:3000/docs>, Mailpit: <http://localhost:8025>, RustFS console: <http://localhost:9001>. Frontend web không tự khởi chạy; bật riêng bằng `docker compose up -d web` nếu cần. Compose chờ PostgreSQL healthy, chạy one-shot service `migrate`, rồi mới khởi động hai API. Demo seed là thao tác riêng: `docker compose --profile setup run --rm init-data`.

Muốn dùng trợ lý **Navi** trên Android với DeepSeek, điền `DEEPSEEK_API_KEY` trong `.env` rồi tạo lại service `api-mobile`. Docker Compose chỉ truyền các biến AI vào Mobile API. Không đưa khóa vào Android APK hoặc source control. Stripe checkout chỉ hoạt động khi cấu hình `STRIPE_SECRET_KEY=sk_test_...` và `STRIPE_WEBHOOK_SECRET`; dùng Stripe CLI để chuyển webhook về `localhost:3000/api/v1/payments/stripe/webhook`. Top-up giả chỉ bật trong Compose demo (`DEMO_TOP_UP_ENABLED=true`); local `.env.example` mặc định tắt.

## Chạy API local với dịch vụ Docker

```powershell
Copy-Item .env.example .env
pnpm install
docker compose up -d postgres redis minio mailpit
pnpm db:generate
pnpm db:deploy
pnpm db:seed
pnpm start:dev
```

Chạy web độc lập khi API đã chạy:

```powershell
Set-Location web
pnpm install
pnpm dev
```

Các script web `dev`, `build`, và `start` tự nạp `.env` ở thư mục gốc repository nếu file tồn tại; không cần sao chép secret vào `web/.env`.

Sau khi chỉnh Prisma schema, tạo migration mới bằng `pnpm db:migrate -- --name ten_migration`, commit thư mục migration, rồi chạy `pnpm db:generate`. Trên database trống có thể dùng `pnpm db:migrate` để tạo migration tương tác.

## Cấu trúc code

Backend là một NestJS modular monolith: các miền nghiệp vụ là Nest module trong cùng một ứng dụng API, không tách thành microservice. Mỗi miền có các phần riêng gần nhau: `controllers/`, `services/`, `repositories/`, `dto/`, `<domain>.module.ts`; test unit đặt trong `tests/`. Chat có `gateways/`, auth có `strategies/`. Toàn bộ Prisma access trong module nghiệp vụ nằm ở repository; transaction nhiều bảng cũng đặt trong repository. Hạ tầng dùng chung nằm tại `src/infrastructure`, response/error/request ID dùng chung tại `src/common`.

```text
src/
├── common/                     # request ID, response envelope, error filter
├── infrastructure/             # Prisma, email, Redis/BullMQ outbox
└── modules/
    ├── auth/                   # controllers, DTO, repositories, services, strategies
    ├── profiles/               # private/public profiles, skills, portfolio
    ├── marketplace/             # job lifecycle and search
    ├── proposals/               # application, counter-offer, award
    ├── contracts/               # fixed/hourly, cancellation, completion
    ├── billing/                 # wallet, ledger, simulated escrow
    ├── chat/                    # REST + Socket.IO gateway
    ├── notifications/           # in-app persistence + email outbox
    ├── reviews/                 # two-way reviews
    ├── hiring/                  # ứng tuyển việc làm, trạng thái Kanban, phỏng vấn, admin
    ├── payments/                # Stripe Checkout sandbox + webhook idempotent
    └── ai/                      # Mobile API consent, Navi chat, DeepSeek and CV storage

web/src/
├── app/[locale]/                 # Next.js routes and layouts
├── components/                   # shared shell and UI
├── features/jobs/{api,data,types} # job API, demo data and typed contract
└── lib/                          # HTTP client and formatting helpers
```

Chi tiết module, transaction, phân quyền và ERD hiện tại: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md). Thiết kế data model production đầy đủ cho nền tảng tìm việc và phát triển năng lực: [docs/PRODUCTION-DATA-MODEL.md](docs/PRODUCTION-DATA-MODEL.md).

## Đăng nhập và dữ liệu demo

Tìm Việc Làm hỗ trợ đăng nhập Google hoặc mã OTP gửi tới email; không có đăng nhập bằng mật khẩu hay GitHub. Google dùng callback `http://localhost:3001/api/auth/callback/google`. Docker Compose mặc định gửi thư vào Mailpit; để nhận mã trong Gmail, cấu hình `SMTP_HOST=smtp.gmail.com`, `SMTP_PORT=587`, `SMTP_USER`, `SMTP_PASSWORD` (Google App Password) và `MAIL_FROM` trong `.env`. Cấu hình `BETTER_AUTH_SECRET` và cùng một `AUTH_BRIDGE_SECRET` dài ít nhất 32 ký tự cho web/API. Google OAuth là tùy chọn nếu đăng nhập bằng email OTP.

Better Auth giữ phiên đăng nhập trong cookie mã hóa; khi xác thực xong, web đổi danh tính đã xác minh thành phiên API để dashboard và các thao tác cần đăng nhập tiếp tục dùng được. Seed tạo hồ sơ minh họa, job freelance/tuyển dụng, proposal, contract, chat, notification, review và CV metadata; hồ sơ mẫu không phải thông tin đăng nhập.

Để có catalog phong phú trên app mobile mà không dùng dữ liệu production, chạy `docker compose --profile setup run --build --rm -e NODE_ENV=development -e DEMO_MOBILE_CATALOG_SEED=true init-data pnpm run db:seed:mobile`. Seed thêm 19 hồ sơ công ty mang thương hiệu có thật và 76 tin tuyển dụng mô phỏng; logo favicon được lưu vào object storage local để app không phụ thuộc mạng ngoài. Nội dung tin được gắn nhãn dữ liệu mô phỏng và không khẳng định công ty đang tuyển vị trí đó. Script yêu cầu cờ bật rõ ràng, chặn `NODE_ENV=production`, và chỉ chấp nhận host/database local `postgres` với `timvieclam` hoặc `timvieclam_test`.

## Kịch bản demo nhanh

1. Đăng nhập bằng Google hoặc email OTP; tạo hồ sơ người dùng hoặc job draft rồi publish.
2. Dùng hai tài khoản OAuth riêng để gửi proposal và trao đổi counter-offer.
3. Bên nhận offer mới nhất chấp nhận proposal; thao tác nguyên tử tạo contract + conversation và đóng proposal khác của job.
4. Fixed-price: client tạo milestone và fund bằng ví demo; freelancer submit; client release hoặc refund escrow. Hourly: freelancer gửi time entry, client duyệt/từ chối từng mục.
5. Hai bên nhắn tin qua REST hoặc Socket.IO; khi contract hoàn tất, mỗi bên đánh giá đối tác một lần.
6. Navi trên Android: ứng viên đồng ý xử lý dữ liệu, trao đổi về hồ sơ/kỹ năng và xóa hội thoại khi cần; DeepSeek là tùy chọn, có phản hồi dự phòng.
7. Tuyển dụng: ứng viên lưu tin/ứng tuyển; nhà tuyển dụng chuyển trạng thái hồ sơ và lên lịch phỏng vấn; admin duyệt tin, xác minh doanh nghiệp và xem dashboard.

Tài liệu request/response, route, quyền và ví dụ: [docs/API-GUIDE.md](docs/API-GUIDE.md). Collection Postman nằm ở `postman/TimViecLam.postman_collection.json`; ví dụ curl ở `examples/curl-demo.ps1`.

## Test và chất lượng

```powershell
pnpm lint
pnpm build
pnpm test:unit
pnpm test:e2e
pnpm exec prisma validate
Set-Location web; pnpm typecheck; pnpm build
```

Integration test dùng database test độc lập `timvieclam_test` trên host port 5433:

```powershell
docker compose --profile test up -d postgres-test redis-test
pnpm test:integration
```

Runner yêu cầu PostgreSQL test riêng có hậu tố `_test` và Redis loopback riêng, từ chối target trùng database/Redis dev, và không tự xóa dữ liệu. Chi tiết test và giới hạn môi trường: [docs/TESTING.md](docs/TESTING.md).

## Health, response và bảo mật

- `GET /api/v1/health`: process liveness; `GET /api/v1/health/ready`: PostgreSQL, Redis, S3-compatible object storage and configured SMTP readiness.
- Thành công dùng `{ "data": ..., "requestId": "..." }`; trang dùng `{ "data": [], "meta": { "page", "limit", "total", "pages" }, "requestId": "..." }`.
- Lỗi dùng `{ "error": { "code", "message", "details?", "requestId" } }`; request ID nhận từ `X-Request-Id` hợp lệ hoặc sinh mới.
- Đóng tài khoản cần không còn contract ACTIVE; job draft/open bị ẩn, profile được ẩn danh, session bị thu hồi. Lịch sử contract/ledger vẫn giữ để đối soát demo.
- Thay secret nội bộ và credential hạ tầng trước môi trường chia sẻ. Trên AWS, có thể dùng IAM role cho S3 để không lưu access key tĩnh; endpoint S3-compatible ngoài AWS cần credential riêng. DeepSeek, Stripe sandbox và SMTP auth đều không bắt buộc nếu không bật tích hợp đó. Tìm Việc Làm chưa phải hệ thống xử lý tiền thật.
