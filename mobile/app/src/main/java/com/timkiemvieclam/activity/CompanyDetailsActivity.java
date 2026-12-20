package com.timkiemvieclam.activity;

import com.timkiemvieclam.R;

import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.text.TextUtils;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.widget.Button;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.TextView;

import androidx.annotation.Nullable;
import androidx.appcompat.app.AppCompatActivity;
import androidx.core.content.ContextCompat;

import com.android.volley.Request;
import com.timkiemvieclam.helper.AppFeedback;
import com.timkiemvieclam.helper.SkeletonLoadingView;
import com.timkiemvieclam.helper.SystemBarInsets;
import com.timkiemvieclam.model.Job;
import com.timkiemvieclam.network.ApiClient;
import com.timkiemvieclam.network.RemoteImageLoader;
import com.timkiemvieclam.network.SessionStore;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.List;

/**
 * Màn hình hồ sơ công khai của một doanh nghiệp.
 *
 * Màn hình này tập trung vào thông tin và các tin tuyển dụng của công ty; nó không
 * thay thế màn hình chi tiết một việc làm hay luồng ứng tuyển. Khách chưa đăng nhập
 * vẫn có thể đọc dữ liệu công khai, còn thao tác theo dõi công ty cần phiên tài khoản.
 */
public class CompanyDetailsActivity extends AppCompatActivity {
    // Các khóa Intent được trang gọi dùng để truyền định danh công ty và nội dung dự phòng ban đầu.
    public static final String EXTRA_COMPANY_ID = "com.timkiemvieclam.extra.COMPANY_ID";
    public static final String EXTRA_COMPANY_NAME = "com.timkiemvieclam.extra.COMPANY_NAME";
    public static final String EXTRA_COMPANY_LOGO = "com.timkiemvieclam.extra.COMPANY_LOGO";
    public static final String EXTRA_COMPANY_SCOPE = "com.timkiemvieclam.extra.COMPANY_SCOPE";
    // Khóa Bundle để Android khôi phục tab đang xem sau khi Activity bị tạo lại.
    private static final String STATE_TAB = "company_detail_selected_tab";

    // Dữ liệu dự phòng đến từ thẻ công ty đã mở, dùng để dựng phần đầu trang trước khi API trả lời.
    // Thẻ đầu trang giữ dữ liệu tạm để giao diện không trống trong khi hồ sơ đầy đủ đang tải.
    private String companyId, companyScope, fallbackName, fallbackLogo;
    // JSON công ty và các danh sách tin tuyển dụng được giữ trong bộ nhớ để đổi tab không gọi lại API thừa.
    // Hồ sơ công ty trả về từ API; JSON giữ các trường mở rộng mà màn hình chưa cần ánh xạ riêng.
    private JSONObject company;
    // Chỉ số tab hiện chọn, giới hạn trong các tab giới thiệu, việc làm và công ty liên quan.
    private int selectedTab;
    // Trạng thái theo dõi của người dùng hiện tại, không phải trạng thái chung của công ty.
    private boolean following;
    // Phân biệt chưa tải trạng thái theo dõi với đã tải nhưng kết quả là không theo dõi.
    private boolean followStateLoaded;
    // Nút cập nhật theo kết quả API; khách có thể đọc trang nhưng cần đăng nhập để bấm theo dõi.
    private Button followButton;
    // View ảnh công ty; RemoteImageLoader đặt placeholder và tải logo bất đồng bộ.
    private ImageView companyLogo;
    // Nhãn tên, thông tin khái quát và huy hiệu xác minh của doanh nghiệp.
    private TextView companyName, companyMeta, verifiedLabel;
    // Nội dung tab và thanh tab; hai vùng được cập nhật khi đổi tab mà không tạo Activity mới.
    private LinearLayout content, tabsContainer;
    // Nhãn và vạch chọn có cùng vị trí để thể hiện trạng thái tab đang hoạt động.
    private final List<TextView> tabLabels = new ArrayList<>();
    private final List<View> tabIndicators = new ArrayList<>();
    // Tin của chính công ty đang xem; dùng để đếm số lượng và dựng tab tuyển dụng.
    private JSONArray companyJobs = new JSONArray();
    // Tránh gọi lại endpoint công ty liên quan mỗi lần người dùng đổi qua lại giữa các tab.
    private boolean relatedLoaded;
    // Danh sách việc làm liên quan do API trả về, không tự tạo dữ liệu thay thế.
    private JSONArray relatedJobs = new JSONArray();

