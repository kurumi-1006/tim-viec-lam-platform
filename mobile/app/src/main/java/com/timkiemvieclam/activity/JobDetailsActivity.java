package com.timkiemvieclam.activity;

import com.timkiemvieclam.R;

import android.content.Context;
import android.content.Intent;
import android.graphics.Typeface;
import android.os.Bundle;
import android.text.TextUtils;
import android.view.Gravity;
import android.view.View;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.ImageButton;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.TextView;

import androidx.annotation.Nullable;
import androidx.appcompat.app.AppCompatActivity;
import androidx.core.content.ContextCompat;

import com.android.volley.Request;
import com.squareup.picasso.Callback;
import com.timkiemvieclam.model.Job;
import com.timkiemvieclam.network.ApiClient;
import com.timkiemvieclam.network.JobInteractionEligibilityClient;
import com.timkiemvieclam.network.SessionStore;
import com.timkiemvieclam.helper.SystemBarInsets;
import com.timkiemvieclam.network.RemoteImageLoader;
import com.timkiemvieclam.helper.AppFeedback;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.List;

/**
 * Màn hình chi tiết dùng chung cho mọi danh sách việc làm công khai trong app.
 * Nhận JSON job qua Intent, làm mới dữ liệu từ API rồi hiển thị các tab thông tin/công ty/cạnh tranh.
 * Các nút lưu, theo dõi và ứng tuyển gọi controller/API hoặc mở màn hình tương ứng.
 * Đây là Activity riêng để link từ Home, Search và Saved mở cùng một giao diện thay vì tạo dialog trùng.
 */
public class JobDetailsActivity extends AppCompatActivity {
    // Key Intent extra chứa JSON job ban đầu để màn hình có thể render ngay trước khi tải mới.
    public static final String EXTRA_JOB_JSON = "com.timkiemvieclam.extra.JOB_JSON";
    // Khóa Bundle giữ tab đang chọn, trạng thái lưu việc và theo dõi công ty khi xoay màn hình.
    private static final String STATE_SELECTED_TAB = "job_detail_selected_tab";
    private static final String STATE_SAVED = "job_detail_saved";
    private static final String STATE_FOLLOWING_COMPANY = "job_detail_following_company";
    // Model chuẩn hóa dữ liệu công việc đang xem; được tạo từ Intent rồi thay bằng response API.
    private Job job;
    // Các vùng giao diện của trang: nội dung cuộn, thẻ đầu trang, thanh tab và nội dung tab.
    private LinearLayout content, headerContainer, tabsContainer, tabRow, tabContent;
    // TextViews và indicator được giữ theo cùng index để cập nhật tab đã chọn.
    private final List<TextView> tabs = new ArrayList<>();
    private final List<View> tabIndicators = new ArrayList<>();
    // Nút thao tác dưới màn hình: lưu việc và bắt đầu ứng tuyển.
    private ImageButton saveButton;
    private Button applyButton;
    // Index tab hiện tại và hai trạng thái cá nhân cần khôi phục sau khi Activity bị tạo lại.
    private int selectedTab;
    private boolean saved, followingCompany;

    /** Tạo Intent cho chi tiết việc và truyền định danh/dữ liệu cần để khởi tạo màn hình. */
    public static Intent intent(Context context, Job job) {
        Intent intent = new Intent(context, JobDetailsActivity.class);
        intent.putExtra(EXTRA_JOB_JSON, toJson(job).toString());
        return intent;
    }

    /** Chuyển các trường cần thiết của Job thành JSON để Activity nhận dữ liệu thống nhất từ nhiều danh sách. */
    private static JSONObject toJson(Job job) {
        JSONObject json = new JSONObject();
        JSONObject client = new JSONObject();
        JSONObject organization = new JSONObject();
        try {
            json.put("id", job.id); json.put("title", job.title); json.put("description", job.description);
            json.put("category", job.category); json.put("status", job.status); json.put("location", job.location);
            json.put("isRemote", job.remote); json.put("salaryMin", 0); json.put("displayPay", job.pay); json.put("currency", job.currency);
            json.put("employmentType", job.type); json.put("minExperienceMonths", job.minExperienceMonths);
            client.put("companyName", job.company); client.put("logoUrl", job.companyLogoUrl);
            client.put("location", job.companyLocation);
            if ("organization".equals(job.companyScope)) {
                organization.put("id", job.companyId); organization.put("name", job.company);
                organization.put("logoUrl", job.companyLogoUrl); organization.put("description", job.companyDescription);
                organization.put("industry", job.industry); organization.put("sizeBand", job.companySize);
                organization.put("website", job.companyWebsite);
                organization.put("verificationStatus", job.companyVerified ? "VERIFIED" : "PENDING");
                json.put("organization", organization);
            } else json.put("client", client);
        } catch (JSONException ignored) { }
        return json;
    }

