# Tìm Việc Làm: mô hình dữ liệu production theo bài toán

## 1. Mục tiêu dữ liệu

Tìm Việc Làm giải quyết hai hành trình dùng chung một hồ sơ người dùng:

1. **Tìm việc và tuyển dụng:** ứng viên xây hồ sơ năng lực, đặt mục tiêu nghề nghiệp, khám phá việc phù hợp, lưu tin, ứng tuyển và theo dõi từng vòng tuyển dụng. Doanh nghiệp quản lý thành viên tuyển dụng, tin đăng, ứng viên và lịch phỏng vấn.
2. **Phát triển năng lực:** người dùng xác định vai trò muốn đạt tới, so sánh kỹ năng hiện có với yêu cầu vai trò, học theo lộ trình, ghi nhận tiến độ và chứng minh kỹ năng bằng đánh giá/chứng chỉ.

Sản phẩm hiện có thêm marketplace freelance, AI, chat, thông báo và ví mô phỏng. Mô hình đích giữ các miền này nhưng không để chúng chi phối cấu trúc job board/career learning.

## 2. Sơ đồ miền đích

### Tài khoản, hồ sơ và tuyển dụng

```mermaid
erDiagram
  USER ||--o| TALENT_PROFILE : owns
  USER ||--o{ AUTH_ACCOUNT : signs_in_with
  USER ||--o{ AUTH_SESSION : opens
  USER ||--o{ ORGANIZATION_MEMBERSHIP : joins
  ORGANIZATION ||--o{ ORGANIZATION_MEMBERSHIP : has
  TALENT_PROFILE ||--o{ PROFILE_SKILL : claims
  SKILL ||--o{ PROFILE_SKILL : describes
  TALENT_PROFILE ||--o{ WORK_EXPERIENCE : has
  TALENT_PROFILE ||--o{ EDUCATION : has
  TALENT_PROFILE ||--o{ CREDENTIAL : earns
  TALENT_PROFILE ||--o{ RESUME : owns
  RESUME ||--|{ RESUME_VERSION : versions
  ORGANIZATION ||--o{ JOB : posts
  USER ||--o{ JOB : creates
  JOB ||--o{ JOB_SKILL : requires
  SKILL ||--o{ JOB_SKILL : requested_for
  JOB ||--o{ JOB_LOCATION : located_at
  TALENT_PROFILE ||--o{ JOB_APPLICATION : submits
  JOB ||--o{ JOB_APPLICATION : receives
  RESUME_VERSION o|--o{ JOB_APPLICATION : snapshot
  JOB_APPLICATION ||--o{ APPLICATION_EVENT : records
  JOB_APPLICATION ||--o{ INTERVIEW : schedules
  TALENT_PROFILE ||--o{ SAVED_SEARCH : saves
  SAVED_SEARCH ||--o{ JOB_ALERT_DELIVERY : sends
```

### Kỹ năng và phát triển năng lực

```mermaid
erDiagram
  OCCUPATION ||--o{ OCCUPATION_SKILL : requires
  SKILL ||--o{ OCCUPATION_SKILL : maps_to
  TALENT_PROFILE ||--o{ CAREER_GOAL : sets
  OCCUPATION ||--o{ CAREER_GOAL : targets
  CAREER_GOAL ||--o{ LEARNING_ENROLLMENT : guides
  LEARNING_PATH ||--o{ LEARNING_PATH_STEP : contains
  SKILL ||--o{ LEARNING_PATH_STEP : develops
  LEARNING_RESOURCE o|--o{ LEARNING_PATH_STEP : references
  TALENT_PROFILE ||--o{ LEARNING_ENROLLMENT : follows
  LEARNING_PATH ||--o{ LEARNING_ENROLLMENT : enrolled_in
  LEARNING_ENROLLMENT ||--o{ LEARNING_PROGRESS : tracks
  LEARNING_PATH_STEP ||--o{ LEARNING_PROGRESS : progress_for
  LEARNING_PROGRESS ||--o{ LEARNING_ACTIVITY : logs
  TALENT_PROFILE ||--o{ SKILL_ASSESSMENT : takes
  SKILL_ASSESSMENT ||--o{ SKILL_ASSESSMENT_RESULT : measures
  SKILL ||--o{ SKILL_ASSESSMENT_RESULT : measured_skill
```

