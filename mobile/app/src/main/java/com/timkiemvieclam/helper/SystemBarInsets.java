package com.timkiemvieclam.helper;

import android.view.View;

import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowInsetsCompat;

/**
 * Áp dụng vùng an toàn hệ thống cho root view trên các phiên bản Android edge-to-edge.
 * Padding lấy từ thiết bị hiện tại nên không phải đoán chiều cao status/navigation bar.
 */
public final class  SystemBarInsets {
    private SystemBarInsets() { }

    /** Gắn listener inset cho root; phải gọi sau setContentView để root đã tồn tại. */
    public static void apply(View root) {
        // Tránh nội dung bị status bar, thanh điều hướng hoặc phần khuyết màn hình che.
        ViewCompat.setOnApplyWindowInsetsListener(root, (view, insets) -> {
            Insets safeArea = insets.getInsets(
                    WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout());
            view.setPadding(safeArea.left, safeArea.top, safeArea.right, safeArea.bottom);
            return WindowInsetsCompat.CONSUMED;
        });
        ViewCompat.requestApplyInsets(root);
    }
}
