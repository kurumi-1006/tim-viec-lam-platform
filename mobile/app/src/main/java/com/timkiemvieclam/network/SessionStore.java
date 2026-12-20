package com.timkiemvieclam.network;

import android.content.Context;
import android.content.SharedPreferences;

/**
 * Đóng gói đọc, ghi và xóa phiên cục bộ để UI không thao tác trực tiếp với storage.
 */
public final class SessionStore {
    // Dùng application context vì SharedPreferences tồn tại theo ứng dụng, không theo vòng đời một màn hình.
    /** Lấy kho key-value riêng của app; dùng application context để tránh giữ Activity. */
    private static SharedPreferences prefs(Context context) {
        return context.getApplicationContext().getSharedPreferences("backend_session", Context.MODE_PRIVATE);
    }
    /** Đọc access token để ApiClient gắn vào header Authorization. Chuỗi rỗng nghĩa là chưa đăng nhập. */
    public static String accessToken(Context context) { return prefs(context).getString("access", ""); }
    /** Đọc refresh token, chỉ dùng khi backend từ chối access token đã hết hạn. */
    public static String refreshToken(Context context) { return prefs(context).getString("refresh", ""); }
    /** Đọc tên hiển thị đã lưu để dựng giao diện tài khoản mà không parse token ở UI. */
    public static String displayName(Context context) { return prefs(context).getString("name", ""); }
    /** Lưu bộ thông tin phiên sau khi backend xác minh đăng nhập thành công. */
    public static void save(Context context, String access, String refresh, String name) {
        // Ghi token và tên hiển thị cùng lúc sau khi backend đã xác minh; apply ghi bất đồng bộ trên đĩa.
        prefs(context).edit().putString("access", access).putString("refresh", refresh)
                .putString("name", name).apply();
    }
    /** Thay token mới sau khi refresh, giữ nguyên tên tài khoản hiện có. */
    public static void updateTokens(Context context, String access, String refresh) {
        // Chỉ thay credential luân phiên, giữ tên tài khoản để không làm nhấp nháy phần hồ sơ.
        prefs(context).edit().putString("access", access).putString("refresh", refresh).apply();
    }
    /** Cập nhật tên nếu API trả về giá trị có nội dung; tránh ghi đè tên tốt bằng chuỗi rỗng. */
    public static void updateDisplayName(Context context, String name) {
        if (name != null && !name.trim().isEmpty()) prefs(context).edit().putString("name", name.trim()).apply();
    }
    /** Xóa toàn bộ trạng thái đăng nhập cục bộ, thường dùng khi logout hoặc refresh thất bại. */
    public static void clear(Context context) { prefs(context).edit().clear().apply(); }
    private SessionStore() { }
}
