package com.timkiemvieclam.fragment;


import com.timkiemvieclam.activity.CompanyDetailsActivity;
import com.timkiemvieclam.activity.JobDetailsActivity;
import android.graphics.Typeface;
import android.os.Bundle;
import android.view.LayoutInflater;
import android.view.View;
import android.view.ViewGroup;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.widget.ImageView;

import androidx.annotation.NonNull;
import androidx.annotation.Nullable;
import androidx.core.content.ContextCompat;
import androidx.fragment.app.Fragment;
import androidx.swiperefreshlayout.widget.SwipeRefreshLayout;

import com.android.volley.Request;
import com.squareup.picasso.Callback;
import com.timkiemvieclam.activity.MainActivity;
import com.timkiemvieclam.R;
import com.timkiemvieclam.model.Job;
import com.timkiemvieclam.helper.SkeletonLoadingView;
import com.timkiemvieclam.helper.AppFeedback;
import com.timkiemvieclam.network.ApiClient;
import com.timkiemvieclam.network.RemoteImageLoader;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/** Trang chủ tải nội dung khám phá từ endpoint summary công khai của việc làm. */
public class HomeFragment extends Fragment {
    // Chứa các tin nổi bật; view này do Fragment sở hữu nên chỉ được dùng khi Fragment còn gắn màn hình.
    private LinearLayout featuredContainer;
    // Chứa tối đa sáu tin gần đây để Trang chủ không biến thành danh sách tìm kiếm dài.
    private LinearLayout recentContainer;
    // Chứa các thẻ công ty; danh sách đầy đủ được tải khi mở Trang chủ, không phụ thuộc đăng nhập.
    private LinearLayout companiesContainer;
    // Thông báo trạng thái tải, lỗi hoặc danh sách tin trống; chạm vào lỗi sẽ tải lại dữ liệu.
    private TextView status;
    // Tiêu đề chỉ hiện khi còn tin bên dưới nhóm nổi bật.
    private TextView recentHeading;
    // Nút mở rộng/thu gọn danh sách công ty ngay trong Trang chủ, không tạo Activity khác.
    private TextView companyToggle;
    // Phân biệt lần tải summary đầu tiên với lần làm mới để dùng skeleton hoặc giữ dữ liệu cũ.
    private boolean hasLoadedSummary;
    // Trạng thái trình bày cục bộ: false hiển thị tối đa bốn công ty, true hiển thị tất cả.
    private boolean showingAllCompanies;
    // Cho biết API công ty đã trả thành công; danh sách rỗng chỉ được coi là rỗng sau phản hồi này.
    private boolean hasLoadedCompanies;
    // Nhãn tổng số công ty do API trả về hoặc số công ty duy nhất dùng làm giá trị dự phòng.
    private TextView companyCount;
    private SwipeRefreshLayout refreshLayout;
    private int pendingRefreshRequests;
    private int summaryRequestGeneration;
    private int companiesRequestGeneration;
    // Các tin từ summary đã được chuẩn hóa thành Job để thẻ và màn hình chi tiết dùng chung dữ liệu.
    private final List<Job> jobs = new ArrayList<>();
    // Giữ JSON công ty vì card cần truyền scope và ID gốc khi mở hồ sơ doanh nghiệp.
    private final List<JSONObject> companies = new ArrayList<>();

    /** Tạo giao diện Trang chủ, nối sự kiện điều hướng và bắt đầu tải dữ liệu công khai. */
    @Nullable @Override
    public View onCreateView(@NonNull LayoutInflater inflater, @Nullable ViewGroup container,
                             @Nullable Bundle savedInstanceState) {
        View root = inflater.inflate(R.layout.fragment_home, container, false);
        refreshLayout = root.findViewById(R.id.home_refresh);
        refreshLayout.setColorSchemeResources(R.color.accent);
        refreshLayout.setOnRefreshListener(() -> {
            pendingRefreshRequests = 2;
            loadSummary(this::finishRefreshRequest);
            loadCompanies(this::finishRefreshRequest);
        });
        featuredContainer = root.findViewById(R.id.home_featured_jobs);
        ViewGroup.LayoutParams featuredParams = featuredContainer.getLayoutParams();
        if (featuredParams != null && featuredParams.height != ViewGroup.LayoutParams.WRAP_CONTENT) {
            featuredParams.height = ViewGroup.LayoutParams.WRAP_CONTENT;
            featuredContainer.setLayoutParams(featuredParams);
        }
        recentContainer = root.findViewById(R.id.home_recent_jobs);
        companiesContainer = root.findViewById(R.id.home_companies);
        recentHeading = root.findViewById(R.id.home_recent_heading);
        companyCount = root.findViewById(R.id.home_company_count);
        companyToggle = root.findViewById(R.id.home_view_all_companies);
        status = root.findViewById(R.id.home_jobs_status);

        root.findViewById(R.id.home_view_all_featured).setOnClickListener(v -> ((MainActivity) requireActivity()).openJobs(""));
        root.findViewById(R.id.home_view_all_jobs).setOnClickListener(v -> ((MainActivity) requireActivity()).openJobs(""));
        companyToggle.setOnClickListener(v -> {
            showingAllCompanies = !showingAllCompanies;
            renderCompanies();
        });
        status.setOnClickListener(v -> loadSummary());
        loadSummary();
        loadCompanies();
        return root;
    }

