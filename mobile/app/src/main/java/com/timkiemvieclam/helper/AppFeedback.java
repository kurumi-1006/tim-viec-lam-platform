package com.timkiemvieclam.helper;

import android.view.View;

import com.google.android.material.snackbar.Snackbar;
import com.timkiemvieclam.R;
import android.content.Context;
import android.widget.Toast;

/** Chuẩn hóa thông báo thành công/lỗi ngay tại ngữ cảnh thao tác của người dùng. */
public final class AppFeedback {
    /** Mức độ thông báo quyết định màu và cách nhấn mạnh nội dung trên Snackbar. */
    public enum Kind { INFO, SUCCESS, ERROR }

    private AppFeedback() { }

    /** Tự phân loại thông báo tiếng Việt theo tiền tố để lời gọi đơn giản vẫn có màu phù hợp. */
    public static void show(View anchor, String message) {
        String value = message == null ? "" : message.trim();
        String normalized = value.toLowerCase(java.util.Locale.ROOT);
        Kind kind = normalized.startsWith("không") || normalized.startsWith("lỗi")
                || normalized.startsWith("chưa") || normalized.startsWith("phiên")
                ? Kind.ERROR
                : normalized.startsWith("đã") || normalized.startsWith("đăng nhập thành công")
                ? Kind.SUCCESS : Kind.INFO;
        show(anchor, value, kind);
    }

    /** Hiện thông báo ngắn ngay cạnh view đang thao tác; bỏ qua khi view hoặc nội dung không hợp lệ. */
    public static void show(View anchor, String message, Kind kind) {
        if (anchor == null || message == null || message.trim().isEmpty()) return;
        int color = kind == Kind.ERROR ? R.color.danger
                : kind == Kind.SUCCESS ? R.color.brand_primary : R.color.ink;
        String localized = AppLanguage.text(anchor.getContext(), message.trim());
        Snackbar.make(anchor, localized, Snackbar.LENGTH_LONG)
                .setBackgroundTint(anchor.getContext().getColor(color))
                .setTextColor(anchor.getContext().getColor(R.color.white))
                .setActionTextColor(anchor.getContext().getColor(R.color.highlight))
                .show();
    }

    /** Hiện lỗi chờ hành động và nút thử lại để người dùng chủ động khôi phục request. */
    public static void retry(View anchor, String message, String action, View.OnClickListener listener) {
        if (anchor == null) return;
        Snackbar.make(anchor, AppLanguage.text(anchor.getContext(), message), Snackbar.LENGTH_INDEFINITE)
                .setBackgroundTint(anchor.getContext().getColor(R.color.danger))
                .setTextColor(anchor.getContext().getColor(R.color.white))
                .setActionTextColor(anchor.getContext().getColor(R.color.white))
                .setAction(AppLanguage.text(anchor.getContext(), action), listener)
                .show();
    }

    /** Tạo Toast đã qua tra cứu ngôn ngữ; màn hình gọi quyết định thời điểm hiển thị. */
    public static Toast makeToast(Context context, CharSequence message, int duration) {
        String value = message == null ? "" : AppLanguage.text(context, message.toString());
        return Toast.makeText(context, value, duration);
    }
}
