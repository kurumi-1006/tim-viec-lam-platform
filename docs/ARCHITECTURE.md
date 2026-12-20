# Kiến trúc Tìm Việc Làm

Business rules, domain relationships, state transitions, and unresolved product decisions are tracked in the [domain model](business/domain-model.md), [business rules](business/business-rules.md), [state machines](business/state-machines.md), [decision log](business/decisions.md), and [audit report](business/audit-report.md).

Tìm Việc Làm dùng kiến trúc modular monolith: một ứng dụng NestJS duy nhất được chia theo miền nghiệp vụ, một PostgreSQL làm nguồn dữ liệu chính. Các module auth, marketplace, hiring, payments, chat và AI chạy trong cùng API process; chúng không phải các microservice. Web Next.js là frontend riêng, còn PostgreSQL, Redis, RustFS (S3-compatible) và Mailpit là hạ tầng local. Repository chứa mọi Prisma query và là nơi mở transaction nhiều bảng để trạng thái, ví, ledger và quan hệ được commit/rollback cùng nhau.

## Cây thư mục

```text
src/
├── common/                         # request ID, response interceptor, exception filter
├── infrastructure/
│   ├── database/                   # Prisma module/service
│   ├── mail/                       # SMTP adapter
│   └── queue/                      # Redis, BullMQ, outbox dispatcher/worker
├── modules/
│   ├── auth/{controllers,dto,repositories,services,strategies}
│   ├── profiles/{controllers,dto,repositories,services}
│   ├── marketplace/{controllers,dto,repositories,services}
│   ├── proposals/{controllers,dto,repositories,services}
│   ├── contracts/{controllers,dto,repositories,services,tests}
│   ├── billing/{controllers,dto,repositories,services,tests}
│   ├── chat/{controllers,dto,repositories,services,gateways}
│   ├── notifications/{controllers,repositories,services,tests}
│   ├── reviews/{controllers,dto,repositories,services,tests}
│   ├── hiring/{controllers,dto,repositories,services}
│   ├── payments/{controllers,dto,repositories,services}
│   └── ai/{controllers,dto,repositories,services,tests}
├── app.controller.ts               # health/readiness
└── app.module.ts                   # composition root

web/src/
├── app/[locale]/                   # Next.js routes and layouts
├── components/                     # shared shell and UI
├── features/jobs/{api,data,types}  # job API, demo data and contracts
└── lib/                            # HTTP client and formatting helpers
```

Mỗi domain module có module file ở thư mục gốc. Controller nhận HTTP/socket request và DTO đã validate, service chứa quyền + nghiệp vụ, repository truy cập DB. DTO chỉ định shape đầu vào và tài liệu Swagger. Provider hạ tầng được đưa qua module Nest để thay thế trong test.

## ERD mức domain

```mermaid
erDiagram
  USER ||--o| FREELANCER_PROFILE : owns
  USER ||--o| CLIENT_PROFILE : owns
  FREELANCER_PROFILE ||--o{ RESUME : stores
  FREELANCER_PROFILE ||--o{ PORTFOLIO_ITEM : showcases
  CLIENT_PROFILE ||--o{ JOB : posts
  JOB ||--o{ PROPOSAL : receives
  FREELANCER_PROFILE ||--o{ PROPOSAL : submits
  PROPOSAL ||--o| CONTRACT : awards
  CONTRACT ||--o{ MILESTONE : fixed_work
  CONTRACT ||--o{ TIME_ENTRY : hourly_work
  CONTRACT ||--o| CONVERSATION : opens
  CONVERSATION ||--o{ MESSAGE : contains
  USER ||--o| WALLET : owns
  WALLET ||--o{ LEDGER_TRANSACTION : records
  USER ||--o{ REVIEW : authors
  CONTRACT ||--o{ REVIEW : receives
  USER ||--o{ NOTIFICATION : receives
  NOTIFICATION ||--o| NOTIFICATION_OUTBOX : emails
  USER ||--o{ AI_ANALYSIS : owns
  USER ||--o| AI_CONSENT : grants
  USER ||--o{ AI_DAILY_USAGE : consumes
```

Chi tiết field/enum/index/foreign key nằm tại [schema Prisma](../prisma/schema.prisma); migration có version trong `prisma/migrations`.

ERD hiện tại là bản rút gọn của các luồng đang chạy. Mô hình dữ liệu production đích, bao gồm tổ chức nhiều recruiter, tìm kiếm/ứng tuyển có lịch sử và phát triển năng lực có tiến độ theo bước, nằm tại [PRODUCTION-DATA-MODEL.md](PRODUCTION-DATA-MODEL.md).

## Biên transaction và nhất quán