    /** Gắn XML, đọc job đầu vào, khôi phục trạng thái và bắt đầu tải chi tiết mới nhất. */
    @Override protected void onCreate(@Nullable Bundle state) {
        super.onCreate(state);
        setContentView(R.layout.activity_job_details);
        SystemBarInsets.apply(findViewById(R.id.job_detail_root));
        content = findViewById(R.id.job_detail_content);
        headerContainer = findViewById(R.id.job_detail_header);
        tabsContainer = findViewById(R.id.job_detail_tabs_container);
        saveButton = findViewById(R.id.job_detail_save);
        applyButton = findViewById(R.id.job_detail_apply);
        findViewById(R.id.job_detail_back).setOnClickListener(v -> finish());
        findViewById(R.id.job_detail_more).setOnClickListener(v -> shareJob());
        String raw = getIntent().getStringExtra(EXTRA_JOB_JSON);
        try { job = new Job(new JSONObject(raw == null ? "{}" : raw)); }
        catch (JSONException ignored) { finish(); return; }
        saved = state == null ? getIntent().getBooleanExtra("saved", false)
                : state.getBoolean(STATE_SAVED, false);
        followingCompany = state != null && state.getBoolean(STATE_FOLLOWING_COMPANY, false);
        selectedTab = state == null ? 0 : Math.max(0, Math.min(2, state.getInt(STATE_SELECTED_TAB, 0)));
        applyButton.setText("Ứng tuyển ngay");
        applyButton.setOnClickListener(v -> openApplication());
        saveButton.setOnClickListener(v -> toggleSaved());
        render();
        if (!TextUtils.isEmpty(job.id)) loadDetails();
    }

    /** Lưu tab, trạng thái lưu việc và theo dõi công ty trước khi Android tái tạo màn hình. */
    @Override
    protected void onSaveInstanceState(Bundle outState) {
        outState.putInt(STATE_SELECTED_TAB, selectedTab);
        outState.putBoolean(STATE_SAVED, saved);
        outState.putBoolean(STATE_FOLLOWING_COMPANY, followingCompany);
        super.onSaveInstanceState(outState);
    }

    /** Đổi dp sang pixel theo mật độ thiết bị để kích thước view giống nhau trên các màn hình. */
    private int dp(int value) { return Math.round(value * getResources().getDisplayMetrics().density); }
    /** Đọc màu từ resource hiện tại thay vì hard-code mã màu trong view Java. */
    private int color(int id) { return ContextCompat.getColor(this, id); }

    /** Tải dữ liệu công khai mới nhất; trạng thái user như saved/follow được xử lý riêng. */
    private void loadDetails() {
        ApiClient.request(this, Request.Method.GET, "jobs/" + job.id, null, false, response -> {
            if (isFinishing() || isDestroyed()) return;
            JSONObject data = ApiClient.data(response);
            if (data != null && data.length() > 0) {
                boolean wasSaved = saved;
                job = new Job(data);
                saved = wasSaved;
                render();
            }
        }, error -> { });
    }

    /** Xây lại các phần hiển thị từ model hiện tại và khôi phục đúng tab được chọn. */
    private void render() {
        ((TextView) findViewById(R.id.job_detail_toolbar_title)).setText(job.title);
        saveButton.setImageResource(saved ? R.drawable.ic_job_heart_filled : R.drawable.ic_job_heart);
        content.removeAllViews();
        headerContainer.removeAllViews();
        tabsContainer.removeAllViews();
        tabs.clear();
        tabIndicators.clear();
        addHeaderCard();
        addTabBar();
        tabContent = content;
        showTab(selectedTab);
    }

