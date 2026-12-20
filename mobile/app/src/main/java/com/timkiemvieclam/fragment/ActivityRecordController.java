package com.timkiemvieclam.fragment;

import androidx.appcompat.app.AlertDialog;

import com.android.volley.Request;
import com.timkiemvieclam.helper.LocalizedAlertDialogBuilder;
import com.timkiemvieclam.helper.StatusLabels;
import com.timkiemvieclam.network.ApiClient;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * Chuyển đơn ứng tuyển từ JSON API thành hàng hiển thị và thao tác lịch sử.
 * Fragment sở hữu danh sách và tải lại dữ liệu; controller này xử lý nội dung
 * chi tiết cùng việc rút đơn theo trạng thái nghiệp vụ mà backend cho phép.
 */
final class ActivityRecordController {
    // Fragment sở hữu hai danh sách song song: JSON gốc để mở chi tiết và nhãn để hiển thị.
    private final ActivityFragment owner;

    /** Nhận Fragment đang hiển thị lịch sử để cập nhật cùng nguồn dữ liệu. */
    ActivityRecordController(ActivityFragment owner) {
        this.owner = owner;
    }

    /** Chuyển đơn ứng tuyển API thành dữ liệu lưu trữ và một dòng nhãn cho danh sách. */
    void addApplication(JSONObject application) {
        // Lưu cùng JSON gốc để khi người dùng mở hàng có thể đọc cover letter, CV và lịch phỏng vấn.
        owner.records.add(application);
        JSONObject job = application.optJSONObject("job");
        String title = job == null
                ? "Đơn ứng tuyển"
                : job.optString("title", "Đơn ứng tuyển");
        owner.rows.add(title + "\nTrạng thái: "
                + StatusLabels.label(owner.requireContext(), application.optString("status", "SUBMITTED")));
    }

    /** Hiển thị chi tiết đơn; chỉ thêm dữ liệu CV/phỏng vấn khi API thực sự trả về. */
    void showApplication(JSONObject application) {
        // Ghép thông tin chi tiết tùy dữ liệu API có trả về; không giả định mọi đơn đều đã có CV/phỏng vấn.
        JSONObject job = application.optJSONObject("job");
        String title = job == null
                ? "Đơn ứng tuyển"
                : job.optString("title", "Đơn ứng tuyển");
        String status = application.optString("status", "SUBMITTED");
        StringBuilder message = new StringBuilder("Trạng thái: ")
                .append(StatusLabels.label(owner.requireContext(), status))
                .append("\n\nThư ứng tuyển:\n")
                .append(application.optString("coverLetter", ""));
        JSONObject resume = application.optJSONObject("resume");
        if (resume != null) {
            message.append("\n\nCV đính kèm: ")
                    .append(resume.optString("fileName", "Đã đính kèm"));
        }
        JSONArray interviews = application.optJSONArray("interviews");
        if (interviews != null && interviews.length() > 0) {
            JSONObject interview = interviews.optJSONObject(0);
            if (interview != null) {
                message.append("\n\nPhỏng vấn: ")
                        .append(interview.optString("startsAt", ""))
                        .append(" · ")
                        .append(interview.optString("durationMinutes", "30"))
                        .append(" phút")
                        .append(interview.optString("meetingUrl", "").isEmpty()
                                ? ""
                                : "\n" + interview.optString("meetingUrl"));
            }
        }

        AlertDialog.Builder dialog = new LocalizedAlertDialogBuilder(
                owner.requireContext())
                .setTitle(title)
                .setMessage(message.toString());
        // Đơn đã kết thúc hoặc đã được rút không còn hiển thị hành động rút lần nữa.
        if (!"HIRED".equals(status) && !"REJECTED".equals(status)
                && !"WITHDRAWN".equals(status)) {
            dialog.setPositiveButton("Rút hồ sơ", (d, w) -> confirmWithdraw(application));
            dialog.setNegativeButton("Đóng", null);
        } else {
            dialog.setPositiveButton("Đóng", null);
        }
        dialog.show();
    }

    private void confirmWithdraw(JSONObject application) {
        // Người dùng cần xác nhận trước khi chuyển trạng thái; backend vẫn là nơi quyết định chuyển trạng thái hợp lệ.
        new LocalizedAlertDialogBuilder(owner.requireContext())
                .setTitle("Rút đơn ứng tuyển?")
                .setMessage("Nhà tuyển dụng sẽ không tiếp tục xử lý hồ sơ này.")
                .setPositiveButton("Rút hồ sơ", (confirm, choice) -> {
                    JSONObject body = new JSONObject();
                    try {
                        // API nhận trạng thái chuẩn WITHDRAWN; nhãn tiếng Việt chỉ dùng cho phần trình bày.
                        body.put("status", "WITHDRAWN");
                    } catch (JSONException ignored) {
                        // Không gửi yêu cầu rút đơn nếu payload bị lỗi; giữ nguyên trạng thái đơn ở máy chủ.
                        owner.toast("Không thể chuẩn bị yêu cầu rút hồ sơ. Vui lòng thử lại.");
                        return;
                    }
                    ApiClient.request(owner.requireContext(), Request.Method.PATCH,
                            "applications/" + application.optString("id") + "/status",
                            body, true,
                            response -> {
                                if (!owner.isAdded() || owner.getView() == null) return;
                                // Nạp lại danh sách từ API để trạng thái và bộ lọc hiển thị cùng nguồn dữ liệu chuẩn.
                                owner.toast("Đã rút đơn ứng tuyển.");
                                owner.refresh();
                            }, error -> {
                                if (owner.isAdded() && owner.getView() != null) owner.fail(error);
                            });
                })
                .setNegativeButton("Giữ đơn", null)
                .show();
    }
}