    /** Gắn bố cục, nhận khóa công ty, dựng phần đầu dự phòng rồi tải hồ sơ công khai. */
    @Override protected void onCreate(@Nullable Bundle state) {
        super.onCreate(state);
        // Khôi phục tab đang xem khi Activity bị tạo lại, ví dụ khi xoay thiết bị.
        setContentView(R.layout.activity_company_details);
        SystemBarInsets.apply(findViewById(R.id.company_detail_root));
        companyId = getIntent().getStringExtra(EXTRA_COMPANY_ID);
        companyScope = getIntent().getStringExtra(EXTRA_COMPANY_SCOPE);
        fallbackName = getIntent().getStringExtra(EXTRA_COMPANY_NAME);
        fallbackLogo = getIntent().getStringExtra(EXTRA_COMPANY_LOGO);
        selectedTab = state == null ? 0 : Math.max(0, Math.min(2, state.getInt(STATE_TAB, 0)));
        companyLogo = findViewById(R.id.company_detail_logo);
        companyName = findViewById(R.id.company_detail_name);
        companyMeta = findViewById(R.id.company_detail_meta);
        verifiedLabel = findViewById(R.id.company_detail_verified);
        content = findViewById(R.id.company_detail_content);
        tabsContainer = findViewById(R.id.company_detail_tabs);
        followButton = findViewById(R.id.company_detail_follow);
        findViewById(R.id.company_detail_back).setOnClickListener(v -> finish());
        findViewById(R.id.company_detail_share).setOnClickListener(v -> shareCompany());
        followButton.setOnClickListener(v -> toggleFollow());
        // Hiện ngay tên/logo đã biết để tránh màn hình trống trong lúc chờ mạng.
        renderFallbackHeader();
        if (TextUtils.isEmpty(companyId)) {
            showError("Không xác định được công ty.");
            return;
        }
        loadCompany();
    }

    /** Giữ tab hiện tại khi Android thu hồi rồi tái tạo Activity, ví dụ khi đổi cấu hình. */
    @Override protected void onSaveInstanceState(Bundle outState) {
        outState.putInt(STATE_TAB, selectedTab);
        super.onSaveInstanceState(outState);
    }

    /** Đổi dp sang pixel theo mật độ thiết bị để kích thước giao diện đồng đều. */
    private int dp(int value) { return Math.round(value * getResources().getDisplayMetrics().density); }
    /** Lấy màu từ resource thay vì gắn mã màu trực tiếp trong logic dựng view. */
    private int color(int id) { return ContextCompat.getColor(this, id); }

    /** Hiển thị tên/logo được truyền từ thẻ trước khi API trả dữ liệu đầy đủ. */
    private void renderFallbackHeader() {
        companyName.setText(TextUtils.isEmpty(fallbackName) ? "Thông tin công ty" : fallbackName);
        if (!TextUtils.isEmpty(fallbackLogo)) loadLogo(fallbackLogo);
        renderFollowLabel();
    }