## 3. Bảng và trách nhiệm

### Danh tính và quyền

| Bảng đích | Trách nhiệm và khóa chính |
| --- | --- |
| `User` | Danh tính nội bộ. UUID; email chuẩn hóa lowercase và unique; trạng thái tài khoản, tên hiển thị, thời điểm đóng. Không lưu mật khẩu vì sản phẩm chỉ dùng OAuth. |
| `AuthAccount` | Nối `User` với danh tính OAuth. Lưu `provider`, `providerAccountId`, thời điểm liên kết; unique `(provider, providerAccountId)`. Không dùng email làm định danh OAuth duy nhất. |
| `AuthSession` | Phiên web/API đã hash token, hạn dùng, thu hồi, lần sử dụng gần nhất và metadata thiết bị đã lọc. Index `(userId, expiresAt)` và partial index cho phiên chưa thu hồi. |
| `UserRole` | Vai trò bảo mật toàn hệ thống như `ADMIN`/`SUPPORT`. Quyền ứng viên và quyền tuyển dụng suy ra từ hồ sơ/thành viên tổ chức; `activeMode` chỉ điều khiển giao diện, không cấp quyền. |

Better Auth cần adapter lưu `User`/`AuthAccount`/`AuthSession` bền vững hoặc adapter ánh xạ tương đương. API refresh-token hiện tại phải được hợp nhất hoặc có FK/rotation rõ ràng để không tạo hai nguồn phiên không đồng bộ. Provider access token chỉ lưu nếu thật sự cần; nếu lưu phải mã hóa và có chính sách xóa.

### Ứng viên, hồ sơ và bằng chứng

| Bảng đích | Trường/quan hệ quan trọng |
| --- | --- |
| `TalentProfile` | Một hồ sơ dùng chung cho tìm việc nhân sự và freelance; unique `userId`; headline, summary, vị trí, URL avatar, trạng thái hiển thị, thời điểm cập nhật. Đây là khái niệm đích thay cho việc tách năng lực giữa `FreelancerProfile` và ứng viên tuyển dụng. |
| `WorkExperience` | `talentProfileId`, chức danh, đơn vị, loại hình, mô tả, `startedAt`, `endedAt`, `isCurrent`; check ngày kết thúc không trước ngày bắt đầu. |
| `Education` | Hồ sơ, trường, bằng cấp, chuyên ngành, ngày học, trạng thái; không nhét các mục học vấn vào JSON profile. |
| `Credential` | Chứng chỉ/bằng cấp, đơn vị cấp, mã chứng chỉ, URL xác minh, ngày cấp/hết hạn và trạng thái kiểm tra. Mã chứng chỉ unique theo issuer khi có dữ liệu. |
| `PortfolioItem` | Tác phẩm có URL, mô tả, thứ tự; kỹ năng gắn qua `PortfolioSkill` thay vì lưu danh sách tên không chuẩn hóa. |
| `Resume` / `ResumeVersion` | `Resume` là hồ sơ CV logic; mỗi lần upload tạo version bất biến với object key, checksum, MIME, size, parser version và trạng thái trích xuất. Ứng tuyển tham chiếu version cụ thể để CV đã gửi không đổi khi ứng viên upload bản mới. Text trích xuất là dữ liệu cá nhân, cần kiểm soát quyền truy cập/xóa. |
| `ProfileSkill` | Unique `(talentProfileId, skillId)`; proficiency 1–5, số năm kinh nghiệm, lần dùng gần nhất, nguồn (`SELF_REPORTED`, `ASSESSMENT`, `CREDENTIAL`, `EMPLOYER`) và mức xác thực. Không coi tự khai là kỹ năng đã xác minh. |
| `CandidatePreference` / `CandidateTargetRole` | Mục tiêu nghề nghiệp, loại việc, hình thức làm, mức lương tối thiểu + currency, nơi làm mong muốn và trạng thái tìm việc. Target role nối sang taxonomy `Occupation`. |

