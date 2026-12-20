package com.timkiemvieclam.fragment;

import android.content.Intent;


import com.timkiemvieclam.activity.AuthActivity;
import com.timkiemvieclam.activity.ActivityHistoryActivity;
import com.timkiemvieclam.network.SessionStore;

/**
 * Điều phối đường đi từ trang Tài khoản tới đăng nhập hoặc lịch sử hoạt động.
 * ProfileFragment gọi controller khi user mở mục ứng tuyển/đã lưu/thông báo; controller kiểm tra session,
 * rồi mở ActivityHistoryActivity với section tương ứng. Tách điều hướng khỏi phần dựng menu.
 */
final class ProfileActivityHistoryController {
  // Fragment dùng để lấy Context và reset trang hồ sơ trước khi mở lịch sử.
  private final ProfileFragment owner;
  /** Liên kết controller với đúng ProfileFragment đang hiển thị. */
  ProfileActivityHistoryController(ProfileFragment owner) { this.owner=owner; }

    /** Trả true khi đã đăng nhập; nếu chưa thì mở AuthActivity và trả false. */
    boolean requireLogin() {
        if (!SessionStore.accessToken(owner.requireContext()).isEmpty()) return true;
        openLogin();
        return false;
    }

    /** Mở màn hình Google sign-in khi một mục cần dữ liệu cá nhân bị khách truy cập. */
    void openLogin() {
        owner.startActivity(new Intent(owner.requireContext(), AuthActivity.class));
    }

    /** Mở lịch sử với section key truyền qua Intent sau khi xác nhận có session. */
    void openActivitySection(String section) {
        if (!requireLogin()) return;
        owner.resetToHome();
        Intent intent = new Intent(owner.requireContext(), ActivityHistoryActivity.class);
        intent.putExtra(ActivityHistoryActivity.EXTRA_SECTION, section);
        owner.startActivity(intent);
    }

}