    /** Dựng thẻ đầu trang gồm logo, tên việc/công ty và thông tin tóm tắt. */
    /** Dựng phần đầu trang với doanh nghiệp, lương và thao tác chính của tin đang xem. */
    private void addHeaderCard() {
        LinearLayout card = verticalPanel();
        LinearLayout top = new LinearLayout(this);
        top.setGravity(Gravity.CENTER_VERTICAL);
        FrameLayout logoFrame = new FrameLayout(this);
        logoFrame.setBackgroundResource(R.drawable.company_logo_background);
        ImageView logo = new ImageView(this);
        logo.setScaleType(ImageView.ScaleType.FIT_CENTER);
        logoFrame.addView(logo, new FrameLayout.LayoutParams(-1, -1));
        TextView fallback = label(initials(job.company), 14, R.color.accent, true);
        fallback.setGravity(Gravity.CENTER);
        logoFrame.addView(fallback, new FrameLayout.LayoutParams(-1, -1));
        top.addView(logoFrame, new LinearLayout.LayoutParams(dp(50), dp(50)));
        LinearLayout detail = verticalPanelTransparent();
        detail.setPadding(dp(12), 0, 0, 0);
        TextView title = label(job.title, 16, R.color.ink, true);
        title.setMaxLines(2); title.setEllipsize(TextUtils.TruncateAt.END);
        detail.addView(title);
        String badge = job.companyVerified ? " ✓" : "";
        TextView company = label(job.company + badge, 13, R.color.gray, false);
        company.setMaxLines(2); company.setEllipsize(TextUtils.TruncateAt.END);
        company.setClickable(!job.companyId.isEmpty());
        company.setFocusable(!job.companyId.isEmpty());
        if (!job.companyId.isEmpty()) {
            company.setOnClickListener(v -> openCompanyDetails());
            company.setContentDescription("Mở thông tin công ty " + job.company);
        }
        LinearLayout.LayoutParams companyParams = new LinearLayout.LayoutParams(-1, -2);
        companyParams.topMargin = dp(5); detail.addView(company, companyParams);
        TextView status = label("Đang tuyển", 12, R.color.accent, true);
        LinearLayout.LayoutParams statusParams = new LinearLayout.LayoutParams(-1, -2);
        statusParams.topMargin = dp(4); detail.addView(status, statusParams);
        top.addView(detail, new LinearLayout.LayoutParams(0, -2, 1));
        card.addView(top);
        LinearLayout metrics = new LinearLayout(this);
        metrics.setOrientation(LinearLayout.HORIZONTAL);
        metrics.setPadding(0, dp(12), 0, 0);
        metrics.addView(metric("Mức lương", compactPay(job.pay)), new LinearLayout.LayoutParams(0, -2, 1));
        metrics.addView(metricDivider(), new LinearLayout.LayoutParams(dp(1), dp(34)));
        metrics.addView(metric("Địa điểm", job.location), new LinearLayout.LayoutParams(0, -2, 1));
        metrics.addView(metricDivider(), new LinearLayout.LayoutParams(dp(1), dp(34)));
        metrics.addView(metric("Kinh nghiệm", experienceLabel()), new LinearLayout.LayoutParams(0, -2, 1));
        card.addView(metrics);
        headerContainer.addView(card);
        RemoteImageLoader.load(job.companyLogoUrl, logo, dp(240), dp(240), false, 0, new Callback() {
            @Override public void onSuccess() { fallback.setVisibility(View.GONE); }
            @Override public void onError(Exception error) { fallback.setVisibility(View.VISIBLE); }
        });
    }