### Taxonomy nghề nghiệp và kỹ năng

| Bảng đích | Quy tắc |
| --- | --- |
| `Skill` | Tên chuẩn, slug unique, nhóm kỹ năng, mô tả, trạng thái hoạt động và phiên bản taxonomy. Tên hiển thị không dùng làm khóa. |
| `SkillAlias` | Bí danh/biến thể nhập liệu, lưu `normalizedAlias` unique để các biến thể được map về cùng skill sau khi rà dữ liệu. |
| `Occupation` | Vai trò nghề nghiệp chuẩn, mã taxonomy, tên chuẩn, nhóm nghề, locale và trạng thái. Cho phép job/goal map từ title tự do về vai trò chuẩn. |
| `OccupationSkill` | Unique `(occupationId, skillId)`; cấp độ mục tiêu, trọng số và mức bắt buộc. Đây là nguồn tính skill gap và thứ tự lộ trình. |

Taxonomy thay đổi theo thời gian nên có `taxonomyVersion`/`updatedAt`, trạng thái `active` và quy trình merge/alias. Không xóa cứng skill/occupation đã được job, profile hay assessment tham chiếu.

### Doanh nghiệp, việc làm và tìm kiếm

| Bảng đích | Trường/quan hệ quan trọng |
| --- | --- |
| `Organization` | Doanh nghiệp/đơn vị thuê, tách khỏi tài khoản recruiter. Tên pháp lý/hiển thị, slug, website, logo, ngành, quy mô, quốc gia, trạng thái xác minh. |
| `OrganizationMembership` | Nối user với organization; role (`OWNER`, `RECRUITER`, `HIRING_MANAGER`), status, thời điểm tham gia/rời; unique `(organizationId, userId)`. Mọi thao tác quản lý job/ứng viên kiểm tra membership. |
| `Job` | Nội dung đăng tuyển dùng chung cho `EMPLOYMENT` và `FREELANCE`; `organizationId`, `createdByUserId`, loại việc, title, description, currency, budget/salary, work mode, status, `publishedAt`, `closesAt`, `closedAt`. Owner là organization; người tạo chỉ là tác giả. |
| `JobSkill` | Unique `(jobId, skillId)`; required/optional, mức tối thiểu, trọng số. Không lưu `skills[]` dạng chuỗi trong Job. |
| `JobLocation` | Một job có thể có nhiều địa điểm; country code, region, city, timezone, loại `ONSITE/HYBRID/REMOTE`, tọa độ khi được phép. Dùng ISO country code, không parse địa điểm từ free text. |
| `JobStatusEvent` | Lịch sử append-only của `DRAFT → OPEN → PAUSED/CLOSED/EXPIRED`; actor, from/to, lý do, thời gian. Hữu ích cho audit và tính thời gian tuyển. |
| `SavedJob` | Unique `(talentProfileId, jobId)`; không tạo bản sao job. |
| `SavedSearch` | Chủ sở hữu, tên, query đã chuẩn hóa, nhóm job, loại hợp đồng, mức lương/budget, currency, work mode, alert frequency, enabled. `SavedSearchSkill` nối các skill; không lưu cả filter vào JSON nếu cần query/index. |
| `JobAlertDelivery` | Chống gửi lặp; unique `(savedSearchId, jobId)` hoặc khóa delivery tương đương, trạng thái gửi/thử lại và `sentAt`. |

**Tìm kiếm:** B-tree phục vụ status/category/date, organization/date và numeric filter; GIN `pg_trgm` hoặc full-text vector phục vụ tìm chuỗi con/title/description. Kết quả cần deterministic sort (ví dụ `publishedAt DESC, id DESC`) và keyset cursor khi dữ liệu lớn. Search engine ngoài chỉ thêm sau khi đo PostgreSQL không còn đáp ứng; PostgreSQL vẫn là nguồn dữ liệu chuẩn.

### Ứng tuyển và tuyển dụng