    /** Làm mới summary khi quay lại Trang chủ để phản ánh tin mới mà không dựng lại Fragment. */
    @Override public void onResume() {
        super.onResume();
        if (featuredContainer != null) loadSummary();
    }

    /** Tải tin nổi bật và thống kê công khai; dữ liệu cũ được giữ lại nếu lần làm mới bị lỗi. */
    private void loadSummary() {
        loadSummary(null);
    }

    private void loadSummary(Runnable onComplete) {
        // Summary và việc nổi bật là dữ liệu công khai nên khách chưa đăng nhập vẫn xem được Trang chủ.
        if (status == null || !isAdded()) {
            if (onComplete != null) onComplete.run();
            return;
        }
        final int generation = ++summaryRequestGeneration;
        if (!hasLoadedSummary) {
            status.setVisibility(View.GONE);
            SkeletonLoadingView.show(featuredContainer, 2, false);
            SkeletonLoadingView.show(recentContainer, 3, false);
            SkeletonLoadingView.show(companiesContainer, 2, false);
        } else {
            status.setText("Đang cập nhật việc làm…");
            status.setVisibility(View.VISIBLE);
        }
        ApiClient.request(requireContext(), Request.Method.GET, "jobs/summary?featuredLimit=12", null, false,
                response -> {
                    if (!isAdded() || getView() == null || generation != summaryRequestGeneration) {
                        if (onComplete != null) onComplete.run();
                        return;
                    }
                    hasLoadedSummary = true;
                    JSONObject data = ApiClient.data(response);
                    JSONArray featured = data == null ? null : data.optJSONArray("featuredJobs");
                    jobs.clear();
                    if (featured != null) {
                        for (int i = 0; i < featured.length(); i++) {
                            JSONObject item = featured.optJSONObject(i);
                            if (item != null) jobs.add(new Job(item));
                        }
                    }
                    render(data);
                    if (onComplete != null) onComplete.run();
                }, error -> {
                    if (!isAdded() || getView() == null || status == null
                            || generation != summaryRequestGeneration) {
                        if (onComplete != null) onComplete.run();
                        return;
                    }
                    status.setVisibility(View.VISIBLE);
                    status.setText(hasLoadedSummary ? "Không cập nhật được · đang hiển thị dữ liệu trước đó" : "Không tải được dữ liệu. Chạm để thử lại.");
                    status.setOnClickListener(v -> loadSummary());
                    if (!hasLoadedSummary) {
                        featuredContainer.removeAllViews();
                        recentContainer.removeAllViews();
                        companiesContainer.removeAllViews();
                        AppFeedback.retry(requireView(), "Không tải được dữ liệu trang chủ: " + ApiClient.errorMessage(error),
                                "Thử lại", v -> loadSummary());
                    } else AppFeedback.show(requireView(), "Không làm mới được dữ liệu: " + ApiClient.errorMessage(error), AppFeedback.Kind.ERROR);
                    if (onComplete != null) onComplete.run();
                });
    }

