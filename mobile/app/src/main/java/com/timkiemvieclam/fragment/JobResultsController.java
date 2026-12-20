package com.timkiemvieclam.fragment;

import android.content.Context;
import android.text.TextUtils;
import android.net.Uri;
import android.view.View;

import com.android.volley.Request;
import com.timkiemvieclam.model.Job;
import com.timkiemvieclam.network.ApiClient;
import com.timkiemvieclam.network.SessionStore;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.LinkedHashSet;

/**
 * Điều phối tải và lọc kết quả tìm kiếm công khai cho ứng viên.
 * JobsFragment gọi class này khi query, địa điểm hoặc bộ lọc thay đổi; controller gửi GET,
 * chuyển JSON thành Job rồi nhờ Fragment cập nhật adapter và trạng thái giao diện.
 * Tách request/response khỏi Fragment để phần UI tập trung vào view và thao tác người dùng.
 */
final class JobResultsController {
    // Fragment sở hữu danh sách, bộ lọc, loading/error và adapter cần cập nhật.
    private final JobsFragment owner;
    // Mỗi lần tìm mới tăng số thứ tự để phản hồi chậm của truy vấn cũ không ghi đè kết quả mới.
    private int requestGeneration;

    /** Giữ tham chiếu tới Fragment đang yêu cầu kết quả để cập nhật đúng màn hình. */
    JobResultsController(JobsFragment owner) {
        this.owner = owner;
    }

    /** Tạo query API từ từ khóa và filter hiện tại, sau đó hiển thị kết quả hoặc trạng thái lỗi. */
    void loadJobs(String query) {
        loadJobs(query, true);
    }

