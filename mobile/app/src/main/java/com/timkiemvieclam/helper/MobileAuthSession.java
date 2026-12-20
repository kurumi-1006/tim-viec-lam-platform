package com.timkiemvieclam.helper;

import android.app.Activity;

import com.timkiemvieclam.network.SessionStore;

import org.json.JSONObject;

/** Hoàn tất phiên Android sau khi Mobile API xác minh danh tính Google thành công. */
public final class MobileAuthSession {
    /** Giao diện phản hồi cho màn hình đăng nhập, tách helper lưu phiên khỏi cách trình bày UI. */
    public interface Listener {
        /** Báo lỗi nghiệp vụ hoặc kết quả đăng nhập để Activity quyết định cách hiển thị. */
        void onMessage(String message);
        /** Thông báo hoàn tất sau khi token đã được kiểm tra và lưu cục bộ. */
        void onComplete();
    }

    private MobileAuthSession() { }

    public static void complete(Activity activity, JSONObject authResponse, Listener listener) {
        // Lưu một lần token do server cấp, sau đó trả kết quả về màn hình đăng nhập gọi helper.
        JSONObject user = authResponse == null ? null : authResponse.optJSONObject("user");
        String access = authResponse == null ? "" : authResponse.optString("accessToken", "");
        String refresh = authResponse == null ? "" : authResponse.optString("refreshToken", "");
        if (access.isEmpty() || refresh.isEmpty()) {
            listener.onMessage("Không thể hoàn tất đăng nhập. Vui lòng thử lại.");
            return;
        }

        String email = user == null ? "" : user.optString("email", "");
        String name = user == null ? "" : user.optString("displayName", "");
        if (name.isEmpty()) {
            int at = email.indexOf('@');
            name = at > 0 ? email.substring(0, at) : "Người dùng";
        }
        SessionStore.save(activity, access, refresh, name);
        listener.onMessage("Đăng nhập thành công.");
        listener.onComplete();
    }
}