    /** Chuyển response summary thành các nhóm nổi bật, gần đây và số công ty trên giao diện. */
    private void render(JSONObject data) {
        featuredContainer.removeAllViews();
        featuredContainer.setOrientation(LinearLayout.VERTICAL);
        recentContainer.removeAllViews();
        companiesContainer.removeAllViews();
        if (jobs.isEmpty()) {
            recentHeading.setVisibility(View.GONE);
            status.setVisibility(View.VISIBLE);
            status.setText("Chưa có việc làm đang tuyển dụng.");
            renderCompanies();
            return;
        }
        status.setVisibility(View.GONE);
        status.setOnClickListener(null);
        int featuredLimit = Math.min(3, jobs.size());
        for (int i = 0; i < featuredLimit; i++) featuredContainer.addView(jobCard(jobs.get(i)));
        recentHeading.setVisibility(jobs.size() > featuredLimit ? View.VISIBLE : View.GONE);
        int recentShown = 0;
        for (int i = featuredLimit; i < jobs.size() && recentShown < 6; i++, recentShown++) {
            recentContainer.addView(jobCard(jobs.get(i)));
        }

        Map<String, Job> uniqueCompanies = new LinkedHashMap<>();
        for (Job job : jobs) uniqueCompanies.putIfAbsent(job.company, job);
        JSONObject totals = data == null ? null : data.optJSONObject("totals");
        companyCount.setText(totals == null ? uniqueCompanies.size() + " doanh nghiệp" :
                totals.optInt("companies", uniqueCompanies.size()) + " doanh nghiệp");
        renderCompanies();
    }

    /** Tải danh mục doanh nghiệp công khai riêng với summary vì hai endpoint có thể lỗi độc lập. */
    private void loadCompanies() {
        loadCompanies(null);
    }

    private void loadCompanies(Runnable onComplete) {
        if (!isAdded()) {
            if (onComplete != null) onComplete.run();
            return;
        }
        final int generation = ++companiesRequestGeneration;
        ApiClient.request(requireContext(), Request.Method.GET, "profiles/companies", null, false,
                response -> {
                    if (!isAdded() || getView() == null || generation != companiesRequestGeneration) {
                        if (onComplete != null) onComplete.run();
                        return;
                    }
                    companies.clear();
                    JSONArray items = ApiClient.items(response);
                    for (int i = 0; i < items.length(); i++) {
                        JSONObject item = items.optJSONObject(i);
                        if (item != null) companies.add(item);
                    }
                    hasLoadedCompanies = true;
                    companyCount.setText(companies.size() + " doanh nghiệp");
                    renderCompanies();
                    if (onComplete != null) onComplete.run();
                }, error -> {
                    if (isAdded() && getView() != null && generation == companiesRequestGeneration) {
                        if (!hasLoadedCompanies) {
                            companiesContainer.removeAllViews();
                            companyToggle.setVisibility(View.GONE);
                            companyCount.setText("Chưa tải được danh sách");
                            AppFeedback.show(requireView(), "Không tải được danh sách công ty: "
                                    + ApiClient.errorMessage(error), AppFeedback.Kind.ERROR);
                        } else if (onComplete != null) {
                            AppFeedback.show(requireView(), "Không làm mới được danh sách công ty: "
                                    + ApiClient.errorMessage(error), AppFeedback.Kind.ERROR);
                        }
                    }
                    if (onComplete != null) onComplete.run();
                });
    }

    private void finishRefreshRequest() {
        if (pendingRefreshRequests > 0) pendingRefreshRequests--;
        if (pendingRefreshRequests == 0 && refreshLayout != null) refreshLayout.setRefreshing(false);
    }

    /** Vẽ số công ty phù hợp trạng thái mở rộng và giữ nút xem tất cả trong cùng một màn hình. */
    private void renderCompanies() {
        if (companiesContainer == null || companyToggle == null || !isAdded()) return;
        companiesContainer.removeAllViews();
        if (!hasLoadedCompanies) return;
        int count = showingAllCompanies ? companies.size() : Math.min(4, companies.size());
        for (int i = 0; i < count; i++) companiesContainer.addView(companyCard(companies.get(i)));
        if (companies.isEmpty()) {
            TextView empty = text("Chưa có công ty đang tuyển dụng.", 13, false, R.color.gray);
            empty.setGravity(android.view.Gravity.CENTER);
            empty.setPadding(0, dp(12), 0, dp(18));
            companiesContainer.addView(empty);
        }
        boolean canExpand = companies.size() > 4;
        companyToggle.setVisibility(canExpand ? View.VISIBLE : View.GONE);
        companyToggle.setText(showingAllCompanies ? "Thu gọn" : "Xem tất cả công ty");
        companyToggle.setContentDescription(showingAllCompanies
                ? "Thu gọn danh sách công ty" : "Xem tất cả " + companies.size() + " công ty");
    }

