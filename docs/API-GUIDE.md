# API và kịch bản sử dụng

API base URL Web local: `http://localhost:3000/api/v1`; API base URL Android local: `http://localhost:3002/api/v1/mobile`; Swagger/OpenAPI: `http://localhost:3000/docs` và `http://localhost:3002/docs`. Hai instance dùng cùng module/contract nghiệp vụ, JWT secret và database; mobile không nhận auth bridge secret và không chạy background workers. Swagger là nguồn route/DTO trực tiếp. Giao diện hỗ trợ tiếng Việt và tiếng Anh; lỗi API được chuẩn hóa trước khi hiển thị.

## Response contract

Thành công:

```json
{"data":{"id":"uuid","status":"OPEN"},"requestId":"req-id"}
```

Danh sách phân trang:

```json
{"data":[{"id":"uuid","title":"Build an API"}],"meta":{"page":1,"limit":20,"total":1,"pages":1},"requestId":"req-id"}
```

Lỗi:

```json
{"error":{"code":"CONFLICT","message":"The request conflicts with the current resource state.","details":["..."],"requestId":"req-id"}}
```

`X-Request-Id` được chấp nhận nếu gồm 1–100 ký tự chữ/số/`._-`; nếu không API tạo UUID. Dùng `page` và `limit` cho mọi danh sách.

## Auth và phiên

Đăng nhập bằng Google OAuth hoặc mã OTP gửi qua email bằng Better Auth. Google callback là `http://localhost:3001/api/auth/callback/google`; email OTP được gửi qua SMTP ở API. Web đổi danh tính đã xác minh thành phiên API nội bộ; endpoint `POST /auth/oauth/exchange` chỉ chấp nhận secret chia sẻ giữa web và API, không gọi trực tiếp từ trình duyệt. API tạo access/refresh token; refresh gửi JSON `{ "refreshToken": "..." }` và token cũ bị thu hồi nguyên tử khi xoay vòng. Không bật đăng nhập bằng mật khẩu, GitHub, hoặc khôi phục mật khẩu.

