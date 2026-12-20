package com.timkiemvieclam.fragment;

import com.android.volley.Request;
import com.timkiemvieclam.activity.JobDetailsActivity;
import com.timkiemvieclam.model.Job;
import com.timkiemvieclam.network.ApiClient;
import com.timkiemvieclam.network.SessionStore;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Tải và cập nhật việc đã lưu theo tài khoản, đồng bộ trạng thái với API.
 */
final class SavedJobsController {
    private final ActivityFragment owner;
    SavedJobsController(ActivityFragment owner) { this.owner = owner; }

    void loadSaved() {
        if (!owner.isAdded() || owner.getView() == null || owner.heading == null) return;
        // API trả quan hệ lưu kèm job; chấp nhận cả response lồng `job` lẫn bản ghi job trực tiếp.
        owner.heading.setText("Việc làm đã lưu");
        ApiClient.request(owner.requireContext(), Request.Method.GET, "jobs/saved?page=1&limit=100", null, true, response -> {
            if (!owner.isAdded() || owner.getView() == null) return;
            JSONArray items = ApiClient.items(response);
            owner.records.clear();
            owner.rows.clear();
            for (int i = 0; i < items.length(); i++) { JSONObject entry = items.optJSONObject(i); JSONObject job = entry == null ? null : entry.optJSONObject("job"); if (job == null) job = entry; if (job != null) { owner.records.add(job); owner.rows.add(job.optString("title") + "\n" + owner.company(job) + " · " + job.optString("location", "")); } }
            if (owner.rows.isEmpty()) owner.showEmpty("Bạn chưa lưu việc làm nào.\nLưu những công việc phù hợp để xem lại sau.", "Danh sách việc làm");
            else owner.showList();
            if (owner.adapter != null) owner.adapter.notifyDataSetChanged();
            owner.finishPullToRefresh();
        }, owner::failLoad);
    }

    void loadSavedDetails(Job selectedJob) {
        selectedJob.saved = true;
        showSavedDetails(selectedJob);
    }

    private void showSavedDetails(Job job) {
        android.content.Intent intent = JobDetailsActivity.intent(owner.requireContext(), job);
        intent.putExtra("saved", true);
        owner.startActivity(intent);
    }
    void removeSavedJob(Job job) {
        if (SessionStore.accessToken(owner.requireContext()).isEmpty()) { owner.promptProfile("bỏ lưu việc"); return; }
        ApiClient.request(owner.requireContext(), Request.Method.DELETE, "jobs/" + job.id + "/save", null, true,
                response -> {
                    if (!owner.isAdded() || owner.getView() == null) return;
                    owner.toast("Đã bỏ lưu việc.");
                    owner.refresh();
                }, error -> { if (owner.isAdded() && owner.getView() != null) owner.fail(error); });
    }

}