| Bảng đích | Trường/quan hệ quan trọng |
| --- | --- |
| `JobApplication` | Candidate + job, trạng thái hiện tại, cover letter, `resumeVersionId`, submitted/withdrawn timestamps; unique `(jobId, talentProfileId)`. Dùng một bảng cho apply vào việc nhân sự; proposal freelance vẫn là luồng riêng. |
| `ApplicationEvent` | Append-only: application, actor, from/to status, note, JSON metadata chỉ cho payload phụ, `createdAt`. Status hiện tại nằm trên application để query nhanh; event là lịch sử/audit. |
| `ApplicationNote` | Ghi chú riêng của recruiter, visibility, creator và timestamps; không trộn ghi chú nội bộ với cover letter hoặc trạng thái ứng viên. |
| `Interview` | Application, interviewer/member, startsAt dạng `timestamptz`, timezone hiển thị, duration dương, loại/hình thức, meeting link, trạng thái và kết quả riêng tư. |

`employerNote` dạng một cột trên application chỉ phù hợp demo: không có tác giả, lịch sử hay quyền visibility. Khi triển khai ghi chú tuyển dụng thật, chuyển sang `ApplicationNote`.

### Phát triển năng lực và học tập

| Bảng đích | Trường/quan hệ quan trọng |
| --- | --- |
| `CareerGoal` | Talent profile, target `Occupation`, thời hạn mong muốn, trạng thái và lý do. Một user có thể có nhiều mục tiêu nhưng chỉ một số mục tiêu active theo quy tắc sản phẩm. |
| `LearningResource` | Tài nguyên học có nguồn/provider, loại, title, URL canonical, ngôn ngữ, thời lượng, giá/miễn phí, license/source checkedAt và trạng thái còn hoạt động. Tách catalog khỏi lộ trình từng user. |
| `LearningPath` | Bản lộ trình có version, owner/source (`CURATED` hoặc `AI_GENERATED`), target occupation, title, description, trạng thái xuất bản. Bản đã được enroll không bị sửa âm thầm; thay đổi tạo version mới. |
| `LearningPathStep` | Unique `(learningPathId, position)`; skill mục tiêu, mục tiêu học, resource tùy chọn, thời lượng dự kiến, prerequisite step tùy chọn. |
| `LearningEnrollment` | Hồ sơ + phiên bản path + career goal, trạng thái, start/complete/pause timestamps; cho phép enroll lại bằng enrollment mới. |
| `LearningProgress` | Unique `(enrollmentId, learningPathStepId)`; trạng thái, percent 0–100, thời lượng học, started/completed, phản hồi. |
| `LearningActivity` | Log append-only cho bắt đầu/tiếp tục/hoàn thành/bằng chứng; actor, thời gian, thời lượng, evidence URL/reference. Dùng để tính tiến độ và không mất lịch sử khi user cập nhật. |
| `SkillAssessment` | Hồ sơ, nguồn (`SELF`, `QUIZ`, `AI`, `EMPLOYER`), phiên bản rubric/model, trạng thái, điểm tổng và thời điểm. |
| `SkillAssessmentResult` | Unique `(assessmentId, skillId)`; score, level 1–5, confidence, evidence JSON đã schema-validate. Kết quả AI là đề xuất, không tự nâng `ProfileSkill.verifiedAt`. |

Roadmap hiện tại lưu toàn bộ item trong `LearningRoadmap.items JSON`. Đó là rào cản chính với tiến độ từng bước, báo cáo skill gap, resource catalog, versioning và thống kê học. Mô hình đích dùng các bảng trên; giữ JSON chỉ trong giai đoạn expand/backfill/contract, sau đó bỏ khi không còn client nào dùng.

### AI, recommendation và thông báo

