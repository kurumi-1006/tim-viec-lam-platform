# Navi, trợ lý nghề nghiệp trên Android

Navi là trợ lý hội thoại dành cho ứng viên trong ứng dụng Android. API hội thoại được đăng ký trên Mobile API tại `/api/v1/mobile/ai`; Web API không đăng ký controller AI. Giao diện web không hiển thị cửa sổ Navi, công cụ AI trong dashboard hoặc gợi ý việc làm AI.

## Phạm vi hỗ trợ

Navi hỗ trợ người dùng tìm việc làm tuyển dụng, hiểu kỹ năng trong hồ sơ, xem trạng thái các đơn đã ứng tuyển và chuẩn bị cho bước tiếp theo. Câu trả lời có thể dùng tiêu đề hồ sơ, giới thiệu, kỹ năng, số lượng đơn theo trạng thái và tối đa sáu tin tuyển dụng đang mở phù hợp. Mobile API chỉ lấy tin `EMPLOYMENT` bằng VND. Khi câu hỏi liên quan đến tin tuyển dụng, ứng dụng có thể hiển thị các tin thật do API trả về để người dùng mở chi tiết.

Navi không nộp hồ sơ thay người dùng, không sửa hồ sơ, không liên hệ nhà tuyển dụng và không đảm bảo người dùng sẽ được tuyển. Mô hình chỉ nhận ngữ cảnh đã xác minh mà backend cung cấp. Nếu DeepSeek không khả dụng, backend trả hướng dẫn dự phòng dựa trên cùng ngữ cảnh thay vì bịa dữ liệu.

## API Android sử dụng

Các endpoint dưới đây dùng base path `/api/v1/mobile`, cần JWT và consent hiện hành, trừ khi ghi khác.

| Method | Path | Mục đích |
| --- | --- | --- |
| `GET` / `POST` | `/ai/consent` | Đọc hoặc ghi sự đồng ý xử lý dữ liệu hội thoại. |
| `DELETE` | `/ai/data` | Xóa dữ liệu AI của tài khoản. |
| `GET` / `POST` | `/ai/chat/conversations` | Liệt kê hoặc tạo hội thoại ứng viên. Mobile API tự đặt chế độ ứng viên ở server. |
| `GET` / `POST` | `/ai/chat/conversations/:id/messages` | Tải tin nhắn hoặc gửi câu hỏi cho hội thoại thuộc người dùng hiện tại. |
| `DELETE` | `/ai/chat/conversations/:id` | Xóa hội thoại thuộc tài khoản. |
| `POST` / `DELETE` | `/ai/resumes` và `/ai/resumes/:id` | Lưu hoặc xóa CV được ứng dụng dùng khi ứng tuyển. Phân tích CV không nằm trong luồng Android hiện tại. |

Nội dung câu hỏi tối đa 2.000 ký tự. Mỗi tài khoản có giới hạn gửi ở repository và giới hạn request ở API. Một hội thoại chỉ tạo một câu trả lời tại một thời điểm. Backend kiểm tra chủ sở hữu hội thoại trước khi đọc, gửi hoặc xóa dữ liệu.

## Quyền riêng tư

Khi mở Navi, Android đọc consent từ backend. Nếu người dùng chưa đồng ý hoặc phiên bản consent đã đổi, ứng dụng yêu cầu xác nhận trước khi tải lịch sử hay gửi nội dung. Thu hồi consent sẽ xóa hội thoại theo quy tắc backend. Khóa DeepSeek chỉ được đọc ở máy chủ và không được đóng gói vào APK.

## Cấu hình DeepSeek

Mobile API đọc `DEEPSEEK_API_KEY`, `DEEPSEEK_BASE_URL` và `DEEPSEEK_MODEL`. Trong Docker Compose, các biến này chỉ được truyền vào service `api-mobile`. Nếu chưa có key, Navi vẫn có câu trả lời dự phòng theo dữ liệu ứng viên đã xác minh. Không cần thêm key vào Android Gradle hay `BuildConfig`.

## Cấu trúc code

| File | Trách nhiệm |
| --- | --- |
| `src/modules/ai/ai.module.ts` | Gắn controller AI vào Mobile API. |
| `src/modules/ai/ai-core.module.ts` | Cung cấp nghiệp vụ AI để xử lý chat và dọn dữ liệu khi đóng tài khoản. Module này không đăng ký route. |
| `src/modules/ai/controllers/ai.controller.ts` | Xác thực các yêu cầu consent, CV và hội thoại. |
| `src/modules/ai/services/ai-chat.service.ts` | Kiểm consent, quyền sở hữu, giới hạn gửi, gọi Navi prompt và lưu câu trả lời. |
| `src/modules/ai/services/ai-chat-helpers.ts` | Prompt Navi, gợi ý câu hỏi, câu trả lời dự phòng và định dạng tin tuyển dụng liên quan. |
| `src/modules/ai/services/deepseek.service.ts` | Gọi DeepSeek theo cấu hình server và kiểm tra phản hồi. |
| `src/modules/ai/repositories/ai-chat-context.repository.ts` | Chọn thông tin hồ sơ, đơn ứng tuyển và tin tuyển dụng được phép đưa vào ngữ cảnh. |
| `src/modules/ai/repositories/ai-chat.repository.ts` | Lưu, tải và xóa hội thoại theo chủ sở hữu. |
| `mobile/app/src/main/java/com/timkiemvieclam/activity/AiAssistantActivity.java` | Giao diện Navi, consent, gửi câu hỏi và nhận phản hồi. |
| `mobile/app/src/main/java/com/timkiemvieclam/AiAssistantHistoryController.java` | Danh sách, mở lại và xóa hội thoại trong Android. |
