package com.timkiemvieclam.fragment;

import android.net.Uri;
import android.view.View;
import android.view.ViewGroup;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.ImageView;
import android.widget.TextView;
import com.squareup.picasso.Callback;

import androidx.core.content.ContextCompat;

import com.android.volley.Request;
import com.timkiemvieclam.R;
import com.timkiemvieclam.helper.MultipartUpload;
import com.timkiemvieclam.network.ApiClient;
import com.timkiemvieclam.network.SessionStore;
import com.timkiemvieclam.network.RemoteImageLoader;

import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Kiểm tra và tải ảnh/CV bằng multipart, sau đó làm mới media theo phản hồi backend.
 */
final class ProfileMediaController {
    private final ProfileFragment owner;
    ProfileMediaController(ProfileFragment owner) { this.owner = owner; }

    void selectResume() {
        // CV là dữ liệu cá nhân; yêu cầu phiên trước khi mở bộ chọn tệp của Android.
        if (SessionStore.accessToken(owner.requireContext()).isEmpty()) {
            owner.toast("Đăng nhập để tải CV lên hồ sơ.");
            return;
        }
        owner.resumePicker.launch(new String[]{
                "application/pdf",
                "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
        });
    }

    void renderResumes(JSONArray resumes) {
        // Dọn các hàng cũ trước khi vẽ phản hồi mới để không lặp CV sau mỗi lần tải hồ sơ.
        if (owner.resumeList == null) return;
        if (owner.resumeSkeleton != null) owner.resumeSkeleton.setVisibility(View.GONE);
        owner.resumeList.removeAllViews();
        if (resumes == null || resumes.length() == 0) {
            owner.resumeList.setVisibility(View.GONE);
            owner.resumeEmptyState.setVisibility(View.VISIBLE);
            return;
        }
        owner.resumeEmptyState.setVisibility(View.GONE);
        owner.resumeList.setVisibility(View.VISIBLE);
        for (int i = 0; i < resumes.length(); i++) {
            JSONObject resume = resumes.optJSONObject(i);
            if (resume == null) continue;
            String id = resume.optString("id", "");
            String name = resume.optString("fileName", "CV ứng tuyển");
            LinearLayout row = new LinearLayout(owner.requireContext());
            row.setGravity(android.view.Gravity.CENTER_VERTICAL);
            row.setPadding(0, owner.dp(4), 0, owner.dp(4));
            TextView label = new TextView(owner.requireContext());
            label.setText(name);
            label.setTextColor(ContextCompat.getColor(owner.requireContext(), R.color.ink));
            label.setTextSize(14);
            label.setMaxLines(2);
            label.setEllipsize(android.text.TextUtils.TruncateAt.END);
            row.addView(label, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1));
            Button remove = new Button(owner.requireContext());
            remove.setText("Xóa");
            remove.setOnClickListener(v -> confirmDeleteResume(id, name));
            row.addView(remove, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, owner.dp(44)));
            owner.resumeList.addView(row);
        }
    }

    private void confirmDeleteResume(String id, String name) {
        // Xác nhận rõ ảnh hưởng trước khi xóa vì CV có thể đang được tham chiếu trong đơn ứng tuyển.
        if (id.isEmpty()) return;
        new com.timkiemvieclam.helper.LocalizedAlertDialogBuilder(owner.requireContext()).setTitle("Xóa CV?")
                .setMessage("CV “" + name + "” sẽ bị xóa khỏi hồ sơ và gỡ khỏi các đơn đang đính kèm CV này.")
                .setPositiveButton("Xóa", (dialog, which) -> ApiClient.request(owner.requireContext(), Request.Method.DELETE,
                        "ai/resumes/" + id, null, true,
                        response -> { owner.toast("Đã xóa CV."); owner.loadProfile(); },
                        error -> owner.toast("Không xóa được CV: " + ApiClient.errorMessage(error))))
                .setNegativeButton("Giữ lại", null).show();
    }

    void showUserAvatar(String avatarUrl) {
        // Cùng một ảnh đại diện xuất hiện ở header tài khoản và hồ sơ chi tiết, nên cập nhật đồng bộ cả hai.
        if (owner.homeUserAvatar == null || owner.profileDetailAvatar == null) return;
        ImageView[] targets = {owner.homeUserAvatar, owner.profileDetailAvatar};
        if (avatarUrl == null || avatarUrl.isEmpty()) {
            for (ImageView target : targets) {
                RemoteImageLoader.load("", target, 256, 256, true, R.drawable.ic_account_guest, null);
                target.setImageTintList(android.content.res.ColorStateList.valueOf(ContextCompat.getColor(owner.requireContext(), R.color.gray)));
                target.setClipToOutline(true);
            }
            owner.homeUserAvatar.setPadding(owner.dp(15), owner.dp(15), owner.dp(15), owner.dp(15));
            owner.profileDetailAvatar.setPadding(owner.dp(14), owner.dp(14), owner.dp(14), owner.dp(14));
            return;
        }
        for (ImageView target : targets) {
            target.setImageTintList(null);
            target.setPadding(0, 0, 0, 0);
            target.setScaleType(ImageView.ScaleType.CENTER_CROP);
            target.setClipToOutline(true);
            RemoteImageLoader.load(avatarUrl, target, 256, 256, true, 0, new Callback() {
                @Override public void onSuccess() { }
                @Override public void onError(Exception error) {
                    if (!owner.isAdded()) return;
                    RemoteImageLoader.load("", target, 256, 256, true, R.drawable.ic_account_guest, null);
                    target.setImageTintList(android.content.res.ColorStateList.valueOf(
                            ContextCompat.getColor(owner.requireContext(), R.color.gray)));
                    target.setPadding(target == owner.homeUserAvatar ? owner.dp(15) : owner.dp(14),
                            target == owner.homeUserAvatar ? owner.dp(15) : owner.dp(14),
                            target == owner.homeUserAvatar ? owner.dp(15) : owner.dp(14),
                            target == owner.homeUserAvatar ? owner.dp(15) : owner.dp(14));
                }
            });
        }
    }

    void selectAvatar() {
        if (!owner.requireLogin()) return;
        owner.avatarPicker.launch(new String[]{"image/*"});
    }

    void uploadResume(Uri uri) {
        // Uri do Document Picker trả về là handle của ContentResolver, không đảm bảo là đường dẫn tệp thật.
        // MultipartUpload đọc nội dung qua resolver và kiểm tra định dạng/kích thước trước khi gửi.
        if (owner.resumeUploading) return;
        owner.resumeUploading = true;
        setResumeUploadEnabled(false);
        MultipartUpload.prepare(owner.requireContext(), uri, "file", null, false,
                "Chọn tệp PDF hoặc DOCX.", 8 * 1024 * 1024,
                "CV phải nhỏ hơn hoặc bằng 8 MB.", new MultipartUpload.Callback() {
            @Override public void onReady(byte[] body, String boundary) {
                // Fragment có thể bị tháo trong lúc đọc file; không gọi API hay cập nhật view khi chủ sở hữu đã mất.
                if (!owner.isAdded()) return;
                ApiClient.requestMultipart(owner.requireContext(), Request.Method.POST, "ai/resumes", body, boundary, true,
                        response -> {
                            if (!owner.isAdded()) return;
                            // Đưa trạng thái nút về bình thường và tải lại hồ sơ sau khi máy chủ lưu CV thành công.
                            owner.resumeUploading = false;
                            setResumeUploadEnabled(true);
                            owner.toast("Đã tải CV lên hồ sơ.");
                            owner.loadProfile();
                        }, error -> {
                            if (!owner.isAdded()) return;
                            owner.resumeUploading = false;
                            setResumeUploadEnabled(true);
                            owner.toast("Không tải được CV: " + ApiClient.errorMessage(error));
                        });
            }
            @Override public void onError(String message) {
                if (!owner.isAdded()) return;
                owner.resumeUploading = false;
                setResumeUploadEnabled(true);
                owner.toast(message);
            }
        });
    }

    private void setResumeUploadEnabled(boolean enabled) {
        if (owner.resumeUploadButton != null) {
            owner.resumeUploadButton.setEnabled(enabled);
            owner.resumeUploadButton.setText(enabled ? "Tải CV lên" : "Đang đọc CV…");
        }
        if (owner.cvPageUploadButton != null) {
            owner.cvPageUploadButton.setEnabled(enabled);
            owner.cvPageUploadButton.setText(enabled ? "Tải CV lên" : "Đang đọc CV…");
        }
    }
    void uploadAvatar(Uri uri) {
        // Chỉ thay ảnh trên giao diện sau xác nhận từ server để tránh hiện ảnh tạm nhưng dữ liệu chưa được lưu.
        if (owner.avatarUploading) return;
        owner.avatarUploading = true;
        setAvatarUploadEnabled(false);
        setAvatarUploadStatus("Đang đọc ảnh đại diện…");
        MultipartUpload.prepare(owner.requireContext(), uri, "file", null, true,
                "Ảnh đại diện cần là PNG, JPEG hoặc WebP.",
                2 * 1024 * 1024, "Ảnh phải nhỏ hơn hoặc bằng 2 MB.", new MultipartUpload.Callback() {
            @Override public void onReady(byte[] body, String boundary) {
                if (!owner.isAdded()) return;
                setAvatarUploadStatus("Đang tải ảnh đại diện lên…");
                ApiClient.requestMultipart(owner.requireContext(), Request.Method.POST, "profiles/avatar", body, boundary, true,
                        response -> {
                            if (!owner.isAdded()) return;
                            // Xóa cache URL ảnh cũ trước khi tải lại để Picasso không tiếp tục hiện ảnh đã cache.
                            owner.avatarUploading = false;
                            setAvatarUploadEnabled(true);
                            setAvatarUploadStatus("Chạm để đổi ảnh");
                            JSONObject result = ApiClient.data(response);
                            String avatarUrl = result == null ? "" : owner.optionalText(result, "avatarUrl");
                            RemoteImageLoader.invalidate(avatarUrl);
                            showUserAvatar(avatarUrl);
                            owner.toast("Đã cập nhật ảnh đại diện.");
                            owner.loadProfile();
                        }, error -> {
                            if (!owner.isAdded()) return;
                            owner.avatarUploading = false;
                            setAvatarUploadEnabled(true);
                            setAvatarUploadStatus("Không tải được ảnh · chạm để thử lại");
                            owner.toast("Không tải được ảnh đại diện: " + ApiClient.errorMessage(error));
                        });
            }
            @Override public void onError(String message) {
                if (!owner.isAdded()) return;
                owner.avatarUploading = false;
                setAvatarUploadEnabled(true);
                setAvatarUploadStatus("Không tải được ảnh · chạm để thử lại");
                owner.toast(message);
            }
        });
    }

    private void setAvatarUploadEnabled(boolean enabled) {
        if (owner.homeUserAvatar != null) owner.homeUserAvatar.setEnabled(enabled);
        if (owner.profileDetailAvatar != null) owner.profileDetailAvatar.setEnabled(enabled);
        View root = owner.getView();
        if (root != null) {
            View action = root.findViewById(R.id.profile_detail_avatar_action);
            if (action != null) action.setEnabled(enabled);
        }
    }

    private void setAvatarUploadStatus(String value) {
        View root = owner.getView();
        if (root == null) return;
        View action = root.findViewById(R.id.profile_detail_avatar_action);
        if (action instanceof TextView) ((TextView) action).setText(value);
    }
}