| Bảng đích | Trách nhiệm |
| --- | --- |
| `AiConsentEvent` | Lưu lịch sử grant/revoke theo version, scope/task, thời điểm và chính sách; không upsert đè lịch sử consent cũ. |
| `AiAnalysis` | Tác vụ AI, owner, provider/model/version, trạng thái, input reference đã giảm thiểu dữ liệu, output có schema, error code, latency/token metadata và retention timestamp. Không lưu secret hoặc raw CV ngoài nhu cầu có consent. |
| `AiUsageEvent` | Một lần gọi cho cost/quota/audit; user, task, model, token counts, cost estimate, outcome, createdAt. `AiDailyUsage` có thể tiếp tục làm counter cache unique `(userId, usageDate)`. |
| `JobRecommendation` | Tùy chọn lưu snapshot candidate/job/modelVersion, score, reason codes, generatedAt, expiresAt; unique theo bộ khóa. Không coi score là quyết định tuyển dụng và không lưu giải thích chứa dữ liệu nhạy cảm. |
| `Notification` / `NotificationOutbox` | In-app event và delivery retry tách biệt; outbox có status, attempts, nextAttemptAt, deliveredAt, idempotency. |

### Freelance, giao dịch và vận hành

Giữ các miền hiện có `Proposal`, `ProposalOffer`, `Contract`, `Milestone`, `TimeEntry`, `ContractCancellationRequest`, `Conversation`, `Message`, `Review`, `Wallet`, `LedgerTransaction`, `Payment`, `StripeWebhookEvent`, `Report` và `AuditLog`. Freelance job dùng chung bảng `Job`, nhưng ứng tuyển nhân sự và proposal freelance là hai aggregate khác nhau.

Ví hiện tại là mô phỏng với số dư cache và ledger signed. Trước khi xử lý tiền thật cần thay bằng ledger double-entry bất biến: `LedgerAccount`, `JournalTransaction` (unique idempotency/external reference) và `JournalEntry` với amount dương + debit/credit; tổng debit phải bằng credit theo currency trong một transaction. Không bật thanh toán thật bằng schema ví hiện tại.

## 4. Chuẩn cột, khóa và constraint

- Khóa chính UUID; khóa ngoại cùng kiểu UUID. Không dùng email, tên kỹ năng hay slug làm foreign key.
- Thời điểm dùng `timestamptz(3)` lưu UTC; ngày chỉ có ngày dùng `date`. Với model Prisma, khai báo `@db.Timestamptz(3)`. Chuyển schema timestamp hiện tại cần migration đổi nghĩa dữ liệu riêng, không sửa trong migration hardening.
- Tiền lưu `numeric/Decimal` cùng `currency CHAR(3)`; không dùng `float/double`. Số tiền journal dương, chiều tiền thể hiện bằng debit/credit.
- Bảng nghiệp vụ có `createdAt`, `updatedAt`; lịch sử/event có `createdAt` bất biến. Dữ liệu cần ẩn dùng `deletedAt`/status khi phải giữ quan hệ và audit.
- Cascade chỉ dùng cho dữ liệu con không có ý nghĩa độc lập như join table/preference. Restrict/SetNull cho application, contract, resume version, payment, ledger, audit và credential cần giữ lịch sử.
- Core facts có cột chuẩn hóa; JSONB chỉ cho AI payload, metadata thay đổi hoặc snapshot có schema version.
- Unique chính: OAuth provider identity; email lowercase; organization membership; profile/user; job/applicant; saved job; skill/profile; skill/job; path/version/step position; enrollment/step progress; idempotency key; review/contract/reviewer.
- Check chính: min ≤ max; số tiền > 0; percent 0–100; proficiency/rating trong miền; date ranges hợp lệ; interview duration > 0.
- Index ghép theo đúng `WHERE + ORDER BY`: `(status, category, publishedAt, id)`, `(organizationId, createdAt)`, `(talentProfileId, createdAt)`, `(jobId, status, createdAt)`, `(applicationId, startsAt)`, `(learningEnrollmentId, status)`. Thêm index foreign key ở bảng con khi không được bao phủ bởi unique/index đầu cột.
- Dùng partial unique/index cho hàng active/pending khi semantics rõ; dùng `CREATE INDEX CONCURRENTLY` cho bảng lớn trong release riêng vì không chạy trong transaction thông thường.

## 5. Quy tắc nghiệp vụ database phải hỗ trợ