    /** Tạo thẻ việc làm; nhấn thẻ mở JobDetailsActivity dùng chung thay vì tự tạo dialog chi tiết. */
    private View jobCard(Job job) {
        LinearLayout card = card(ViewGroup.LayoutParams.MATCH_PARENT, 8);
        card.setOrientation(LinearLayout.HORIZONTAL);
        card.setGravity(android.view.Gravity.CENTER_VERTICAL);
        card.setPadding(dp(12), dp(10), dp(12), dp(10));
        card.addView(companyMark(job, 36));
        LinearLayout details = new LinearLayout(requireContext());
        details.setOrientation(LinearLayout.VERTICAL);
        LinearLayout.LayoutParams detailParams = new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1);
        detailParams.setMargins(dp(10), 0, 0, 0);
        card.addView(details, detailParams);
        TextView title = text(job.title, 14, true, R.color.ink);
        title.setMaxLines(2);
        title.setEllipsize(android.text.TextUtils.TruncateAt.END);
        details.addView(title);
        TextView companyLocation = text(job.company + " · " + job.location, 12, false, R.color.gray);
        companyLocation.setMaxLines(1);
        companyLocation.setEllipsize(android.text.TextUtils.TruncateAt.END);
        LinearLayout.LayoutParams metadataParams = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        metadataParams.topMargin = dp(2);
        details.addView(companyLocation, metadataParams);
        TextView pay = text(job.pay, 13, true, R.color.accent);
        LinearLayout.LayoutParams payParams = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        payParams.topMargin = dp(3);
        details.addView(pay, payParams);
        card.setOnClickListener(v -> openJob(job));
        card.setContentDescription(job.title + ", " + job.company + ", " + job.location + ", " + job.pay);
        return card;
    }

    /** Tạo thẻ công ty từ dữ liệu công khai, gồm logo dự phòng và thông tin ngành/địa điểm. */
    private View companyCard(JSONObject company) {
        String name = company.optString("name", "Doanh nghiệp");
        String logoUrl = company.optString("logoUrl", "");
        String industry = company.optString("industry", "");
        String location = company.optString("location", "");
        LinearLayout card = card(ViewGroup.LayoutParams.MATCH_PARENT, 8);
        card.setOrientation(LinearLayout.HORIZONTAL);
        card.setGravity(android.view.Gravity.CENTER_VERTICAL);
        card.setPadding(dp(12), dp(10), dp(12), dp(10));
        LinearLayout row = card;
        row.addView(companyMark(name, logoUrl, 40));
        LinearLayout info = new LinearLayout(requireContext());
        info.setOrientation(LinearLayout.VERTICAL);
        LinearLayout.LayoutParams params = new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1);
        params.setMargins(dp(10), 0, 0, 0);
        row.addView(info, params);
        info.addView(text(name, 14, true, R.color.ink));
        String subtitle = industry.isEmpty() ? location : industry;
        if (!location.isEmpty() && !location.equals(subtitle)) subtitle += " · " + location;
        if (!subtitle.isEmpty()) info.addView(text(subtitle, 12, false, R.color.gray));
        card.setOnClickListener(v -> openCompany(company));
        card.setContentDescription(name + ", " + subtitle + ". Xem hồ sơ công ty.");
        return card;
    }

    /** Mở hồ sơ công ty bằng ID và scope thật để phân biệt Organization với ClientProfile. */
    private void openCompany(JSONObject company) {
        String id = company.optString("id", "");
        if (android.text.TextUtils.isEmpty(id)) {
            AppFeedback.show(requireView(), "Chưa có thông tin hồ sơ công khai cho công ty này.", AppFeedback.Kind.INFO);
            return;
        }
        android.content.Intent intent = new android.content.Intent(requireContext(),
                com.timkiemvieclam.activity.CompanyDetailsActivity.class);
        intent.putExtra(com.timkiemvieclam.activity.CompanyDetailsActivity.EXTRA_COMPANY_ID, id);
        intent.putExtra(com.timkiemvieclam.activity.CompanyDetailsActivity.EXTRA_COMPANY_SCOPE,
                company.optString("scope", "organization"));
        intent.putExtra(com.timkiemvieclam.activity.CompanyDetailsActivity.EXTRA_COMPANY_NAME,
                company.optString("name", "Doanh nghiệp"));
        intent.putExtra(com.timkiemvieclam.activity.CompanyDetailsActivity.EXTRA_COMPANY_LOGO,
                company.optString("logoUrl", ""));
        startActivity(intent);
    }

    /** Tạo khung thẻ dùng chung; kích thước đầu vào tính theo dp để thích nghi mật độ màn hình. */
    private LinearLayout card(int width, int bottomMarginDp) {
        LinearLayout card = new LinearLayout(requireContext());
        card.setBackgroundResource(R.drawable.job_row_background);
        card.setClickable(true);
        card.setFocusable(true);
        int resolvedWidth = width <= 0 ? width : dp(width);
        LinearLayout.LayoutParams params = new LinearLayout.LayoutParams(resolvedWidth, ViewGroup.LayoutParams.WRAP_CONTENT);
        params.rightMargin = dp(10);
        params.bottomMargin = dp(bottomMarginDp);
        card.setLayoutParams(params);
        return card;
    }

    /** Dựng chữ viết tắt thay logo khi công ty chưa có ảnh hoặc tải ảnh thất bại. */
    private TextView monogram(String name, int sizeDp) {
        TextView mark = new TextView(requireContext());
        mark.setLayoutParams(new LinearLayout.LayoutParams(dp(sizeDp), dp(sizeDp)));
        mark.setGravity(android.view.Gravity.CENTER);
        mark.setText(initials(name));
        mark.setTextColor(ContextCompat.getColor(requireContext(), R.color.accent));
        mark.setTextSize(13);
        mark.setTypeface(Typeface.create("sans-serif", Typeface.BOLD));
        return mark;
    }

    /** Chọn tên và URL logo từ tin tuyển dụng rồi dùng chung cách dựng huy hiệu công ty. */
    private View companyMark(Job job, int sizeDp) {
        return companyMark(job.company, job.companyLogoUrl, sizeDp);
    }

    /** Hiển thị logo bất đồng bộ; giữ huy hiệu chữ phía dưới làm phương án dự phòng khi Picasso lỗi. */
    private View companyMark(String companyName, String companyLogoUrl, int sizeDp) {
        android.widget.FrameLayout frame = new android.widget.FrameLayout(requireContext());
        frame.setLayoutParams(new LinearLayout.LayoutParams(dp(sizeDp), dp(sizeDp)));
        frame.setBackgroundResource(R.drawable.company_logo_background);
        TextView fallback = monogram(companyName, sizeDp);
        frame.addView(fallback, new android.widget.FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        if (companyLogoUrl == null || companyLogoUrl.trim().isEmpty()) return frame;
        ImageView image = new ImageView(requireContext());
        image.setScaleType(ImageView.ScaleType.FIT_CENTER);
        image.setContentDescription("Logo " + companyName);
        frame.addView(image, new android.widget.FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        RemoteImageLoader.load(companyLogoUrl, image, dp(sizeDp * 2), dp(sizeDp * 2), false, 0,
                new Callback() {
                    @Override public void onSuccess() {
                        if (isAdded()) fallback.setVisibility(View.GONE);
                    }
                    @Override public void onError(Exception error) {
                        if (isAdded()) fallback.setVisibility(View.VISIBLE);
                    }
                });
        return frame;
    }

    /** Tạo TextView theo bộ kiểu chữ và màu chung của Trang chủ, tránh lặp cấu hình giữa các thẻ. */
    private TextView text(String value, int size, boolean bold, int color) {
        TextView view = new TextView(requireContext());
        view.setText(value == null ? "" : value);
        view.setTextSize(size);
        view.setTextColor(ContextCompat.getColor(requireContext(), color));
        if (bold) view.setTypeface(Typeface.create("sans-serif", Typeface.BOLD));
        return view;
    }

    /** Đổi dp sang pixel; Android dùng pixel vật lý nên mọi kích thước giao diện phải quy đổi theo mật độ. */
    private int dp(int value) { return (int) (value * getResources().getDisplayMetrics().density + 0.5f); }

    /** Lấy tối đa hai chữ cái đầu để tạo logo thay thế ngắn, ổn định với tên nhiều khoảng trắng. */
    private String initials(String company) {
        String[] words = company == null ? new String[0] : company.trim().split("\\s+");
        StringBuilder result = new StringBuilder();
        for (String word : words) {
            if (!word.isEmpty()) result.append(Character.toUpperCase(word.charAt(0)));
            if (result.length() == 2) break;
        }
        return result.length() == 0 ? "?" : result.toString();
    }

    /** Mở chi tiết khi có mã việc hợp lệ; dữ liệu ngoài danh mục tìm việc được chuyển sang kết quả tìm. */
    private void openJob(Job job) {
        if (job != null && !android.text.TextUtils.isEmpty(job.id)
                && "EMPLOYMENT".equals(job.category)) {
            android.content.Intent intent = com.timkiemvieclam.activity.JobDetailsActivity.intent(requireContext(), job);
            intent.putExtra("saved", job.saved);
            startActivity(intent);
            return;
        }
        if (job != null) ((MainActivity) requireActivity()).openJobs(job.title);
    }
}