    /** Dựng thanh ba tab thông tin, công ty và mức độ cạnh tranh. */
    /** Tạo thanh ba tab; danh sách nhãn và vạch chọn dùng cùng chỉ số để đồng bộ trạng thái. */
    private void addTabBar() {
        tabRow = new LinearLayout(this);
        tabRow.setGravity(Gravity.CENTER_VERTICAL);
        tabRow.setBackgroundColor(color(R.color.card_background));
        tabRow.setElevation(dp(1));
        String[] names = {"Thông tin", "Công ty", "Mức độ cạnh tranh"};
        for (int i = 0; i < names.length; i++) {
            final int index = i;
            LinearLayout cell = new LinearLayout(this);
            cell.setOrientation(LinearLayout.VERTICAL);
            LinearLayout.LayoutParams cellParams = new LinearLayout.LayoutParams(0, -2, 1);
            tabRow.addView(cell, cellParams);
            TextView tab = label(names[i], 12, R.color.gray, false);
            tab.setGravity(Gravity.CENTER);
            tab.setSingleLine(true);
            tab.setPadding(dp(3), dp(12), dp(3), dp(10));
            cell.addView(tab, new LinearLayout.LayoutParams(-1, -2));
            tabs.add(tab);
            tab.setOnClickListener(v -> { selectedTab = index; showTab(index); });
            View indicator = new View(this);
            cell.addView(indicator, new LinearLayout.LayoutParams(-1, dp(2)));
            tabIndicators.add(indicator);
        }
        tabsContainer.addView(tabRow);
    }

    /** Đổi tab được chọn và render nội dung tương ứng vào vùng nội dung tab. */
    /** Chỉ dựng nội dung tab được chọn để giảm view không cần thiết nhưng vẫn giữ chung Activity. */
    private void showTab(int index) {
        if (tabContent == null) return;
        for (int i = 0; i < tabs.size(); i++) {
            tabs.get(i).setTextColor(color(i == index ? R.color.accent : R.color.gray));
            tabs.get(i).setTypeface(android.graphics.Typeface.create("sans-serif", i == index ? Typeface.BOLD : Typeface.NORMAL));
            tabIndicators.get(i).setBackgroundColor(color(i == index ? R.color.accent : R.color.card_background));
        }
        tabContent.removeAllViews();
        if (index == 0) renderInformation();
        else if (index == 1) renderCompany();
        else renderCompetition();
    }

    /** Hiển thị mô tả, yêu cầu, thu nhập, quyền lợi và địa điểm API trả về. */
    /** Hiển thị mô tả, yêu cầu, quyền lợi và địa điểm của tin tuyển dụng. */
    private void renderInformation() {
        if (job.companyVerified) addNotice("Tin tuyển dụng từ doanh nghiệp đã xác minh.");
        addSection("Mô tả công việc"); addParagraphs(job.description);
        if (!TextUtils.isEmpty(job.skills)) { addSection("Kỹ năng yêu cầu"); addText(job.skills); }
        addSection("Thông tin chung");
        addKeyValue("Hình thức làm việc", join(job.type, job.workArrangement));
        addKeyValue("Kinh nghiệm", experienceLabel());
        addKeyValue("Hạn ứng tuyển", TextUtils.isEmpty(job.closingDate) ? "Chưa cung cấp" : job.closingDate);
        addKeyValue("Ngày đăng", TextUtils.isEmpty(job.postedDate) ? "Đang tuyển" : job.postedDate);
        if (!TextUtils.isEmpty(job.location)) addKeyValue("Địa điểm", job.location);
        addSection("Thu nhập"); addText(job.pay);
    }

    /** Hiển thị thông tin doanh nghiệp và nút mở trang công ty riêng. */
    /** Hiển thị dữ liệu hồ sơ công ty và nút theo dõi; hồ sơ này tách khỏi nội dung ứng tuyển. */
    private void renderCompany() {
        addSection("Thông tin công ty");
        if (!job.companyId.isEmpty()) {
            Button companyPage = new Button(this);
            companyPage.setText("Xem trang công ty  →");
            LinearLayout.LayoutParams companyPageParams = new LinearLayout.LayoutParams(-1, dp(44));
            companyPageParams.bottomMargin = dp(8);
            tabContent.addView(companyPage, companyPageParams);
            companyPage.setOnClickListener(v -> openCompanyDetails());
        }
        addKeyValue("Tên công ty", job.company);
        if (!TextUtils.isEmpty(job.industry)) addKeyValue("Lĩnh vực", job.industry);
        if (!TextUtils.isEmpty(job.companyLocation)) addKeyValue("Địa chỉ", job.companyLocation);
        if (!TextUtils.isEmpty(job.companyWebsite)) addKeyValue("Website", job.companyWebsite);
        if (!TextUtils.isEmpty(job.companySize)) addKeyValue("Quy mô", job.companySize);
        addSection("Giới thiệu công ty");
        addText(TextUtils.isEmpty(job.companyDescription) ? "Chưa có thông tin giới thiệu." : job.companyDescription);
        if (!job.companyId.isEmpty()) {
            Button follow = new Button(this);
            follow.setText(followingCompany ? "Đang theo dõi · Bỏ theo dõi" : "Theo dõi công ty");
            LinearLayout.LayoutParams params = new LinearLayout.LayoutParams(-1, dp(46));
            params.topMargin = dp(12); tabContent.addView(follow, params);
            loadCompanyFollowState(follow);
            follow.setOnClickListener(v -> toggleFollow(follow));
        }
    }

