package com.timkiemvieclam.network;

import android.content.Context;

import com.android.volley.Request;
import com.android.volley.VolleyError;

import org.json.JSONObject;

/**
 * Hỏi Mobile API trước khi mở luồng ứng tuyển/lưu việc để báo lỗi nghiệp vụ sớm.
 * Đây chỉ là bước kiểm tra trải nghiệm; API ứng tuyển và lưu việc vẫn phải tự kiểm tra
 * quyền sở hữu, trạng thái tin và dữ liệu hiện tại vì điều kiện có thể đổi sau request này.
 */
public final class JobInteractionEligibilityClient {
    /** Kết quả kiểm tra sớm: đủ điều kiện, bị từ chối theo nghiệp vụ hoặc request gặp lỗi kỹ thuật. */
    public interface Listener {
        /** Gọi khi máy chủ cho phép mở bước ứng tuyển/lưu tiếp theo. */
        void onEligible();
        /** Gọi khi máy chủ trả lý do nghiệp vụ như tự ứng tuyển hoặc đã nộp hồ sơ. */
        void onRejected(String message);
        /** Gọi khi không nhận được phản hồi hợp lệ từ API. */
        void onFailure(VolleyError error);
    }

    private JobInteractionEligibilityClient() { }

    public static void check(Context context, String jobId, Listener listener) {
        // jobId là định danh tin; không suy luận điều kiện từ nhãn hay dữ liệu cache của UI.
        ApiClient.request(context, Request.Method.GET,
                "jobs/" + jobId + "/interaction-eligibility", null, true,
                response -> {
                    JSONObject result = ApiClient.data(response);
                    if (result != null && result.optBoolean("eligible", false)) {
                        listener.onEligible();
                    } else {
                        String reason = result == null ? "" : result.optString("reason", "");
                        listener.onRejected(messageFor(reason));
                    }
                }, listener::onFailure);
    }

    private static String messageFor(String reason) {
        switch (reason) {
            case "OWN_JOB": return "Bạn không thể ứng tuyển vào tin do chính mình đăng.";
            case "ALREADY_APPLIED": return "Bạn đã ứng tuyển công việc này rồi.";
            case "JOB_UNAVAILABLE": return "Tin tuyển dụng này đã đóng hoặc không còn nhận hồ sơ.";
            default: return "Chưa thể xác nhận điều kiện thực hiện. Vui lòng thử lại.";
        }
    }
}