    void loadJobs(String query, boolean showLoading) {
        // Tìm kiếm mobile chỉ dành cho việc làm; API mobile cũng tự áp dụng giới hạn này.
        Context context = owner.getContext();
        if (context == null || owner.getView() == null || owner.caption == null) return;
        final int generation = ++requestGeneration;
        final boolean hasSession = !SessionStore.accessToken(context).trim().isEmpty();
        if (showLoading || owner.visibleJobs.isEmpty()) {
            owner.caption.setText(" ");
            owner.showLoadingSkeleton();
        }
        owner.heading.setText("Tìm công việc phù hợp");
        if (owner.searchSubtitle != null) {
            owner.searchSubtitle.setText("Chọn vị trí và khám phá cơ hội đang tuyển.");
        }
        owner.createJobButton.setVisibility(View.GONE);
        if (owner.adapter != null) owner.adapter.setAllowSave(true);
        if (owner.filterButton != null) owner.filterButton.setVisibility(View.VISIBLE);
        owner.updateFilterButton();
        owner.locationSearch.setVisibility(View.VISIBLE);
        // Mobile chỉ tìm việc làm thông thường; backend mobile cũng áp dụng giới hạn category.
        // Giới hạn category giữ mobile ở phạm vi app tìm việc; không tải tin freelance từ API dùng chung.
        String path = "jobs?category=EMPLOYMENT&page=1&limit=100";
        if (!TextUtils.isEmpty(query)) {
            // Uri.encode không làm mất từ khóa trong tình huống mã hóa lỗi; chuỗi sẽ được gửi an toàn qua query.
            path += "&q=" + Uri.encode(query);
        }
        String locationQuery = owner.locationSearch == null
                ? ""
                : owner.locationSearch.getText().toString().trim();
        if (!locationQuery.isEmpty() && !"Tất cả địa điểm".equals(locationQuery)) {
            path += "&location=" + Uri.encode(locationQuery);
        }
        if (!owner.selectedJobType.isEmpty()) path += "&employmentType=" + owner.selectedJobType;
        if (!owner.selectedArrangement.isEmpty()) path += "&workArrangement=" + owner.selectedArrangement;
        if (!owner.selectedCurrency.isEmpty()) path += "&currency=" + owner.selectedCurrency;
        if (!owner.selectedIndustry.isEmpty()) {
            path += "&industry=" + Uri.encode(owner.selectedIndustry);
        }
        if (!owner.selectedExperience.isEmpty()) path += "&experience=" + owner.selectedExperience;
        if (!owner.selectedAmountMin.isEmpty()) path += "&amountMin=" + owner.selectedAmountMin;
        if (!owner.selectedAmountMax.isEmpty()) path += "&amountMax=" + owner.selectedAmountMax;

        // Đây là GET công khai nên authenticated=false để khách vẫn xem được danh sách việc.
        // Tìm kiếm đọc dữ liệu công khai; token chỉ cần cho thao tác riêng như lưu việc bên dưới.
        ApiClient.request(context, Request.Method.GET, path, null, false, response -> {
            // Volley trả kết quả trên luồng giao diện, nhưng Fragment có thể đã rời màn hình.
            // Kiểm tra vòng đời trước khi đọc SessionStore hoặc cập nhật bất kỳ View nào.
            if (!canRender(generation)) return;
            owner.hideLoadingSkeleton();
            JSONArray items = ApiClient.items(response);
            owner.visibleJobs.clear();
            // Tập hợp địa điểm/ngành duy nhất trong response để dùng cho các lựa chọn bộ lọc.
            LinkedHashSet<String> locations = new LinkedHashSet<>();
            LinkedHashSet<String> industries = new LinkedHashSet<>();
            if (items != null) {
                for (int i = 0; i < items.length(); i++) {
                    JSONObject item = items.optJSONObject(i);
                    if (item == null) continue;
                    String companyLocation = item.optString("location", "").trim();
                    if (!companyLocation.isEmpty()) locations.add(companyLocation);
                    JSONArray jobLocations = item.optJSONArray("locations");
                    if (jobLocations != null) {
                        for (int j = 0; j < jobLocations.length(); j++) {
                            JSONObject place = jobLocations.optJSONObject(j);
                            if (place == null) continue;
                            String city = place.optString("city", "").trim();
                            String region = place.optString("region", "").trim();
                            if (!city.isEmpty()) locations.add(city);
                            if (!region.isEmpty()) locations.add(region);
                        }
                    }
                    JSONObject organization = item.optJSONObject("organization");
                    if (organization != null) {
                        String industry = organization.optString("industry", "").trim();
                        if (!industry.isEmpty()) industries.add(industry);
                    }
                    if (item.optBoolean("isRemote", false)) locations.add("Từ xa");
                    // Bỏ dữ liệu ngoài phạm vi app nếu API trả kèm loại việc khác.
                    if (!"EMPLOYMENT".equals(item.optString("category"))) continue;
                    owner.visibleJobs.add(new Job(item));
                }
            }
            if (owner.availableLocations.isEmpty()) {
                owner.availableLocations.clear();
                owner.availableLocations.addAll(locations);
            }
            if (owner.availableIndustries.isEmpty()) {
                owner.availableIndustries.clear();
                owner.availableIndustries.addAll(industries);
            }
            JSONObject meta = response.optJSONObject("meta");
            int total = meta == null ? owner.visibleJobs.size() : meta.optInt("total", owner.visibleJobs.size());
            owner.adapter.notifyDataSetChanged();
            owner.resultsCount.setText(String.format(java.util.Locale.getDefault(), "%,d kết quả", total));
            owner.resultsLocation.setText(locationQuery.isEmpty() || "Tất cả địa điểm".equals(locationQuery)
                    ? "Tất cả địa điểm" : locationQuery);
            owner.caption.setText("Việc làm phù hợp");
            if (owner.visibleJobs.isEmpty()) {
                owner.setEmptyState("Chưa tìm thấy việc phù hợp",
                        "Thử đổi từ khóa, địa điểm hoặc bộ lọc để xem thêm cơ hội.",
                        "Tìm lại", true);
                owner.emptyAction.setOnClickListener(v -> loadJobs(owner.search.getText().toString().trim()));
            }
            if (hasSession) owner.loadSavedFlags();
            owner.finishPullToRefresh();
        }, error -> {
            if (!canRender(generation)) return;
            if (owner.caption != null) owner.caption.setText(" ");
            owner.setEmptyState("Không thể kết nối",
                    "Vui lòng kiểm tra kết nối mạng và thử lại.", "Thử kết nối lại", true);
            owner.emptyAction.setOnClickListener(v -> loadJobs(owner.search.getText().toString().trim()));
            owner.showError("Không tải được việc", error);
            owner.finishPullToRefresh();
        });
    }

    /** Xác nhận rằng phản hồi thuộc truy vấn mới nhất và Fragment còn View để cập nhật. */
    private boolean canRender(int generation) {
        return isResponseCurrent(generation, requestGeneration, owner.isAdded(), owner.getView() != null);
    }

    /** Quy tắc thuần để kiểm thử phản hồi cũ hoặc Fragment đã tháo khỏi màn hình bị bỏ qua. */
    static boolean isResponseCurrent(int responseGeneration, int currentGeneration,
                                     boolean fragmentAttached, boolean viewAvailable) {
        return responseGeneration == currentGeneration && fragmentAttached && viewAvailable;
    }
}