- Award proposal khóa job bằng conditional update trong transaction; duy nhất một request chuyển job `OPEN → IN_PROGRESS`, đổi trạng thái proposal, tạo contract + conversation và từ chối proposal cạnh tranh.
- Counter-offer tăng `offerVersion` có compare-and-swap, đánh dấu offer trước là `SUPERSEDED`; chỉ recipient của version hiện hành được chấp nhận.
- Fund/release/refund milestone, trả tiền timesheet, cập nhật ví và ledger nằm cùng transaction; conditional status update chống thao tác lặp. `Idempotency-Key` unique bảo vệ demo top-up.
- Cancellation cần người còn lại trả lời. Khi đồng ý, transaction đổi contract/job, đóng time-entry đang submit, trả escrow chưa giải ngân và ghi ledger hoàn tiền.
- PostgreSQL exclusion constraint từ chối time entry chồng lấn; `endedAt` được lưu để không phải tính lại khoảng thời gian từ input.
- Email notification outbox được lưu PostgreSQL trước; BullMQ dùng job ID ổn định, retry exponential. Nếu Redis lỗi, bản ghi outbox còn `PENDING` để dispatcher gửi lại.

## Auth, dữ liệu cá nhân và phân quyền

Email phải verify trước login. Refresh token lưu SHA-256 hash và xoay vòng nguyên tử; access token gắn `sid`, mỗi request cần session còn hiệu lực. Người dùng có thể xem/revoke session, logout một/nhiều thiết bị. Quyền truy cập dựa trên profile sở hữu, participant của contract và chủ job, không dựa riêng vào mode.

Hồ sơ công khai được chọn field tường minh, không gồm email/wallet/CV. Đóng tài khoản bị chặn nếu còn contract `ACTIVE`; job chưa ký bị hủy, profile được ẩn danh, token bị revoke, lịch sử nghiệp vụ được giữ.

CV chỉ được trích xuất và gửi DeepSeek sau consent đang hiệu lực. Consent có version/timestamp/revocation. Quota DeepSeek lưu theo user/day bằng PostgreSQL atomic upsert. Xóa CV xóa object trong S3-compatible storage, extracted text và analysis liên quan; xóa dữ liệu AI toàn tài khoản khi đóng account. Logo công ty cũng nằm trong private S3-compatible storage; API công khai stream lại đúng logo hiện hành để trang công ty và job card hiển thị mà không mở quyền public cho cả bucket.

## AI và dependency outage

DeepSeek adapter dùng OpenAI-compatible Chat Completions client; đây là tích hợp tùy chọn, model/base URL/API key cấu hình bằng env. Service kiểm tra shape, giới hạn độ dài, numeric range, URL và job ID trước khi lưu. Kết quả gốc giữ trong `originalResult`, bản user edit ở `result`. Job recommendation chỉ xếp hạng danh sách PostgreSQL `OPEN`; khi quota/provider cạn, thuật toán skill overlap nội bộ trả cùng các job hợp lệ. Tác vụ AI khác trả service error rõ ràng. Trên AWS, object storage có thể lấy credential từ AWS SDK provider chain/IAM role; key tĩnh chỉ cần cho local S3-compatible hoặc môi trường không có workload identity.

## API observability

`/api/v1/health` kiểm tra process; `/api/v1/health/ready` kiểm tra PostgreSQL/Redis/object storage. Middleware sinh/chuẩn hóa request ID; interceptor đóng envelope; exception filter log JSON cho lỗi 5xx với request ID/path/method/status.

## Ứng dụng và hạ tầng local

Compose chạy hai entry point NestJS tách biệt: `src/main.web.ts` cho Web API và `src/main.mobile.ts` cho Mobile API. Hai adapter HTTP có prefix/configuration riêng (`/api/v1`, `/api/v1/mobile`), trong khi domain services và business modules dùng chung để giữ một bộ quy tắc nghiệp vụ nhất quán; chỉ Web API bật browser CORS, Swagger, nhận auth bridge secret và chạy background workers. Frontend Next.js là service tùy chọn. Compose giới hạn CPU/RAM cho API và dependency hạ tầng để tránh container chiếm toàn bộ tài nguyên máy.

Trên local Compose, service one-shot `migrate` chờ PostgreSQL healthy và phải hoàn tất `prisma migrate deploy` trước khi API khởi động. Runtime API image không tự chạy migration; demo seed chỉ chạy khi gọi profile `setup`.

```mermaid
flowchart LR
  Web[Next.js frontend] -->|REST /api/v1| WebAPI[NestJS Web API]
  Android[Android app] -->|REST /api/v1/mobile| MobileAPI[NestJS Mobile API]
  Web <-->|Socket.IO /chat| WebAPI
  WebAPI --> PG[(PostgreSQL / Prisma)]
  MobileAPI --> PG
  WebAPI --> S3[(RustFS S3-compatible CV files)]
  MobileAPI --> S3
  WebAPI --> Outbox[(Notification outbox)]
  Outbox --> Queue[BullMQ / Redis]
  Queue --> SMTP[Mailpit / SMTP]
  WebAPI --> AIModule[AI module]
  MobileAPI --> AIModule
  AIModule --> DeepSeek[DeepSeek API]
```