    private void loadCompany() {
        // Hồ sơ công ty là nội dung công khai; trạng thái theo dõi riêng tư được tải độc lập sau đó.
        showContentSkeleton(4);
        ApiClient.request(this, Request.Method.GET, "profiles/companies/" + Uri.encode(companyId), null, false,
                response -> {
                    if (isFinishing() || isDestroyed()) return;
                    JSONObject data = ApiClient.data(response);
                    if (data == null || data.length() == 0) {
                        showError("Chưa có thông tin công khai cho công ty này.");
                        return;
                    }
                    company = data;
                    companyJobs = data.optJSONArray("jobs");
                    if (companyJobs == null) companyJobs = new JSONArray();
                    String name = company.optString("name", company.optString("companyName", fallbackName));
                    if (TextUtils.isEmpty(name)) name = "Doanh nghiệp";
                    companyName.setText(name);
                    TextView toolbar = findViewById(R.id.company_detail_toolbar_title);
                    toolbar.setText(name);
                    boolean verified = "VERIFIED".equals(company.optString("verificationStatus"));
                    verifiedLabel.setVisibility(verified ? View.VISIBLE : View.GONE);
                    String meta = join(company.optString("industry"), company.optString("sizeBand"));
                    if (meta.isEmpty()) meta = company.optString("location", "");
                    companyMeta.setText(meta);
                    String logo = company.optString("logoUrl", "");
                    if (logo.isEmpty()) logo = fallbackLogo;
                    if (!TextUtils.isEmpty(logo)) loadLogo(logo);
                    renderTabs();
                    showTab(selectedTab);
                    loadFollowState();
                }, error -> {
                    if (isFinishing() || isDestroyed()) return;
                    showError("Không tải được thông tin công ty. Kiểm tra mạng rồi thử lại.");
                    AppFeedback.retry(findViewById(android.R.id.content), ApiClient.errorMessage(error),
                            "Thử lại", v -> loadCompany());
                });
    }

    /** Tải logo qua Picasso wrapper để xử lý URL, cache và kích thước ảnh thống nhất. */
    private void loadLogo(String rawUrl) {
        RemoteImageLoader.load(rawUrl, companyLogo, dp(228), dp(228), false, 0, null);
    }

    /** Dựng thanh điều hướng theo ba nhu cầu: đọc giới thiệu, xem việc và tìm công ty liên quan. */
    private void renderTabs() {
        // Tạo ba mục điều hướng theo dữ liệu hiện có; số tin tuyển dụng phản ánh danh sách API trả về.
        tabsContainer.removeAllViews();
        tabLabels.clear();
        tabIndicators.clear();
        String[] labels = {"Giới thiệu công ty", "Tin tuyển dụng (" + companyJobs.length() + ")", "Top công ty cùng lĩnh vực"};
        for (int i = 0; i < labels.length; i++) {
            final int index = i;
            LinearLayout cell = new LinearLayout(this);
            cell.setOrientation(LinearLayout.VERTICAL);
            TextView label = text(labels[i], 12, R.color.gray, false);
            label.setGravity(Gravity.CENTER);
            label.setSingleLine(true);
            label.setPadding(dp(14), dp(13), dp(14), dp(10));
            cell.addView(label, new LinearLayout.LayoutParams(-2, -2));
            View indicator = new View(this);
            cell.addView(indicator, new LinearLayout.LayoutParams(-1, dp(2)));
            cell.setOnClickListener(v -> { selectedTab = index; showTab(index); });
            tabsContainer.addView(cell, new LinearLayout.LayoutParams(-2, -1));
            tabLabels.add(label);
            tabIndicators.add(indicator);
        }
    }

    /** Đổi trạng thái tab và chỉ dựng phần tương ứng để nội dung không bị trộn lẫn. */
    private void showTab(int index) {
        // Cập nhật đồng thời kiểu tab đang chọn và phần nội dung, để chỉ một nhánh được dựng tại một thời điểm.
        selectedTab = index;
        for (int i = 0; i < tabLabels.size(); i++) {
            boolean selected = i == index;
            tabLabels.get(i).setTextColor(color(selected ? R.color.accent : R.color.gray));
            tabLabels.get(i).setTypeface(android.graphics.Typeface.create("sans-serif",
                    selected ? android.graphics.Typeface.BOLD : android.graphics.Typeface.NORMAL));
            tabIndicators.get(i).setBackgroundColor(color(selected ? R.color.accent : R.color.card_background));
        }
        content.removeAllViews();
        if (company == null) return;
        if (index == 0) renderIntroduction();
        else if (index == 1) renderJobs(companyJobs, false);
        else loadRelatedCompaniesJobs();
    }

