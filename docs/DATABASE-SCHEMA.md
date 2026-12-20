# Schema hiện tại và hardening database

Tìm Việc Làm dùng PostgreSQL và Prisma. Tài liệu này mô tả schema và migration `0001`–`0018` trong repository. Local Compose development và database `_test` đã được xác minh có đủ 18 migration; một database rỗng tạm thời cũng đã bootstrap đủ 18. Trạng thái production chưa được kiểm tra. Migration `0009` và các migration sau đã được tích hợp một phần vào API; quyền theo từng vai trò tổ chức và một số trạng thái nghiệp vụ vẫn cần quyết định sản phẩm. Mô hình domain đầy đủ nằm tại [PRODUCTION-DATA-MODEL.md](PRODUCTION-DATA-MODEL.md).

## Nhóm dữ liệu và nguyên tắc

| Phạm vi | Model | Nguyên tắc production |
| --- | --- | --- |
| Tài khoản | `User`, `RefreshToken` | Đăng nhập qua OAuth; chỉ lưu hash refresh token; khóa tài khoản bằng trạng thái và thời điểm đóng thay vì xóa. |
| Việc làm | `ClientProfile`, `FreelancerProfile`, `Skill`, `Job`, `JobSkill`, `FreelancerSkill`, `SavedJob` | Một user có thể có cả hai hồ sơ; mỗi việc làm thuộc một hồ sơ nhà tuyển dụng; bảng nối dùng khóa chính ghép. |
| Tuyển dụng | `HiringApplication`, `Resume`, `Interview` | Mỗi user chỉ ứng tuyển một lần cho mỗi việc; resume phải thuộc ứng viên, được kiểm tra ở service. |
| Freelance | `Proposal`, `ProposalOffer`, `Contract`, `Milestone`, `TimeEntry`, `ContractCancellationRequest` | Phiên bản offer và proposal được unique; thao tác chuyển trạng thái phải nằm trong transaction. |
| Tài chính | `Wallet`, `LedgerTransaction`, `Payment`, `StripeWebhookEvent` | Dùng `Decimal`, không dùng số thực; khóa idempotency phải unique; cập nhật wallet và ghi ledger trong cùng transaction. |
| Trao đổi | `Conversation`, `Message`, `Notification`, `NotificationOutbox` | Hội thoại gắn với hợp đồng; message phải có người gửi hợp lệ; email được lưu vào outbox trước khi đưa vào queue. |
| Kiểm duyệt | `AuditLog`, `Report`, `Review` | Giữ lịch sử audit; điểm đánh giá giới hạn từ 1 đến 5. |
| AI | `AiConsent`, `AiDailyUsage`, `AiAnalysis`, `LearningRoadmap`, `AiInterviewSession` | Tách consent và usage khỏi nội dung sinh; cần có chính sách lưu/xóa riêng cho nội dung resume và kết quả AI. |

## Những gì các migration mới bổ sung

`0008_production_schema_hardening` thêm mặc định database cho `updatedAt`, index theo các truy vấn danh sách/dashboard hiện có, foreign key cho người gửi tin nhắn và các CHECK constraint cho khoảng ngân sách/lương, số tiền, số dư ví, thời lượng time entry và rating. Migration cũng đổi một số quan hệ tài chính/hợp đồng sang `RESTRICT` để hard delete không xóa dây chuyền wallet, ledger, payment, milestone, time entry hoặc conversation. Các CHECK cho `Payment.amount > 0` và `Interview.durationMinutes > 0` đã có từ migration `0004`.

`0009_product_domain_schema` bổ sung taxonomy occupation/skill, organization + recruiter membership, kinh nghiệm/học vấn/chứng chỉ, preference và saved search, lịch sử application, version CV, career goal, learning resource/path/progress/activity và skill assessment. Các API hồ sơ, tuyển dụng, organization/catalog, AI và learning đã dùng một phần các model này. Quyền recruiter theo từng hành động chưa được chốt; schema membership không tự cấp quyền cho mọi thao tác.

Các migration tiếp theo bổ sung account closure/search indexes (`0010`), admin catalog/audit (`0011`), AI chat workspace (`0012`), organization association và backfill (`0013`), Payment default USD (`0014`), company logo (`0015`), CHECK tương thích category/budget (`0016`), freelance USD (`0017`) và duy nhất một payment pending cho mỗi milestone (`0018`). Migration `0016`/`0017` dùng `NOT VALID`: hàng lịch sử production chưa được xác thực cho tới khi có inventory/cleanup được phê duyệt. `0018` dừng triển khai nếu phát hiện payment pending trùng milestone.

Các quy tắc liên quan nhiều bản ghi vẫn nằm ở service: quyền sở hữu job/resume, điều kiện ứng tuyển, vai trò hai bên, trạng thái hợp đồng, người được đánh giá, xác thực chữ ký Stripe, và ghi ledger cùng thay đổi số dư trong một transaction. Constraint bảo vệ dữ liệu từng dòng; nó không thay thế kiểm tra quyền.

## Quy trình vận hành production

- Dùng `prisma migrate deploy` để áp dụng migration đã review. Không chạy `prisma db push` hoặc seed dữ liệu phát triển vào production.
- Backup có thể khôi phục trước khi phát hành schema; thử migration trên bản staging lấy từ dữ liệu gần nhất.
- Migration `0008` đã `VALIDATE` các CHECK gồm rating review. Các CHECK `0016`/`0017` vẫn `NOT VALID`; kiểm tra historical production rows trước khi xác thực chúng.
- Một số timestamp legacy dùng `timestamp without time zone`; các bảng mới hơn dùng `timestamptz`. Chuẩn hóa session/database timezone UTC và xác nhận nguồn timestamp legacy trước khi đổi kiểu cột.
- Tìm kiếm tên/mô tả/vị trí hiện dùng `contains` không phân biệt hoa thường; B-tree không tối ưu tìm chuỗi con. Khi lượng job đủ lớn, thêm và đo GIN trigram (`pg_trgm`) hoặc chuyển sang full-text search trong migration riêng.
- Không xóa cứng user, hợp đồng, ví, ledger, payment hoặc audit log trong production. Dùng trạng thái đóng tài khoản và quy trình lưu giữ dữ liệu để còn đối soát tài chính.
- Đối soát số dư ví với ledger định kỳ. Nếu cần escrow, phí, hoàn tiền hoặc nhiều loại tiền ở quy mô lớn, hãy nâng cấp thành ledger double-entry bất biến thay vì thêm các cập nhật số dư rời rạc.

## Trước mỗi lần triển khai production

1. Xác nhận lịch sử migration production và backup/restore; không suy ra trạng thái production từ local hoặc `_test`.
2. Chạy `prisma migrate deploy` trên staging. Kiểm tra `0018` không dừng vì duplicate pending payment; inventory historical violations trước khi validate `0016`/`0017`.
3. Theo dõi thời gian khóa/index và readiness của ứng dụng sau migration. Không chạy seed demo hoặc `prisma db push` trên production.
