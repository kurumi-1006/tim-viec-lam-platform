package com.timkiemvieclam.fragment;

import android.view.View;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.TextView;


import com.android.volley.Request;
import com.timkiemvieclam.R;
import com.timkiemvieclam.helper.SkeletonLoadingView;
import com.timkiemvieclam.helper.AppFeedback;
import com.timkiemvieclam.network.ApiClient;
import com.timkiemvieclam.network.SessionStore;

import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Tải và lưu dữ liệu hồ sơ theo danh mục để thao tác không ghi đè nhóm khác.
 */
final class ProfileDataController {
    // Fragment sở hữu state profile và các section UI được cập nhật sau response.
    private final ProfileFragment owner;
    /** Lưu Fragment chủ để controller đọc session và render dữ liệu lên đúng trang. */
    ProfileDataController(ProfileFragment owner) { this.owner=owner; }

    /** Tải profile hiện tại; dùng generation để bỏ response cũ nếu đã có lần tải mới hơn. */
    void loadProfile() {
        loadProfile(null);
    }

    void loadProfile(Runnable onComplete) {
        // Chỉ tải khi giao diện hồ sơ đã được gắn và các vùng nội dung đã tạo xong.
        if (!owner.isAdded() || owner.profileCategorySections[0] == null) {
            complete(onComplete);
            return;
        }
        // Mỗi lần tải tăng version; callback chỉ được phép render nếu version vẫn là mới nhất.
        int generation = ++owner.profileLoadGeneration;
        if (SessionStore.accessToken(owner.requireContext()).isEmpty()) {
            // Xóa dữ liệu nhạy cảm khỏi bộ nhớ giao diện khi chuyển sang khách hoặc phiên đã hết.
            owner.currentProfileData = null;
            owner.renderProfileCategory(null);
            owner.homeAccountName.setText("Vui lòng đăng nhập");
            owner.homeAccountEmail.setText("Đăng nhập để quản lý hồ sơ");
            owner.profileDetailName.setText("Hồ sơ ứng viên");
            complete(onComplete);
            return;
        }
        if ("profile".equals(owner.pageNavigator.currentPage())
                && owner.currentProfileData == null) {
            // Chỉ dùng skeleton khi chưa có bản hồ sơ nào; khi refresh dữ liệu đã có thì tránh chớp trắng.
            for (View section : owner.profileCategorySections) {
                section.setVisibility(View.VISIBLE);
                LinearLayout skeleton = section.findViewById(R.id.profile_category_skeleton);
                skeleton.setVisibility(View.VISIBLE);
                SkeletonLoadingView.show(skeleton, 3, false);
                section.findViewById(R.id.profile_category_content).setVisibility(View.GONE);
                section.findViewById(R.id.profile_category_empty).setVisibility(View.GONE);
                section.findViewById(R.id.profile_category_add).setVisibility(View.GONE);
            }
        }
        if ("resumes".equals(owner.pageNavigator.currentPage()) && owner.resumeSkeleton != null) {
            owner.resumeList.setVisibility(View.GONE);
            owner.resumeEmptyState.setVisibility(View.GONE);
            owner.resumeSkeleton.setVisibility(View.VISIBLE);
            SkeletonLoadingView.show(owner.resumeSkeleton, 3, false);
        }
        ApiClient.request(owner.requireContext(), Request.Method.GET, "profiles/me", null, true,
                response -> {
                    // Bỏ phản hồi cũ nếu người dùng đã yêu cầu tải hồ sơ mới hơn trong lúc request trước chạy.
                    if (!owner.isAdded() || owner.getView() == null || generation != owner.profileLoadGeneration) {
                        complete(onComplete);
                        return;
                    }
                    JSONObject profile = ApiClient.data(response);
                    if (profile == null) {
                        showProfileLoadFailure("Không thể tải hồ sơ. Vui lòng thử lại.");
                        AppFeedback.show(owner.getView(), "Không nhận được dữ liệu hồ sơ.", AppFeedback.Kind.ERROR);
                        complete(onComplete);
                        return;
                    }
                    hideProfileSkeleton();
                    owner.currentProfileData = profile;
                    owner.renderProfileCategory(profile);

                    // API có thể đặt thông tin tài khoản ở profile.user hoặc trả một phần trường ở root.
                    JSONObject user = profile.optJSONObject("user");
                    if (user == null) user = profile;
                    String displayName = owner.optionalText(profile, "displayName");
                    if (displayName.isEmpty() && user != null) {
                        displayName = owner.optionalText(user, "displayName");
                    }
                    if (displayName.isEmpty()) {
                        displayName = SessionStore.displayName(owner.requireContext());
                    } else {
                        SessionStore.updateDisplayName(owner.requireContext(), displayName);
                    }

                    owner.homeAccountName.setText(displayName.isEmpty() ? "Tài khoản Tim Viec Lam" : displayName);
                    owner.profileDetailName.setText(displayName.isEmpty() ? "Hồ sơ ứng viên" : displayName);
                    String email = owner.optionalText(profile, "email");
                    if (email.isEmpty()) email = owner.optionalText(user, "email");
                    owner.homeAccountEmail.setText(email.isEmpty() ? "Tài khoản ứng viên" : email);
                    String avatarUrl = owner.optionalText(user, "avatarUrl");
                    if (avatarUrl.isEmpty()) avatarUrl = owner.optionalText(profile, "avatarUrl");
                    owner.showUserAvatar(avatarUrl);

                    // CV thuộc hồ sơ ứng viên; nếu backend chưa có nhánh freelancer thì renderResumes nhận null và hiện empty state.
                    JSONObject freelancer = profile.optJSONObject("freelancer");

                    owner.renderResumes(freelancer == null ? null : freelancer.optJSONArray("resumes"));
                    complete(onComplete);
                },
                error -> {
                    // Chỉ lỗi của request mới nhất được phép thay trạng thái màn hình hiện tại.
                    if (!owner.isAdded() || owner.getView() == null || generation != owner.profileLoadGeneration) {
                        complete(onComplete);
                        return;
                    }
                    showProfileLoadFailure("Không tải được hồ sơ. Kiểm tra kết nối rồi thử lại.");
                    AppFeedback.show(owner.getView(), "Không tải được hồ sơ: " + ApiClient.errorMessage(error), AppFeedback.Kind.ERROR);
                    if (error.networkResponse != null && error.networkResponse.statusCode == 401) {
                        owner.toast("Phiên đăng nhập hết hạn. Hãy đăng nhập lại.");
                    }
                    if ("resumes".equals(owner.pageNavigator.currentPage())) {
                        if (owner.resumeSkeleton != null) owner.resumeSkeleton.setVisibility(View.GONE);
                        owner.resumeEmptyState.setVisibility(View.VISIBLE);
                        AppFeedback.retry(owner.requireView(), "Không tải được danh sách CV: " + ApiClient.errorMessage(error),
                                "Thử lại", v -> loadProfile());
                    }
                    complete(onComplete);
                });
    }

