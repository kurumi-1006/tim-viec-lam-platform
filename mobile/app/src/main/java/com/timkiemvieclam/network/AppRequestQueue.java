package com.timkiemvieclam.network;

import android.content.Context;

import com.android.volley.RequestQueue;
import com.android.volley.toolbox.Volley;

/**
 * Hàng đợi Volley duy nhất của tiến trình Android.
 * Dùng chung hàng đợi giúp tái sử dụng worker/cache; không giữ Activity trong singleton
 * vì vòng đời Activity ngắn hơn vòng đời ứng dụng.
 */
public final class AppRequestQueue {
    // volatile kết hợp khóa lớp tạo singleton an toàn khi Volley được gọi từ nhiều callback/thread.
    private static volatile RequestQueue instance;

    /** Trả hàng đợi dùng chung; chỉ giữ Application context để không làm rò rỉ Activity. */
    public static RequestQueue get(Context context) {
        // volatile bảo đảm thread khác nhìn thấy instance đã khởi tạo đầy đủ.
        RequestQueue result = instance;
        if (result == null) {
            synchronized (AppRequestQueue.class) {
                result = instance;
                if (result == null) {
                    // Khởi tạo lười: app chỉ tạo các thread mạng khi request đầu tiên xuất hiện.
                    Context appContext = context.getApplicationContext();
                    instance = result = Volley.newRequestQueue(appContext);
                }
            }
        }
        return result;
    }

    private AppRequestQueue() { }
}