    /** Hiển thị giới thiệu, thông tin đã công bố và liên kết website/bản đồ nếu có. */
    private void renderIntroduction() {
        // Hiển thị thông tin doanh nghiệp theo từng nhóm; trường rỗng được xử lý ở các hàm dựng hàng bên dưới.
        addSection("Giới thiệu công ty");
        String description = company.optString("description", "").trim();
        addText(description.isEmpty() ? "Công ty chưa cập nhật phần giới thiệu." : description);
        addSection("Thông tin chung");
        addKeyValue("Lĩnh vực", company.optString("industry"));
        addKeyValue("Quy mô", company.optString("sizeBand"));
        addKeyValue("Địa chỉ", company.optString("location"));
        addKeyValue("Website", company.optString("website"));
        addKeyValue("Trạng thái xác minh", "VERIFIED".equals(company.optString("verificationStatus"))
                ? "Doanh nghiệp đã xác minh" : "Chưa xác minh");
        String website = company.optString("website", "").trim();
        if (!website.isEmpty()) {
            Button openWebsite = new Button(this);
            openWebsite.setText("Truy cập website công ty");
            content.addView(openWebsite, matchWrap());
            openWebsite.setOnClickListener(v -> {
                String url = website.matches("(?i)^https?://.*") ? website : "https://" + website;
                try { startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url))); }
                catch (android.content.ActivityNotFoundException ignored) {
                    AppFeedback.show(findViewById(android.R.id.content), "Không mở được website.", AppFeedback.Kind.ERROR);
                }
            });
        }
        String location = company.optString("location", "").trim();
        if (!location.isEmpty()) {
            addSection("Địa chỉ công ty");
            Button map = new Button(this);
            map.setText("Mở địa chỉ trên bản đồ");
            content.addView(map, matchWrap());
            map.setOnClickListener(v -> {
                Uri uri = Uri.parse("geo:0,0?q=" + Uri.encode(location));
                try { startActivity(new Intent(Intent.ACTION_VIEW, uri)); }
                catch (android.content.ActivityNotFoundException ignored) {
                    startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse("https://maps.google.com/?q=" + Uri.encode(location))));
                }
            });
        }
    }

    /** Tìm việc theo ngành để gợi ý công ty khác; loại công ty đang mở và khử trùng theo ID. */
    private void loadRelatedCompaniesJobs() {
        if (relatedLoaded) { renderRelatedCompanies(relatedJobs); return; }
        String industry = company.optString("industry", "").trim();
        if (industry.isEmpty()) {
            showEmpty("Chưa có lĩnh vực để tìm doanh nghiệp tương tự.");
            return;
        }
        showContentSkeleton(3);
        String path = "jobs?category=EMPLOYMENT&industry=" + Uri.encode(industry) + "&page=1&limit=20";
        ApiClient.request(this, Request.Method.GET, path, null, false, response -> {
            if (isFinishing() || isDestroyed() || selectedTab != 2) return;
            JSONArray candidates = ApiClient.items(response);
            JSONArray filtered = new JSONArray();
            java.util.HashSet<String> seenCompanies = new java.util.HashSet<>();
            if (candidates != null) for (int i = 0; i < candidates.length(); i++) {
                JSONObject item = candidates.optJSONObject(i);
                if (item == null || sameCompany(item)) continue;
                JSONObject org = item.optJSONObject("organization");
                JSONObject client = item.optJSONObject("client");
                String candidateId = org == null ? "" : org.optString("id", "");
                if (candidateId.isEmpty() && client != null) candidateId = client.optString("id", "");
                String candidateName = org == null
                        ? (client == null ? "" : client.optString("companyName", ""))
                        : org.optString("name", "");
                String uniqueKey = candidateId.isEmpty() ? candidateName.trim().toLowerCase(java.util.Locale.ROOT) : candidateId;
                if (uniqueKey.isEmpty() || !seenCompanies.add(uniqueKey)) continue;
                filtered.put(item);
                if (filtered.length() >= 10) break;
            }
            relatedJobs = filtered;
            relatedLoaded = true;
            renderRelatedCompanies(relatedJobs);
        }, error -> {
            if (isFinishing() || isDestroyed()) return;
            showEmpty("Không tải được danh sách công ty cùng lĩnh vực.");
            AppFeedback.retry(findViewById(android.R.id.content), ApiClient.errorMessage(error),
                    "Thử lại", v -> { relatedLoaded = false; loadRelatedCompaniesJobs(); });
        });
    }

    /** Biến các tin tuyển dụng cùng ngành thành danh sách công ty duy nhất có thể mở hồ sơ. */
    private void renderRelatedCompanies(JSONArray rows) {
        content.removeAllViews();
        if (rows == null || rows.length() == 0) {
            showEmpty("Hiện chưa có công ty cùng lĩnh vực đang tuyển dụng.");
            return;
        }
        addSection("Doanh nghiệp đang tuyển cùng lĩnh vực");
        for (int i = 0; i < rows.length(); i++) {
            JSONObject job = rows.optJSONObject(i);
            if (job == null) continue;
            JSONObject organization = job.optJSONObject("organization");
            JSONObject client = job.optJSONObject("client");
            boolean isOrganization = organization != null && !organization.optString("id", "").isEmpty();
            String id = isOrganization ? organization.optString("id") : client == null ? "" : client.optString("id", "");
            String name = isOrganization ? organization.optString("name", "Doanh nghiệp")
                    : client == null ? "Doanh nghiệp" : client.optString("companyName", "Doanh nghiệp");
            String logoUrl = isOrganization ? organization.optString("logoUrl", "")
                    : client == null ? "" : client.optString("logoUrl", "");
            String area = isOrganization ? organization.optString("industry", company.optString("industry", ""))
                    : client == null ? company.optString("industry", "") : client.optString("location", "");
            LinearLayout card = new LinearLayout(this);
            card.setGravity(Gravity.CENTER_VERTICAL);
            card.setPadding(dp(12), dp(12), dp(12), dp(12));
            card.setBackgroundResource(R.drawable.job_row_background);
            LinearLayout.LayoutParams params = matchWrap();
            params.bottomMargin = dp(10);
            content.addView(card, params);
            ImageView logo = new ImageView(this);
            logo.setBackgroundResource(R.drawable.company_logo_background);
            logo.setScaleType(ImageView.ScaleType.FIT_CENTER);
            card.addView(logo, new LinearLayout.LayoutParams(dp(48), dp(48)));
            LinearLayout labels = new LinearLayout(this);
            labels.setOrientation(LinearLayout.VERTICAL);
            LinearLayout.LayoutParams labelsParams = new LinearLayout.LayoutParams(0, -2, 1);
            labelsParams.leftMargin = dp(12);
            card.addView(labels, labelsParams);
            TextView companyLabel = text(name, 13, R.color.ink, true);
            companyLabel.setMaxLines(2);
            companyLabel.setEllipsize(TextUtils.TruncateAt.END);
            labels.addView(companyLabel);
            TextView industryLabel = text(area, 11, R.color.gray, false);
            LinearLayout.LayoutParams industryParams = matchWrap();
            industryParams.topMargin = dp(4);
            labels.addView(industryLabel, industryParams);
            TextView jobLabel = text("Đang tuyển: " + job.optString("title", "Cơ hội việc làm"), 11, R.color.accent, true);
            jobLabel.setMaxLines(1);
            jobLabel.setEllipsize(TextUtils.TruncateAt.END);
            LinearLayout.LayoutParams jobParams = matchWrap();
            jobParams.topMargin = dp(4);
            labels.addView(jobLabel, jobParams);
            RemoteImageLoader.load(logoUrl, logo, dp(120), dp(120), false, 0, null);
            card.setOnClickListener(v -> openCompany(id, name, logoUrl, isOrganization ? "organization" : "client"));
        }
    }

    /** Điều hướng tới hồ sơ công ty và giữ scope để API đọc đúng loại bản ghi. */
    private void openCompany(String id, String name, String logo, String scope) {
        if (TextUtils.isEmpty(id)) return;
        Intent intent = new Intent(this, CompanyDetailsActivity.class);
        intent.putExtra(EXTRA_COMPANY_ID, id);
        intent.putExtra(EXTRA_COMPANY_NAME, name);
        intent.putExtra(EXTRA_COMPANY_LOGO, logo);
        intent.putExtra(EXTRA_COMPANY_SCOPE, scope);
        startActivity(intent);
    }

    /** So sánh ID từ hai dạng response organization/client để không gợi ý lại công ty hiện tại. */
    private boolean sameCompany(JSONObject job) {
        JSONObject organization = job.optJSONObject("organization");
        JSONObject client = job.optJSONObject("client");
        String id = organization == null ? "" : organization.optString("id", "");
        if (id.isEmpty() && client != null) id = client.optString("id", "");
        return companyId.equals(id);
    }

    /** Dựng thẻ tuyển dụng; nhấn thẻ đi tới chi tiết việc dùng chung với Trang chủ và Tìm việc. */
    private void renderJobs(JSONArray rows, boolean related) {
        content.removeAllViews();
        if (rows == null || rows.length() == 0) {
            showEmpty(related ? "Hiện chưa có công ty cùng lĩnh vực đang tuyển dụng."
                    : "Công ty hiện chưa có tin tuyển dụng đang mở.");
            return;
        }
        addSection(related ? "Cơ hội cùng lĩnh vực" : "Tin tuyển dụng đang mở");
        for (int i = 0; i < rows.length(); i++) {
            JSONObject rawJob = rows.optJSONObject(i);
            if (rawJob == null) continue;
            JSONObject enriched = withCompany(rawJob);
            Job job = new Job(enriched);
            LinearLayout card = new LinearLayout(this);
            card.setOrientation(LinearLayout.VERTICAL);
            card.setPadding(dp(14), dp(13), dp(14), dp(13));
            card.setBackgroundResource(R.drawable.job_row_background);
            LinearLayout.LayoutParams cardParams = matchWrap();
            cardParams.bottomMargin = dp(10);
            content.addView(card, cardParams);
            TextView title = text(job.title, 14, R.color.ink, true);
            title.setMaxLines(2);
            title.setEllipsize(TextUtils.TruncateAt.END);
            card.addView(title);
            TextView subtitle = text(job.pay + (job.location.isEmpty() ? "" : " · " + job.location),
                    12, R.color.accent, true);
            LinearLayout.LayoutParams subtitleParams = matchWrap();
            subtitleParams.topMargin = dp(7);
            card.addView(subtitle, subtitleParams);
            card.setContentDescription("Mở công việc " + job.title);
            card.setOnClickListener(v -> startActivity(JobDetailsActivity.intent(this, job)));
        }
    }

    /** Bổ sung hồ sơ công ty đang xem vào tin để Job model dựng đúng tên, logo và scope doanh nghiệp. */
    private JSONObject withCompany(JSONObject source) {
        JSONObject copy = new JSONObject();
        try {
            JSONArray keys = source.names();
            if (keys != null) for (int i = 0; i < keys.length(); i++) {
                String key = keys.optString(i);
                copy.put(key, source.opt(key));
            }
            if ("organization".equals(companyScope)) {
                JSONObject organization = new JSONObject();
                organization.put("id", company.optString("id", companyId));
                organization.put("name", company.optString("name", fallbackName));
                organization.put("logoUrl", company.optString("logoUrl", fallbackLogo));
                organization.put("description", company.optString("description", ""));
                organization.put("industry", company.optString("industry", ""));
                organization.put("sizeBand", company.optString("sizeBand", ""));
                organization.put("website", company.optString("website", ""));
                organization.put("verificationStatus", company.optString("verificationStatus", "UNVERIFIED"));
                copy.put("organization", organization);
            } else {
                JSONObject client = new JSONObject();
                client.put("id", company.optString("id", companyId));
                client.put("companyName", company.optString("name", fallbackName));
                client.put("logoUrl", company.optString("logoUrl", fallbackLogo));
                client.put("description", company.optString("description", ""));
                client.put("location", company.optString("location", ""));
                client.put("website", company.optString("website", ""));
                copy.put("client", client);
            }
        } catch (JSONException ignored) { }
        return copy;
    }

    /** Tải quan hệ theo dõi của tài khoản hiện tại; trạng thái không được suy ra chỉ từ giao diện. */
    private void loadFollowState() {
        if (SessionStore.accessToken(this).isEmpty() || followStateLoaded) return;
        ApiClient.request(this, Request.Method.GET, "profiles/companies/following", null, true, response -> {
            JSONArray items = ApiClient.items(response);
            following = false;
            if (items != null) for (int i = 0; i < items.length(); i++) {
                JSONObject item = items.optJSONObject(i);
                if (item != null && companyId.equals(item.optString("companyId"))) {
                    following = true;
                    break;
                }
            }
            followStateLoaded = true;
            renderFollowLabel();
        }, error -> { followStateLoaded = true; });
    }

    /** Tạo/xóa quan hệ theo dõi qua API; khách được yêu cầu đăng nhập và lỗi không đổi trạng thái giả. */
    private void toggleFollow() {
        if (SessionStore.accessToken(this).isEmpty()) {
            new com.timkiemvieclam.helper.LocalizedAlertDialogBuilder(this).setTitle("Đăng nhập để theo dõi")
                    .setMessage("Theo dõi công ty để tìm lại trang và cơ hội mới dễ dàng hơn.")
                    .setPositiveButton("Đăng nhập", (dialog, which) -> startActivity(new Intent(this, AuthActivity.class)))
                    .setNegativeButton("Để sau", null).show();
            return;
        }
        followButton.setEnabled(false);
        int method = following ? Request.Method.DELETE : Request.Method.POST;
        ApiClient.request(this, method, "profiles/companies/" + companyScope + "/" + companyId + "/follow",
                null, true, response -> {
                    following = !following;
                    followStateLoaded = true;
                    followButton.setEnabled(true);
                    renderFollowLabel();
                }, error -> {
                    followButton.setEnabled(true);
                    AppFeedback.show(findViewById(android.R.id.content), ApiClient.errorMessage(error), AppFeedback.Kind.ERROR);
                });
    }

    /** Đồng bộ nội dung nút với trạng thái theo dõi đã xác nhận từ máy chủ. */
    private void renderFollowLabel() {
        if (followButton == null) return;
        followButton.setText(following ? "✓  Đang theo dõi · Bỏ theo dõi" : "＋  Theo dõi công ty");
    }

    /** Mở Android Sharesheet để chia sẻ tên doanh nghiệp bằng ứng dụng người dùng chọn. */
    private void shareCompany() {
        String name = company == null ? fallbackName : company.optString("name", fallbackName);
        Intent share = new Intent(Intent.ACTION_SEND).setType("text/plain")
                .putExtra(Intent.EXTRA_TEXT, name + " · Trang công ty trên Tim Viec Lam");
        startActivity(Intent.createChooser(share, "Chia sẻ công ty"));
    }

    /** Thêm tiêu đề nhóm thông tin dùng chung trong nội dung cuộn của từng tab. */
    private void addSection(String title) {
        TextView view = text(title, 15, R.color.ink, true);
        LinearLayout.LayoutParams params = matchWrap();
        params.topMargin = dp(6);
        params.bottomMargin = dp(9);
        content.addView(view, params);
    }

    /** Thêm đoạn mô tả có khoảng cách dòng để văn bản dài vẫn dễ đọc trên điện thoại. */
    private void addText(String value) {
        TextView view = text(value, 13, R.color.gray, false);
        view.setLineSpacing(dp(3), 1f);
        LinearLayout.LayoutParams params = matchWrap();
        params.bottomMargin = dp(8);
        content.addView(view, params);
    }

    /** Bỏ trường thiếu hoặc null; trường có dữ liệu được trình bày thành một hàng có nhãn rõ ràng. */
    private void addKeyValue(String key, String value) {
        if (TextUtils.isEmpty(value) || "null".equalsIgnoreCase(value)) return;
        LinearLayout row = new LinearLayout(this);
        row.setGravity(Gravity.TOP);
        row.setPadding(0, dp(10), 0, dp(10));
        TextView label = text(key, 12, R.color.gray, false);
        row.addView(label, new LinearLayout.LayoutParams(dp(118), -2));
        TextView detail = text(value, 13, R.color.ink, false);
        detail.setLineSpacing(dp(2), 1f);
        row.addView(detail, new LinearLayout.LayoutParams(0, -2, 1));
        content.addView(row, matchWrap());
        View divider = new View(this);
        divider.setBackgroundColor(color(R.color.line));
        content.addView(divider, new LinearLayout.LayoutParams(-1, dp(1)));
    }

    /** Thay nội dung tab bằng một thông điệp rỗng/lỗi, tránh để skeleton tồn tại sau khi request kết thúc. */
    private void setContentMessage(String value) {
        content.removeAllViews();
        TextView message = text(value, 13, R.color.gray, false);
        message.setGravity(Gravity.CENTER);
        message.setPadding(dp(16), dp(48), dp(16), dp(48));
        content.addView(message, matchWrap());
    }

    /** Hiện chỗ giữ chỗ trong lúc chờ API; skeleton là trạng thái tải chứ không phải dữ liệu mẫu. */
    private void showContentSkeleton(int rows) {
        SkeletonLoadingView.show(content, rows, false);
    }

    /** Hiện lỗi cùng nút thử lại để người dùng có cách khôi phục ngay trong màn hình. */
    private void showError(String value) {
        setContentMessage(value);
        Button retry = new Button(this);
        retry.setText("Tải lại");
        content.addView(retry, matchWrap());
        retry.setOnClickListener(v -> loadCompany());
    }

    /** Hiện trạng thái không có dữ liệu mà không gắn hành động thử lại khi kết quả hợp lệ là rỗng. */
    private void showEmpty(String value) { setContentMessage(value); }

    /** Ghép hai thông tin tùy chọn và bỏ giá trị null để nhãn không hiện chữ "null". */
    private String join(String first, String second) {
        first = first == null || "null".equalsIgnoreCase(first) ? "" : first.trim();
        second = second == null || "null".equalsIgnoreCase(second) ? "" : second.trim();
        if (first.isEmpty()) return second;
        if (second.isEmpty()) return first;
        return first + " · " + second;
    }

    /** Tạo TextView dùng màu resource và kiểu chữ thống nhất của trang hồ sơ công ty. */
    private TextView text(String value, int size, int colorId, boolean bold) {
        TextView view = new TextView(this);
        view.setText(value == null ? "" : value);
        view.setTextSize(size);
        view.setTextColor(color(colorId));
        if (bold) view.setTypeface(android.graphics.Typeface.create("sans-serif", android.graphics.Typeface.BOLD));
        return view;
    }

    /** Tạo LayoutParams chiếm chiều ngang cha nhưng chỉ cao bằng nội dung. */
    private LinearLayout.LayoutParams matchWrap() {
        return new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
    }
}