    private void complete(Runnable onComplete) {
        if (onComplete != null) onComplete.run();
    }

    private void hideProfileSkeleton() {
        for (View section : owner.profileCategorySections) {
            View skeleton = section.findViewById(R.id.profile_category_skeleton);
            if (skeleton != null) skeleton.setVisibility(View.GONE);
        }
    }

    private void showProfileLoadFailure(String message) {
        // Không thay nội dung một hồ sơ đã có bằng màn lỗi toàn trang; lỗi chỉ thay empty state của lần tải đầu.
        if (!"profile".equals(owner.pageNavigator.currentPage()) || owner.currentProfileData != null) return;
        hideProfileSkeleton();
        for (int i = 0; i < owner.profileCategorySections.length; i++) {
            View section = owner.profileCategorySections[i];
            section.setVisibility(i == 0 ? View.VISIBLE : View.GONE);
            if (i != 0) continue;
            section.findViewById(R.id.profile_category_content).setVisibility(View.GONE);
            TextView empty = section.findViewById(R.id.profile_category_empty);
            empty.setText(message);
            empty.setVisibility(View.VISIBLE);
            Button retry = section.findViewById(R.id.profile_category_add);
            retry.setText("Thử lại");
            retry.setVisibility(View.VISIBLE);
            retry.setOnClickListener(v -> loadProfile());
        }
    }

    String skillNamesForEdit(JSONArray array) {
        // Chuyển cấu trúc skill lồng nhau từ API thành chuỗi dễ sửa trong ô nhập phân cách dấu phẩy.
        if (array == null) return "";
        StringBuilder result = new StringBuilder();
        for (int i = 0; i < array.length(); i++) {
            JSONObject item = array.optJSONObject(i);
            JSONObject skill = item == null ? null : item.optJSONObject("skill");
            String name = owner.optionalText(skill, "name");
            if (!name.isEmpty()) {
                if (result.length() > 0) result.append(", ");
                result.append(name);
            }
        }
        return result.toString();
    }

    String optionalText(JSONObject object, String key) {
        // Trả về chuỗi rỗng cho trường thiếu/null để giao diện không hiển thị chữ "null".
        if (object == null) return "";
        Object value = object.opt(key);
        if (value == null || value == JSONObject.NULL) return "";
        return String.valueOf(value).trim();
    }
}