1. Tìm việc chỉ trả job `OPEN`, đã publish và chưa quá hạn; sort ổn định theo thời điểm publish và ID.
2. Match skill dựa trên taxonomy/alias và `JobSkill`, không so chuỗi tự do ở từng endpoint.
3. Một application cho mỗi candidate/job. Mọi status change ghi `ApplicationEvent` trong cùng transaction.
4. Một `LearningProgress` cho mỗi enrollment/step. Activity append-only; complete cùng cập nhật completion time.
5. Kỹ năng có thể đến từ nhiều nguồn; mức xác minh không bị kết quả AI ít tin cậy ghi đè.
6. Quyền ứng viên, recruiter và admin dựa trên profile/membership/RBAC; `activeMode` không phải authorization.
7. Thao tác nhiều aggregate cần transaction và idempotency ở boundary; outbox cho email/event ra ngoài database.

## 6. Chuyển từ schema hiện tại

Schema Prisma hiện tại đã có nền: `User`, `FreelancerProfile`, `ClientProfile`, `Skill`, `FreelancerSkill`, `Resume`, `PortfolioItem`, `Job`, `HiringApplication`, `Interview`, `Proposal`/`Contract`, AI, thông báo, thanh toán mô phỏng và audit. Đây là **mô hình đích triển khai theo giai đoạn**, không phải yêu cầu drop/recreate database.

| Đang có | Mô hình đích | Cách chuyển an toàn |
| --- | --- | --- |
| `FreelancerProfile` + `HiringApplication.applicantUserId` | `TalentProfile` + `JobApplication.talentProfileId` | Tạo profile một-một cho user hiện có; backfill FK; dual-read/write; rồi đổi API và xóa cột cũ ở release sau. |
| `ClientProfile` per user | `Organization` + `OrganizationMembership` | Tạo organization một người từ mỗi ClientProfile; gắn Job vào organization; hỗ trợ nhiều recruiter trước khi bỏ quan hệ cũ. |
| `Resume` một bản mutable | `Resume` + `ResumeVersion` bất biến | Tạo version đầu từ mỗi CV hiện có; ứng tuyển mới lưu version; giữ resumeId cũ hết thời gian retention. |
| Skill names + `level` int | `Skill` + alias/taxonomy + `ProfileSkill`/`JobSkill` có nguồn và tiêu chí | Normalize/merge tên trùng có báo cáo đối chiếu; backfill trước khi thêm unique lowercase. Không tự merge chỉ dựa trên lowercase. |
| `LearningRoadmap.items` JSON | Career goal, path/version/step/enrollment/progress | Backfill JSON bằng script idempotent, đối chiếu số item; dual-write/read; sau đó bỏ JSON trong migration riêng. |
| `HiringApplication.status` hiện tại | Application + event history | Tạo event khởi tạo từ status/createdAt; thêm event cho mỗi lần chuyển trạng thái; không bịa lại lịch sử cũ. |
| OAuth identity nối bằng email | `AuthAccount(provider, providerAccountId)` | Web cần chuyển provider subject qua backend an toàn hoặc dùng adapter chung; chỉ map tài khoản cũ sau khi xác minh ownership, không auto-link email chưa verify. |

Mỗi giai đoạn theo **expand → backfill → dual-read/write → cutover → contract**. Mỗi migration cần backup/restore rehearsal, đối chiếu số lượng bản ghi, kế hoạch rollback và không đổi API cùng lúc với drop column.

## 7. Phần đã có và phần thiết kế đích chưa triển khai

`prisma/schema.prisma` khai báo các model hiện tại và phần mở rộng theo thiết kế này; migration `0008` gia cố schema cũ, migration `0009` bổ sung các bảng domain. `0009` chưa được áp dụng vào database và các API hiện tại chưa dual-write/backfill sang các model mới. Vì thế không nên migrate production như một bước đơn lẻ; cần tách rollout/backfill theo từng domain như bảng ở mục 6.

Phạm vi `0009` ưu tiên schema nghiệp vụ tìm việc và phát triển năng lực. OAuth provider identity/session theo adapter Better Auth, event lịch sử consent/chi phí AI, recommendation snapshots và ledger double-entry vẫn là các phần thiết kế cho release riêng; chúng chưa được khai báo trong Prisma hiện tại. Ví tiếp tục chỉ dùng ở chế độ mô phỏng cho tới khi hoàn tất ledger mới.
