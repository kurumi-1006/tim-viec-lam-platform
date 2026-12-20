# Hướng dẫn kiểm thử

## Các nhóm kiểm thử

| Lệnh | Nội dung | Database |
| --- | --- | --- |
| `pnpm test:unit` | quyền/state machine contract, review hai chiều, tiền, outbox và DeepSeek/AI schema/quota/fallback | Mock; không cần DB |
| `pnpm test:e2e` | HTTP envelope, phân trang public job, JWT session guard, review hai chiều/quyền | Nest app + Prisma/provider mocks |
| `pnpm test:integration` | Prisma/PostgreSQL, transaction, ràng buộc DB, Redis rate limit và Socket.IO adapter | PostgreSQL riêng có hậu tố `_test` và Redis riêng trên loopback |

Không đặt ngưỡng coverage chung. Với mỗi chức năng mới, kiểm tra thành công, quyền sai, state conflict, thao tác lặp và lỗi dependency/dữ liệu.

## Unit, lint và build

```powershell
pnpm lint
pnpm build
pnpm test:unit
pnpm test:e2e
```

DeepSeek được mock trong unit test; không cần API key thật. Unit test AI bao gồm consent/version, giới hạn 10 request/ngày, response sai schema, job ID giả và fallback khi provider lỗi/quota chạm ngưỡng.

## Kiểm thử frontend

```powershell
Set-Location web
pnpm test:env
pnpm test:address
pnpm test:e2e
pnpm typecheck
pnpm lint
pnpm build
```

`test:env` kiểm tra script web nạp `.env` ở thư mục gốc mà không ghi đè biến môi trường được truyền trực tiếp. Playwright chạy app test riêng trên cổng `3101`, dùng API/session giả lập; cổng mặc định của frontend người dùng vẫn là `3001`.

## PostgreSQL test tách biệt

1. Kiểm tra Docker Desktop đang chạy.
2. `.env.example` cấu hình `TEST_DATABASE_URL` tới `timvieclam_test` ở host port `5433` và `TEST_REDIS_URL` tới Redis test ở `6380`.
3. Chỉ bật service test: `docker compose --profile test up -d postgres-test redis-test`.
4. Chạy `pnpm test:integration`.

Runner yêu cầu database kết thúc `_test`, từ chối database trùng `DATABASE_URL`, và chỉ chấp nhận Redis loopback khác host/port với `REDIS_URL`. Nó đặt `TEST_DATABASE_URL` cho suite, rồi gọi `prisma migrate deploy`; không drop schema/database và không sửa `.env`. Test dùng khóa Redis ngẫu nhiên, tạo email UUID và dọn user bằng cascade.

Không dùng `docker compose down -v` nếu cần giữ volume dev/test. Không trỏ `DATABASE_URL` hoặc `TEST_DATABASE_URL` về production.

## Kịch bản kiểm thử thủ công

1. Register, nhận link trong Mailpit, verify email, login, xem sessions, refresh và kiểm tra token cũ bị từ chối.
2. Cập nhật freelancer/client profile, tạo portfolio; kiểm tra public response không có email/wallet/resume.
3. Client tạo draft, publish; lọc `q`, `skill`, `type`, `budgetMin/Max`, `isRemote`, `location`.
4. Freelancer nộp proposal; hai phía gửi counter-offer luân phiên; chỉ người nhận offer mới nhất chấp nhận. Gửi hai accept đồng thời và xác nhận chỉ có một contract/job.
5. Kiểm tra chat REST + Socket.IO với thành viên và người ngoài; gửi message khi Redis/email down vẫn lưu message + in-app notification.
6. Fixed: fund → submit → release, thử release lần hai; kiểm tra ledger không trùng. Thử refund escrow. Hourly: time-entry chồng nhau phải bị DB từ chối; approve từng dòng, thử thiếu số dư và approve lặp.
7. Cancellation: requester không tự trả lời; bên kia decline/accept; accept trả escrow và ghi refund ledger một lần.
8. Hoàn tất contract, review từ hai phía; review lặp bị từ chối, review public khi đủ điều kiện.
9. AI: consent → upload CV → phân tích → edit → history → delete; kiểm tra consent revoke và quota. Khi DeepSeek lỗi, recommendations có `source: system` và chỉ dùng job đang `OPEN`.
10. Đóng account đang có active contract bị chặn; account không còn active contract bị ẩn khỏi public search.

## Giới hạn môi trường

Integration cần Docker/PostgreSQL test và Redis test. Nếu Docker engine không sẵn sàng, các test database không thể chứng minh migration/schema thực thi trên PostgreSQL. AI thủ công cần người vận hành tự cấu hình `DEEPSEEK_API_KEY`; không ghi key vào mã nguồn hoặc collection Postman.