Android dùng luồng riêng trên API mobile `POST /auth/mobile/email-otp/send`, `POST /auth/mobile/email-otp/verify`, `GET /auth/mobile/google/nonce`, và `POST /auth/mobile/google/verify`. Mobile API xác minh Google ID token bằng `GOOGLE_CLIENT_ID`; nonce dùng một lần. OTP lưu dạng HMAC trong Redis trong 5 phút, giới hạn 5 lần nhập sai và có cooldown gửi lại 60 giây. Cần cấu hình `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `MAIL_FROM` trên backend để gửi OTP thật; không cần bật frontend web để đăng nhập Android.

Các route công khai khác: `POST /auth/refresh`. Route cần login dùng `Authorization: Bearer <accessToken>`.

| Route | Hành động |
| --- | --- |
| `POST /auth/mode` | Chuyển giữa `FREELANCER` và `CLIENT`; không làm thay quyền sở hữu |
| `GET /auth/sessions` | Liệt kê phiên đang hiệu lực; phiên hiện tại có `current: true` |
| `POST /auth/logout` | Thu hồi phiên hiện tại |
| `POST /auth/logout-all` | Thu hồi mọi phiên |
| `DELETE /auth/sessions/{id}` | Thu hồi một phiên thuộc tài khoản |
| `DELETE /auth/account` | Đóng tài khoản nếu không có hợp đồng ACTIVE; hủy job draft/open, ẩn danh hồ sơ, giữ lịch sử giao dịch/hợp đồng |

## Profiles và portfolio

Route cần token: `GET /profiles/me`, `PATCH /profiles/freelancer`, `PATCH /profiles/client`; portfolio CRUD dưới `/profiles/freelancer/portfolio`. `POST /profiles/client/logo` nhận `multipart/form-data` field `file`, tối đa 2 MB, chỉ chấp nhận nội dung PNG/JPEG/WebP thật. Ảnh được lưu riêng trong S3-compatible storage; linked client profile cập nhật logo của organization, còn profile độc lập lưu logo riêng. Route công khai `GET /profiles/companies/logo/{scope}/{id}/{filename}` chỉ phát ảnh đang được profile trỏ tới. Hồ sơ công khai: `GET /profiles/freelancers/{profileId}`; response không chứa email, ví, CV hoặc dữ liệu riêng tư. CV riêng tư chỉ được đọc bởi chủ tài khoản/AI.

Ảnh tài khoản dùng `POST /profiles/avatar` (token, multipart field `file`, PNG/JPEG/WebP, tối đa 2 MB); route công khai `GET /profiles/avatars/{userId}/{filename}` chỉ trả ảnh hiện được tài khoản tham chiếu. Cài đặt gợi ý việc làm của ứng viên dùng `GET`/`PATCH /profiles/freelancer/job-preferences`; vị trí mong muốn và địa điểm làm việc là bắt buộc. Các trường còn lại là tùy chọn, consent mặc định `false`. Migration additive `0023_profile_photos_and_job_preferences` bổ sung avatar trên User và preferences JSONB trên FreelancerProfile.

Portfolio item gồm `title`, `description`, `url`, `skills[]`; URL phải là địa chỉ public `http(s)` hợp lệ. Một tài khoản có thể có cả hai profile.

## Job marketplace

Client tạo job ở trạng thái `DRAFT` bằng `POST /jobs`; gọi `POST /jobs/{id}/publish` để mở. Cập nhật `PATCH /jobs/{id}`; hủy `POST /jobs/{id}/cancel` (job chưa có hợp đồng mới hủy được). Job công khai chỉ xuất hiện khi `OPEN`.

`GET /jobs` hỗ trợ `q`, `skill`, `type=FIXED|HOURLY`, `budgetMin`, `budgetMax`, `isRemote`, `location`, `page`, `limit`. Tiền tệ chỉ là USD. `GET /jobs/mine` yêu cầu token; job draft/đã hủy không được lộ qua route công khai.

```json
{"title":"Build a scheduling API","description":"Create a documented scheduling API with authentication and automated tests.","type":"FIXED","budgetMin":300,"budgetMax":600,"currency":"USD","isRemote":true,"skills":["NestJS","PostgreSQL"]}
```

Tạo job trả envelope có `data.status: "DRAFT"`. Dữ liệu filter danh sách trả trong `data`, còn page fields nằm ở `meta`.

## Proposal, counter-offer và contract

Gửi proposal: `POST /jobs/{jobId}/proposals` với `coverLetter`, `bidAmount`. Danh sách proposal của job chỉ client sở hữu job truy cập (`GET /jobs/{jobId}/proposals`); freelancer xem proposal của mình qua `GET /proposals/mine`. Mỗi freelancer profile chỉ ứng tuyển một lần cho một job.

Hai bên đổi counter-offer luân phiên bằng `POST /proposals/{id}/counter-offers` với `{ "amount": 450, "message": "..." }`. Bên gửi offer mới nhất không thể gửi tiếp hoặc tự chấp nhận; chỉ người nhận offer mới nhất được gọi `POST /proposals/{id}/accept`. Trong transaction, API kiểm tra job còn OPEN, chỉ tạo tối đa một contract/job, chấp nhận offer version mới nhất, chuyển job `IN_PROGRESS`, từ chối proposal khác và tạo conversation.

Proposal status: `PATCH /proposals/{id}/status`; freelancer được `WITHDRAWN`, client được `SHORTLISTED` hoặc `DECLINED`. Không dùng status route để accept.

## Contract và billing demo

- Fixed: client `POST /contracts/{id}/milestones`; client `POST /milestones/{id}/fund`; freelancer `POST /milestones/{id}/submit`; client `POST /milestones/{id}/release` hoặc `/refund`.
- Hourly: freelancer `POST /contracts/{id}/time-entries` (`description`, `minutes`, `startedAt`); client duyệt từng dòng `POST /time-entries/{id}/approve` hoặc `/reject`. Các khoảng thời gian trùng nhau bị database từ chối.
- `POST /contracts/{id}/complete`: client hoàn tất khi không còn milestone/time entry cần xử lý.
- Hủy hợp đồng: một bên gọi `POST /contracts/{id}/cancellation-requests` với lý do; bên kia phản hồi `POST /cancellation-requests/{requestId}/respond` với `{ "accept": true }`. Chỉ khi cả hai đồng ý mới hủy; escrow chưa release được hoàn lại và ghi ledger trong cùng transaction.
- `GET /wallet` xem số dư và ledger. `POST /wallet/demo-top-up` nhận `{ "amount": 500 }` và header `Idempotency-Key`; chỉ hoạt động khi `DEMO_TOP_UP_ENABLED=true`.

Không route nào kết nối ngân hàng/cổng thanh toán thật. Các giá trị chỉ có ý nghĩa demo.

## Chat và notifications

REST: `GET /conversations?page=1&limit=20`; `GET /conversations/{id}/messages?page=1&limit=50`; `POST /conversations/{id}/messages` với `{ "body": "Hello" }`. Chỉ hai thành viên theo contract được truy cập ở REST và Socket.IO.

Socket.IO namespace `/chat` kết nối bằng `auth: { "token": "<accessToken>" }`. Event: `conversation:join` với `{ conversationId }`, `message:send` với `{ conversationId, body }`, server emit `message:new`. `GET /notifications` và `PATCH /notifications/{id}/read` thao tác thông báo trong ứng dụng. Email dùng outbox + BullMQ; queue lỗi thì outbox còn `PENDING` để dispatcher thử lại.

Web Next.js kết nối trực tiếp namespace `http://localhost:3000/chat` trong local và xác thực bằng cookie phiên `HttpOnly`. Có thể đặt `NEXT_PUBLIC_SOCKET_URL` nếu API chạy ở host khác; REST vẫn là đường dự phòng khi Socket.IO mất kết nối.

