package com.timkiemvieclam.fragment;

import android.content.Context;
import com.android.volley.Request;
import com.timkiemvieclam.activity.JobDetailsActivity;
import com.timkiemvieclam.activity.MainActivity;
import com.timkiemvieclam.helper.AppFeedback;
import com.timkiemvieclam.model.Job;
import com.timkiemvieclam.network.ApiClient;
import com.timkiemvieclam.network.SessionStore;

import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Điều phối lưu/bỏ lưu việc; API xác nhận trạng thái cuối cùng thay vì UI tự giả định thành công.
 */
final class JobInteractionController {
    // Fragment giữ danh sách và view; controller chỉ thực hiện tương tác với việc làm qua API.
    private final JobsFragment owner;
    // Ngăn phản hồi của lần tải cờ lưu cũ cập nhật danh sách sau một lần tải mới hơn.
    private int savedFlagsGeneration;

    /** Gắn controller với màn tìm việc đang sở hữu các kết quả được tương tác. */
    JobInteractionController(JobsFragment owner) {
        this.owner = owner;
    }

    /**
     * Tải các tin đã lưu của tài khoản và đánh dấu những tin tương ứng đang hiện trên màn hình.
     * Kết quả tìm kiếm vẫn công khai; API danh sách đã lưu chỉ được gọi khi có access token.
     */
    void loadSavedFlags() {
        Context context = owner.getContext();
        if (context == null || owner.getView() == null || SessionStore.accessToken(context).isEmpty()) return;
        final int generation = ++savedFlagsGeneration;
        ApiClient.request(context, Request.Method.GET,
                "jobs/saved?page=1&limit=100", null, true, response -> {
                    if (!owner.isAdded() || owner.getView() == null || generation != savedFlagsGeneration) return;
                    JSONArray items = ApiClient.items(response);
                    if (items != null) {
                        for (int i = 0; i < items.length(); i++) {
                            JSONObject row = items.optJSONObject(i);
                            JSONObject savedJob = row == null ? null : row.optJSONObject("job");
                            String id = savedJob != null ? savedJob.optString("id")
                                    : row == null ? "" : row.optString("id");
                            for (Job job : owner.visibleJobs) {
                                if (job.id.equals(id)) job.saved = true;
                            }
                        }
                    }
                    if (owner.adapter != null) owner.adapter.notifyDataSetChanged();
                }, error -> { });
    }

    /** Mở màn chi tiết dùng chung; khách chưa đăng nhập vẫn được xem thông tin công khai. */
    void showJob(Job job) {
        // Mọi thẻ việc làm đi tới cùng một Activity chi tiết để giữ thống nhất hành vi và giao diện.
        android.content.Intent intent = JobDetailsActivity.intent(owner.requireContext(), job);
        intent.putExtra("saved", job.saved);
        owner.startActivity(intent);
    }

    /** Lưu hoặc bỏ lưu qua API; nếu chưa đăng nhập thì yêu cầu đăng nhập trước thao tác ghi. */
    void toggleSaved(Job job) {
        // Lưu/bỏ lưu là thao tác ghi gắn với tài khoản; quyền xem tin công khai không cấp quyền ghi.
        if (SessionStore.accessToken(owner.requireContext()).isEmpty()) {
            promptLogin("lưu việc");
            return;
        }
        int method = job.saved ? Request.Method.DELETE : Request.Method.POST;
        ApiClient.request(owner.requireContext(), method, "jobs/" + job.id + "/save", null, true,
                response -> {
                    if (!owner.isAdded() || owner.getView() == null) return;
                    // Chỉ đảo trạng thái cục bộ sau khi API xác nhận thành công.
                    job.saved = !job.saved;
                    if (owner.adapter != null) owner.adapter.notifyDataSetChanged();
                    toast(job.saved ? "Đã lưu việc làm." : "Đã bỏ lưu việc làm.");
                }, error -> {
                    if (owner.isAdded() && owner.getView() != null) owner.showError("Không cập nhật được việc đã lưu", error);
                });
    }

    /** Giải thích hành động cần tài khoản và đưa người dùng sang trang đăng nhập/tài khoản. */
    void promptLogin(String action) {
        new com.timkiemvieclam.helper.LocalizedAlertDialogBuilder(owner.requireContext())
                .setTitle("Cần đăng nhập")
                .setMessage("Đăng nhập ở trang Hồ sơ để " + action + ".")
                .setPositiveButton("Đến Hồ sơ", (dialog, which) -> {
                    if (owner.getActivity() instanceof MainActivity) {
                        ((MainActivity) owner.requireActivity()).openProfilePage();
                    }
                })
                .setNegativeButton("Để sau", null)
                .show();
    }

    /** Hiện phản hồi ngắn khi Fragment còn gắn với Activity. */
    private void toast(String message) {
        if (owner.isAdded() && owner.getView() != null) {
            AppFeedback.show(owner.requireView(), message);
        }
    }

}