    /** Hiển thị dữ liệu cạnh tranh nếu API cung cấp, không tự suy đoán dữ liệu thiếu. */
    /** Hiển thị thông tin cạnh tranh nếu API cung cấp; dữ liệu thiếu không được tự suy diễn thành số liệu. */
    private void renderCompetition() {
        addSection("Tình hình tuyển dụng");
        addNotice(job.applicationCount == 0 ? "Chưa có dữ liệu ứng tuyển cho tin này." :
                job.applicationCount + " hồ sơ đã được gửi cho vị trí này.");
        addKeyValue("Trạng thái tin", "Đang nhận hồ sơ");
        addText("Số hồ sơ không đại diện cho xác suất trúng tuyển. Hãy đọc kỹ yêu cầu và gửi CV phù hợp.");
    }

    /** Gửi POST/DELETE theo trạng thái follow hiện tại rồi cập nhật nút khi server phản hồi. */
    /** Gửi thao tác theo dõi/bỏ theo dõi; chỉ đổi trạng thái giao diện sau khi máy chủ xác nhận. */
    private void toggleFollow(Button button) {
        if (SessionStore.accessToken(this).isEmpty()) { loginPrompt(); return; }
        button.setEnabled(false);
        int method = followingCompany ? Request.Method.DELETE : Request.Method.POST;
        ApiClient.request(this, method,
                "profiles/companies/" + job.companyScope + "/" + job.companyId + "/follow", null, true,
                response -> {
                    followingCompany = !followingCompany;
                    button.setEnabled(true);
                    button.setText(followingCompany ? "Đang theo dõi · Bỏ theo dõi" : "Theo dõi công ty");
                },
                error -> { button.setEnabled(true); AppFeedback.show(findViewById(android.R.id.content), ApiClient.errorMessage(error), AppFeedback.Kind.ERROR); });
    }

    /** Đọc trạng thái theo dõi thực từ API để nút không chỉ dựa vào state tạm trên UI. */
    /** Tải quan hệ theo dõi thuộc tài khoản hiện tại; khách vẫn xem chi tiết công khai nhưng không theo dõi. */
    private void loadCompanyFollowState(Button button) {
        if (SessionStore.accessToken(this).isEmpty()) return;
        ApiClient.request(this, Request.Method.GET, "profiles/companies/following", null, true,
                response -> {
                    JSONArray items = ApiClient.items(response);
                    followingCompany = false;
                    if (items != null) for (int i = 0; i < items.length(); i++) {
                        JSONObject item = items.optJSONObject(i);
                        if (item != null && job.companyId.equals(item.optString("companyId"))) {
                            followingCompany = true;
                            break;
                        }
                    }
                    button.setText(followingCompany ? "Đang theo dõi · Bỏ theo dõi" : "Theo dõi công ty");
                }, error -> { });
    }

