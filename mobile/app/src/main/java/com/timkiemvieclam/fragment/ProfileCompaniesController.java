package com.timkiemvieclam.fragment;

import android.view.View;
import android.view.ViewGroup;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.ImageView;
import android.widget.TextView;
import com.squareup.picasso.Callback;

import androidx.core.content.ContextCompat;

import com.android.volley.Request;
import com.timkiemvieclam.activity.MainActivity;
import com.timkiemvieclam.R;
import com.timkiemvieclam.helper.SkeletonLoadingView;
import com.timkiemvieclam.helper.AppFeedback;
import com.timkiemvieclam.network.ApiClient;
import com.timkiemvieclam.network.RemoteImageLoader;

import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Tải danh sách công ty ứng viên đang theo dõi và dựng từng hàng công ty trên trang hồ sơ.
 * Dữ liệu đến từ endpoint profiles/companies/following; Picasso hiển thị logo và ProfileFragment
 * cung cấp khung danh sách/empty state. Tách API + row rendering khỏi màn hình tài khoản chính.
 */
final class ProfileCompaniesController {
  // ProfileFragment sở hữu list, placeholder và thao tác mở danh sách công ty.
  private final ProfileFragment owner;
  /** Liên kết controller tới các vùng giao diện của trang Tài khoản. */
  ProfileCompaniesController(ProfileFragment owner) { this.owner=owner; }

    /** Tải danh sách theo dõi, rồi hiển thị skeleton, empty state, lỗi hoặc các hàng công ty. */
    void loadFollowedCompanies() {
        loadFollowedCompanies(null);
    }

    void loadFollowedCompanies(Runnable onComplete) {
        // Mỗi lần mở danh sách đều làm mới từ máy chủ; danh sách công ty thuộc tài khoản, không lấy từ dữ liệu job.
        if (!owner.isAdded() || owner.companyFollowingList == null) {
            complete(onComplete);
            return;
        }
        boolean preserveExisting = onComplete != null && owner.companyFollowingList.getChildCount() > 0;
        if (!preserveExisting) {
            owner.companyFollowingList.removeAllViews();
            owner.companyFollowingEmptyState.setVisibility(View.GONE);
            SkeletonLoadingView.show(owner.companyFollowingList, 3, false);
        }
        ApiClient.request(owner.requireContext(), Request.Method.GET, "profiles/companies/following", null, true,
                response -> {
                    // API hiện có thể bọc danh sách dưới data hoặc data.items; ApiClient chuẩn hóa hai dạng phổ biến.
                    if (!owner.isAdded() || owner.getView() == null) {
                        complete(onComplete);
                        return;
                    }
                    JSONArray items = ApiClient.items(response);
                    if (items == null) {
                        JSONObject data = ApiClient.data(response);
                        items = data == null ? null : data.optJSONArray("items");
                    }
                    owner.companyFollowingList.removeAllViews();
                    if (items == null || items.length() == 0) {
                        // Empty state có hành động dẫn tới danh sách việc làm để người dùng khám phá doanh nghiệp.
                        owner.companyFollowingList.removeAllViews();
                        owner.companyFollowingEmptyState.setVisibility(View.VISIBLE);
                        owner.companyFollowingEmpty.setText("Bạn chưa theo dõi công ty nào");
                        owner.companyFollowingBrowse.setText("Danh sách công ty");
                        owner.companyFollowingBrowse.setOnClickListener(v -> {
                            if (owner.getActivity() instanceof MainActivity) ((MainActivity) owner.getActivity()).openJobs("");
                        });
                        return;
                    }
                    owner.companyFollowingEmptyState.setVisibility(View.GONE);
                    for (int i = 0; i < items.length(); i++) {
                        JSONObject company = items.optJSONObject(i);
                        if (company != null) addFollowedCompany(company);
                    }
                    complete(onComplete);
                }, error -> {
                    // Khi tải lỗi, giữ lại nút thử lại thay vì thể hiện nhầm danh sách rỗng.
                    if (!owner.isAdded() || owner.getView() == null) {
                        complete(onComplete);
                        return;
                    }
                    if (preserveExisting) {
                        AppFeedback.show(owner.requireView(), "Không làm mới được công ty đang theo dõi: "
                                + ApiClient.errorMessage(error), AppFeedback.Kind.ERROR);
                        complete(onComplete);
                        return;
                    }
                    owner.companyFollowingList.removeAllViews();
                    owner.companyFollowingEmptyState.setVisibility(View.VISIBLE);
                    owner.companyFollowingEmpty.setText("Không tải được danh sách. Kiểm tra kết nối rồi thử lại.");
                    owner.companyFollowingBrowse.setText("Thử tải lại");
                    owner.companyFollowingBrowse.setOnClickListener(v -> owner.loadFollowedCompanies());
                    AppFeedback.retry(owner.requireView(), "Không tải được công ty đang theo dõi: " + ApiClient.errorMessage(error),
                            "Thử lại", v -> owner.loadFollowedCompanies());
                    complete(onComplete);
                });
    }

