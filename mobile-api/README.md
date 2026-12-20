# Mobile API

Thư mục này có source, package, lockfile, Prisma schema, migrations và Dockerfile riêng. Build bằng `docker build -t timvieclam-mobile-api .` trong thư mục này, không cần source backend gốc.

## Triển khai

1. Tạo `.env` từ `.env.example`, cấu hình PostgreSQL, Redis, object storage, SMTP, JWT, Google và AI. Các host phải truy cập được từ container.
2. Chạy `docker compose --profile migration run --rm migrate` để áp dụng migration cho database đã cấu hình. Migration thay đổi database; kiểm tra đích và sao lưu trước khi chạy.
3. Chạy `docker compose up -d --build api`. API mặc định dùng cổng host 3002 và tiền tố `/api/v1/mobile/`. Đổi cổng nếu dịch vụ cũ đang sử dụng.

Có thể triển khai image và các dịch vụ dữ liệu trên hạ tầng riêng. Khi dùng chung database hoặc object storage, hai ứng dụng vẫn chia sẻ dữ liệu. Dùng database, Redis, bucket và secrets riêng để cô lập dữ liệu. Schema và migrations là bản sao tại thời điểm tách và cần quản lý tương thích về sau.

## Nhóm endpoint Android sử dụng

- `auth/mobile/google/nonce`, `auth/mobile/google/verify`, `auth/refresh`, `auth/logout`.
- `jobs`, `jobs/summary`, `jobs/{id}`, `jobs/saved`, `jobs/{id}/save`, `jobs/{id}/interaction-eligibility`, `jobs/{id}/applications`.
- `profiles/me`, `profiles/freelancer`, `profiles/freelancer/experience`, `profiles/freelancer/education`, `profiles/avatar`, `profiles/companies` và các đường dẫn theo dõi công ty.
- `applications/mine`, `applications/{id}/status`, `notifications`, `notifications/{id}/read`.
- `ai/resumes`, `ai/consent`, `ai/chat/conversations` và các đường dẫn tin nhắn, lịch sử.

Module graph còn chứa các controller và dịch vụ kế thừa từ backend; route web dùng guard để hạn chế truy cập. Đây chưa phải bản rút gọn hoàn toàn chỉ chứa endpoint Android. Hai bản source được bảo trì độc lập.