    /** Lưu hoặc bỏ lưu việc; khách được chuyển sang luồng đăng nhập trước khi ghi dữ liệu cá nhân. */
    /** Lưu hoặc bỏ lưu tin qua API; thao tác này cần tài khoản và không sửa nội dung tin tuyển dụng. */
    private void toggleSaved() {
        if (SessionStore.accessToken(this).isEmpty()) { loginPrompt(); return; }
        int method = saved ? Request.Method.DELETE : Request.Method.POST;
        saveButton.setEnabled(false);
        ApiClient.request(this, method, "jobs/" + job.id + "/save", null, true,
                response -> { saved = !saved; saveButton.setImageResource(saved ? R.drawable.ic_job_heart_filled : R.drawable.ic_job_heart); saveButton.setEnabled(true); },
                error -> { saveButton.setEnabled(true); AppFeedback.show(findViewById(android.R.id.content), ApiClient.errorMessage(error), AppFeedback.Kind.ERROR); });
    }

    /** Mở form ứng tuyển dùng chung và truyền job ID/model qua Intent. */
    /** Kiểm tra điều kiện từ backend rồi mở một luồng ứng tuyển duy nhất cho mọi điểm đi vào. */
    private void openApplication() {
        if (SessionStore.accessToken(this).isEmpty()) { loginPrompt(); return; }
        applyButton.setEnabled(false);
        JobInteractionEligibilityClient.check(this, job.id, new JobInteractionEligibilityClient.Listener() {
            @Override public void onEligible() {
                if (isFinishing()) return;
                applyButton.setEnabled(true);
                Intent intent = new Intent(JobDetailsActivity.this, JobApplicationActivity.class);
                intent.putExtra(JobApplicationActivity.EXTRA_JOB_ID, job.id);
                intent.putExtra(JobApplicationActivity.EXTRA_JOB_TITLE, job.title);
                intent.putExtra(JobApplicationActivity.EXTRA_JOB_JSON, toJson(job).toString());
                startActivity(intent);
            }
            @Override public void onRejected(String message) {
                if (isFinishing()) return;
                applyButton.setEnabled(true);
                AppFeedback.show(findViewById(android.R.id.content), message);
            }
            @Override public void onFailure(com.android.volley.VolleyError error) {
                if (isFinishing()) return;
                applyButton.setEnabled(true);
                AppFeedback.show(findViewById(android.R.id.content), ApiClient.errorMessage(error), AppFeedback.Kind.ERROR);
            }
        });
    }

    /** Mở trang thông tin công ty, tách biệt với dữ liệu riêng của tin tuyển dụng. */
    /** Mở hồ sơ công ty theo scope và ID do API trả về, tránh nhầm hồ sơ Organization/ClientProfile. */
    private void openCompanyDetails() {
        if (job.companyId.isEmpty()) return;
        Intent intent = new Intent(this, CompanyDetailsActivity.class);
        intent.putExtra(CompanyDetailsActivity.EXTRA_COMPANY_ID, job.companyId);
        intent.putExtra(CompanyDetailsActivity.EXTRA_COMPANY_NAME, job.company);
        intent.putExtra(CompanyDetailsActivity.EXTRA_COMPANY_LOGO, job.companyLogoUrl);
        intent.putExtra(CompanyDetailsActivity.EXTRA_COMPANY_SCOPE, job.companyScope);
        startActivity(intent);
    }

    /** Giải thích cần đăng nhập cho thao tác cá nhân mà không khóa phần xem tin công khai. */
    private void loginPrompt() {
        new com.timkiemvieclam.helper.LocalizedAlertDialogBuilder(this).setTitle("Cần đăng nhập")
                .setMessage("Đăng nhập để ứng tuyển hoặc lưu việc làm.")
                .setPositiveButton("Đăng nhập", (d, w) -> startActivity(new Intent(this, AuthActivity.class)))
                .setNegativeButton("Để sau", null).show();
    }

    /** Chuyển liên kết hoặc nội dung tin sang Android Sharesheet để ứng dụng khác tiếp nhận. */
    private void shareJob() {
        Intent share = new Intent(Intent.ACTION_SEND).setType("text/plain")
                .putExtra(Intent.EXTRA_TEXT, job.title + " · " + job.company + " · " + job.location);
        startActivity(Intent.createChooser(share, "Chia sẻ việc làm"));
    }