## Review

Sau contract `COMPLETED`, client và freelancer mỗi bên được gửi một review qua `POST /contracts/{id}/reviews`, body `{ "rating": 5, "comment": "Clear communication." }`. Review công khai sau khi cả hai bên đã gửi hoặc sau 14 ngày kể từ review đầu tiên. Người ngoài contract và review lặp bị từ chối.

`GET /contracts/{id}/reviews` chỉ dành cho hai thành viên. Endpoint chỉ trả review của người xem cho tới khi cả hai đã gửi hoặc hết 14 ngày; `canReview` cho biết người xem còn quyền đánh giá hay không.

## AI / dữ liệu cá nhân

Trước khi dùng AI, lấy trạng thái `GET /ai/consent`, sau đó đồng ý bằng `POST /ai/consent` với `{ "consent": true }`. Consent gắn với `AI_CONSENT_VERSION`; đổi phiên bản env cần người dùng chấp thuận lại. Gửi `{ "consent": false }` để thu hồi.

| Route | Tác vụ |
| --- | --- |
| `POST /ai/resumes` | Upload PDF/DOCX tối đa 8 MB; text được trích xuất và lưu riêng |
| `POST /ai/resumes/{id}/analyze` | Phân tích CV có schema kiểm tra |
| `DELETE /ai/resumes/{id}` | Xóa blob trong S3-compatible storage, văn bản trích xuất và phân tích liên quan |
| `POST /ai/skills/assess` | Đánh giá skill và nêu bằng chứng |
| `GET /ai/jobs/recommendations?category=EMPLOYMENT` | Yêu cầu cài đặt gợi ý đầy đủ, bật cá nhân hóa và đồng ý AI hiện hành; API lọc job đang mở theo cài đặt rồi xếp hạng tối đa 6 job. Nếu provider/quota lỗi, dùng xếp hạng kỹ năng hệ thống trên tập đã lọc. `category` có thể là `EMPLOYMENT` hoặc `FREELANCE`; bỏ trống giữ tương thích bằng cách tìm cả hai loại. |
| `POST /ai/learning-roadmaps` | Tạo roadmap cho `{ "targetRole": "Backend Developer" }` |
| `GET /ai/history?page=1&limit=20` | Danh sách phân tích, trang hóa |
| `PATCH /ai/history/{id}/result` | Chỉnh kết quả; validation theo task, recommendation phải tham chiếu job đang mở có thật |

Mặc định tối đa 10 lần gọi DeepSeek/tài khoản/ngày (`AI_DAILY_QUOTA`). CV, profile và nội dung cần thiết được gửi tới DeepSeek khi người dùng kích hoạt tác vụ; không gửi khi consent thiếu/đã thu hồi. Lỗi DeepSeek hoặc schema không hợp lệ trả `503`; job recommendation là ngoại lệ có fallback nội bộ. Kết quả giữ cả bản gốc và bản chỉnh sửa cuối.

## Health và docs

`GET /health` là liveness; `GET /health/ready` kiểm tra PostgreSQL, Redis và S3-compatible object storage, trả 503 nếu dependency lỗi. Swagger có ở `/docs`. Request/response examples và schema tại OpenAPI là contract đầy đủ khi có thay đổi route.
# Mobile company-follow endpoints

All routes require a mobile/web bearer access token.

- `GET /api/v1/profiles/companies/following` returns the caller's followed companies (`scope`, `companyId`, `name`, `logoUrl`, `industry`, `location`, `followedAt`).
- `POST /api/v1/profiles/companies/{organization|client}/:companyId/follow` follows a company. Repeated requests are idempotent.
- `DELETE /api/v1/profiles/companies/{organization|client}/:companyId/follow` unfollows a company. Repeated requests are idempotent.

Client profile IDs linked to an organization are canonicalized to that organization. Unknown IDs return 404; unsupported scopes return 400.