    private void complete(Runnable onComplete) {
        if (onComplete != null) onComplete.run();
    }

    private void addFollowedCompany(JSONObject company) {
        // ID và scope đi cùng nhau vì cùng tên công ty có thể là organization hoặc client trong backend.
        String id = company.optString("companyId", "");
        String scope = company.optString("scope", "organization");
        if (id.isEmpty()) return;
        LinearLayout card = new LinearLayout(owner.requireContext());
        card.setGravity(android.view.Gravity.CENTER_VERTICAL);
        card.setOrientation(LinearLayout.HORIZONTAL);
        card.setPadding(owner.dp(14), owner.dp(12), owner.dp(10), owner.dp(12));
        card.setBackgroundResource(R.drawable.job_row_background);
        LinearLayout.LayoutParams cardParams = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        cardParams.bottomMargin = owner.dp(8);
        owner.companyFollowingList.addView(card, cardParams);

        TextView mark = new TextView(owner.requireContext());
        String companyName = company.optString("name", "Doanh nghiệp").trim();
        mark.setText(companyName.isEmpty() ? "C" : companyName.substring(0, 1).toUpperCase(java.util.Locale.ROOT));
        mark.setTextColor(ContextCompat.getColor(owner.requireContext(), R.color.accent));
        mark.setTypeface(android.graphics.Typeface.create("sans-serif", android.graphics.Typeface.BOLD));
        mark.setGravity(android.view.Gravity.CENTER);
        mark.setBackgroundResource(R.drawable.company_logo_background);
        android.widget.FrameLayout logoFrame = new android.widget.FrameLayout(owner.requireContext());
        logoFrame.setBackgroundResource(R.drawable.company_logo_background);
        logoFrame.addView(mark, new android.widget.FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        card.addView(logoFrame, new LinearLayout.LayoutParams(owner.dp(42), owner.dp(42)));
        // Chữ cái đầu là placeholder tức thì; logo từ xa phủ lên trên nếu tải thành công.
        String imageUrl = company.optString("logoUrl", "");
        if (!imageUrl.isEmpty()) {
            ImageView logo = new ImageView(owner.requireContext());
            logo.setScaleType(ImageView.ScaleType.FIT_CENTER);
            logoFrame.addView(logo, new android.widget.FrameLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
            RemoteImageLoader.load(imageUrl, logo, owner.dp(100), owner.dp(100), false, 0, new Callback() {
                @Override public void onSuccess() { }
                @Override public void onError(Exception error) {
                    if (owner.isAdded() && logo.getParent() == logoFrame) logoFrame.removeView(logo);
                }
            });
        }

        LinearLayout labels = new LinearLayout(owner.requireContext());
        labels.setOrientation(LinearLayout.VERTICAL);
        labels.setPadding(owner.dp(12), 0, owner.dp(8), 0);
        card.addView(labels, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1));
        TextView name = new TextView(owner.requireContext());
        name.setText(companyName.isEmpty() ? "Doanh nghiệp" : companyName);
        name.setTextColor(ContextCompat.getColor(owner.requireContext(), R.color.ink));
        name.setTextSize(15);
        name.setTypeface(android.graphics.Typeface.create("sans-serif", android.graphics.Typeface.BOLD));
        labels.addView(name);
        String detail = company.optString("industry", "");
        if (detail.isEmpty()) detail = company.optString("location", "");
        if (!detail.isEmpty()) {
            TextView subtitle = new TextView(owner.requireContext());
            subtitle.setText(detail);
            subtitle.setTextColor(ContextCompat.getColor(owner.requireContext(), R.color.gray));
            subtitle.setTextSize(12);
            LinearLayout.LayoutParams subParams = new LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            subParams.topMargin = owner.dp(3);
            labels.addView(subtitle, subParams);
        }
        Button unfollow = new Button(owner.requireContext());
        unfollow.setText("Đang theo dõi");
        unfollow.setTextSize(11);
        card.addView(unfollow, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, owner.dp(40)));
        unfollow.setOnClickListener(v -> {
            // Khóa nút trong lúc cập nhật để tránh gửi DELETE nhiều lần; chỉ tải lại sau phản hồi thành công.
            unfollow.setEnabled(false);
            ApiClient.request(owner.requireContext(), Request.Method.DELETE,
                    "profiles/companies/" + scope + "/" + id + "/follow", null, true,
                    result -> { if (owner.isAdded()) { owner.toast("Đã bỏ theo dõi công ty."); owner.loadFollowedCompanies(); } },
                    error -> { if (owner.isAdded() && owner.getView() != null) { unfollow.setEnabled(true); owner.toast("Không thể bỏ theo dõi: " + ApiClient.errorMessage(error)); } });
        });
    }
}