    /** Thêm tiêu đề nhóm vào nội dung tab để chia phần thông tin dài thành các mục dễ đọc. */
    private void addSection(String title) {
        TextView view = label(title, 15, R.color.ink, true);
        LinearLayout.LayoutParams params = new LinearLayout.LayoutParams(-1, -2);
        params.topMargin = dp(16); params.bottomMargin = dp(7);
        tabContent.addView(view, params);
    }
    /** Thêm đoạn văn đã chuẩn hóa; giá trị rỗng không tạo khoảng trống thừa trên trang. */
    private void addText(String text) {
        TextView view = label(text, 13, R.color.gray, false);
        view.setLineSpacing(dp(3), 1f);
        LinearLayout.LayoutParams params = new LinearLayout.LayoutParams(-1, -2);
        params.bottomMargin = dp(8); tabContent.addView(view, params);
    }
    /** Chia mô tả nhiều dòng thành các đoạn riêng để dấu đầu dòng và khoảng cách hiển thị rõ. */
    private void addParagraphs(String source) {
        if (TextUtils.isEmpty(source)) { addText("Nhà tuyển dụng chưa cung cấp mô tả công việc."); return; }
        // Gộp các dòng nội dung liền nhau để tránh tạo quá nhiều TextView trên luồng giao diện.
        // Tiêu đề mục vẫn được dựng riêng để giữ cấu trúc mô tả như dữ liệu nhà tuyển dụng nhập.
        StringBuilder paragraph = new StringBuilder();
        for (String line : source.replace("\r", "").split("\n+")) {
            String trimmed = line.trim();
            if (trimmed.isEmpty()) continue;
            if (trimmed.startsWith("#") || trimmed.endsWith(":")) {
                if (paragraph.length() > 0) {
                    addText(paragraph.toString());
                    paragraph.setLength(0);
                }
                addSection(trimmed.replaceAll("^[# ]+|:$", ""));
            } else {
                if (paragraph.length() > 0) paragraph.append('\n');
                paragraph.append(trimmed.replaceFirst("^[-*]\\s+", "• "));
            }
        }
        if (paragraph.length() > 0) addText(paragraph.toString());
    }
    /** Trình bày một cặp nhãn/giá trị; không hiển thị trường thiếu như chữ "null". */
    private void addKeyValue(String key, String value) {
        LinearLayout row = new LinearLayout(this);
        row.setGravity(Gravity.TOP);
        row.setPadding(0, dp(9), 0, dp(9));
        TextView label = label(key, 12, R.color.gray, false);
        row.addView(label, new LinearLayout.LayoutParams(dp(112), -2));
        TextView detail = label(TextUtils.isEmpty(value) ? "Chưa cung cấp" : value, 13, R.color.ink, false);
        detail.setLineSpacing(dp(2), 1f);
        row.addView(detail, new LinearLayout.LayoutParams(0, -2, 1));
        tabContent.addView(row, new LinearLayout.LayoutParams(-1, -2));
        View divider = new View(this);
        divider.setBackgroundColor(color(R.color.line));
        LinearLayout.LayoutParams dividerParams = new LinearLayout.LayoutParams(-1, dp(1));
        dividerParams.leftMargin = dp(112);
        tabContent.addView(divider, dividerParams);
    }
    /** Hiện ghi chú ngắn theo ngữ cảnh, ví dụ dữ liệu hạn chế hoặc chưa có. */
    private void addNotice(String text) {
        TextView view = label(text, 12, R.color.accent, true);
        view.setPadding(dp(12), dp(10), dp(12), dp(10));
        view.setBackgroundResource(R.drawable.job_row_background);
        tabContent.addView(view, new LinearLayout.LayoutParams(-1, -2));
    }
    /** Tạo một chỉ số trong thẻ đầu trang; nhãn và giá trị được căn theo cùng cấu trúc. */
    private LinearLayout metric(String title, String value) {
        LinearLayout col = verticalPanelTransparent(); col.setGravity(Gravity.CENTER);
        TextView name = label(title, 10, R.color.gray, false); name.setGravity(Gravity.CENTER);
        TextView data = label(value, 11, R.color.accent, true); data.setGravity(Gravity.CENTER);
        data.setMaxLines(2); data.setEllipsize(TextUtils.TruncateAt.END);
        col.addView(name);
        LinearLayout.LayoutParams valueParams = new LinearLayout.LayoutParams(-1, -2);
        valueParams.topMargin = dp(3);
        col.addView(data, valueParams);
        return col;
    }
    /** Tạo vạch phân tách giữa các chỉ số để không nhập nhằng mức lương, địa điểm và kinh nghiệm. */
    private View metricDivider() {
        View divider = new View(this);
        divider.setBackgroundColor(color(R.color.line));
        divider.setAlpha(0.75f);
        return divider;
    }
    /** Tạo khung nền cho nhóm thông tin thường có nhiều dòng. */
    private LinearLayout verticalPanel() {
        LinearLayout panel = verticalPanelTransparent();
        panel.setPadding(dp(14), dp(14), dp(14), dp(14));
        panel.setBackgroundResource(R.drawable.panel_background);
        return panel;
    }
    /** Tạo nhóm dọc không nền cho nội dung đã nằm trong một thẻ bao bên ngoài. */
    private LinearLayout verticalPanelTransparent() {
        LinearLayout layout = new LinearLayout(this); layout.setOrientation(LinearLayout.VERTICAL); return layout;
    }
    /** Tạo nhãn chữ dùng chung và lấy màu từ resource để giao diện nhất quán với theme. */
    private TextView label(String text, int size, int colorId, boolean bold) {
        TextView view = new TextView(this); view.setText(text); view.setTextSize(size); view.setTextColor(color(colorId));
        if (bold) view.setTypeface(android.graphics.Typeface.create("sans-serif", Typeface.BOLD)); return view;
    }
    /** Chuyển số tháng kinh nghiệm API thành nhãn tiếng Việt dễ đọc cho ứng viên. */
    private String experienceLabel() {
        if (job.minExperienceMonths < 0) return "Không yêu cầu kinh nghiệm";
        if (job.minExperienceMonths == 0) return "Chưa có kinh nghiệm";
        if (job.minExperienceMonths < 12) return "Từ " + job.minExperienceMonths + " tháng";
        int years = job.minExperienceMonths / 12;
        return "Từ " + years + " năm";
    }
    /** Rút gọn số tiền cho thẻ tổng quan mà vẫn giữ nguyên chuỗi khi không phân tích được. */
    private String compactPay(String value) {
        if (TextUtils.isEmpty(value) || !value.toUpperCase(java.util.Locale.ROOT).contains("VND")) return value;
        java.util.regex.Matcher matcher = java.util.regex.Pattern.compile("\\d[\\d,]*").matcher(value);
        java.util.List<String> compactValues = new java.util.ArrayList<>();
        java.util.List<Double> amounts = new java.util.ArrayList<>();
        while (matcher.find()) {
            try {
                double amount = Double.parseDouble(matcher.group().replace(",", ""));
                amounts.add(amount);
                compactValues.add(new java.text.DecimalFormat("#.#").format(amount / 1_000_000d));
            } catch (NumberFormatException ignored) { return value; }
        }
        if (amounts.isEmpty()) return value;
        for (double amount : amounts) if (amount < 1_000_000d) return value;
        java.util.regex.Matcher values = java.util.regex.Pattern.compile("\\d[\\d,]*").matcher(value);
        StringBuffer compact = new StringBuffer();
        int index = 0;
        while (values.find() && index < compactValues.size()) {
            values.appendReplacement(compact, java.util.regex.Matcher.quoteReplacement(compactValues.get(index++)));
        }
        values.appendTail(compact);
        return compact.toString().replaceFirst("(?i)\\s*VND\\s*$", " triệu VND");
    }
    /** Tạo chữ viết tắt để thay logo khi công ty chưa có ảnh dùng được. */
    private String initials(String name) {
        if (TextUtils.isEmpty(name)) return "WB";
        String[] words = name.trim().split("\\s+");
        return words.length > 1 ? ("" + words[0].charAt(0) + words[1].charAt(0)).toUpperCase() : name.substring(0, Math.min(2, name.length())).toUpperCase();
    }
    /** Ghép hai thông tin tùy chọn, không để dấu phân cách thừa khi một phía bị thiếu. */
    private String join(String first, String second) {
        if (TextUtils.isEmpty(first)) return second == null ? "" : second;
        return TextUtils.isEmpty(second) ? first : first + " · " + second;
    }
}
