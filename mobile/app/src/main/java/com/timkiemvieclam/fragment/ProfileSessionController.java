package com.timkiemvieclam.fragment;


import androidx.core.content.ContextCompat;
import androidx.credentials.ClearCredentialStateRequest;
import androidx.credentials.CredentialManager;
import androidx.credentials.CredentialManagerCallback;
import androidx.credentials.exceptions.ClearCredentialException;

import com.android.volley.Request;
import com.timkiemvieclam.network.ApiClient;
import com.timkiemvieclam.network.SessionStore;

import org.json.JSONObject;

/**
 * Xử lý phiên đăng nhập bắt đầu từ trang Tài khoản, hiện tại gồm thao tác đăng xuất.
 * Gọi API logout, xóa token cục bộ và dọn credential state Google; sau đó yêu cầu Fragment cập nhật UI.
 * Tách session khỏi ProfileFragment để màn hình không tự quản lý token.
 */
final class ProfileSessionController {
  // Fragment cần cập nhật tên/nhãn sau khi phiên được xóa.
  private final ProfileFragment owner;
  /** Nhận Fragment chứa tài khoản để hiển thị kết quả logout và cập nhật trạng thái. */
  ProfileSessionController(ProfileFragment owner) { this.owner=owner; }

    /** Gửi yêu cầu logout nếu có session; guest thì chỉ dọn dữ liệu cục bộ còn sót. */
    void logout() {
        if (SessionStore.accessToken(owner.requireContext()).isEmpty()) {
            SessionStore.clear(owner.requireContext());
            owner.updateRoleUi();
            return;
        }

        ApiClient.request(owner.requireContext(), Request.Method.POST, "auth/logout",
                new JSONObject(), true,
                response -> {
                    if (!owner.isAdded()) return;
                    finishLogout();
                },
                error -> {
                    if (!owner.isAdded()) return;
                    owner.toast("Đăng xuất thất bại: " + ApiClient.errorMessage(error));
                });
    }

    /** Hoàn tất logout: dọn trạng thái Google, xóa token local và cập nhật trang Tài khoản. */
    private void finishLogout() {
        android.content.Context context = owner.requireContext();
        CredentialManager.create(context).clearCredentialStateAsync(
                new ClearCredentialStateRequest(), null, ContextCompat.getMainExecutor(context),
                new CredentialManagerCallback<Void, ClearCredentialException>() {
                    @Override
                    public void onResult(Void result) { }

                    @Override
                    public void onError(ClearCredentialException error) { }
                });
        SessionStore.clear(context);
        owner.updateRoleUi();
        owner.toast("Đã đăng xuất.");
    }
}
