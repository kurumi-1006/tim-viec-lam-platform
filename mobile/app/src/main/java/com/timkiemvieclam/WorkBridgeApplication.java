package com.timkiemvieclam;

import android.app.Activity;
import android.app.Application;
import android.os.Bundle;
import android.os.SystemClock;
import android.view.View;

import com.timkiemvieclam.helper.AppLanguage;

/**
 * Điểm khởi tạo cấp ứng dụng cho cấu hình dùng chung.
 * Áp dụng ngôn ngữ đã chọn vào resource context để Activity, Fragment và adapter
 * lấy cùng một bộ chuỗi khi được tạo; không chứa nghiệp vụ gọi API hay trạng thái màn hình.
 */
public final class WorkBridgeApplication extends Application implements Application.ActivityLifecycleCallbacks {
    /** Đăng ký theo dõi vòng đời để áp ngôn ngữ đã chọn lên mọi màn hình Android. */
    @Override public void onCreate() {
        super.onCreate();
        registerActivityLifecycleCallbacks(this);
    }

    /**
     * Theo dõi khi layout thay đổi để dịch cả những View được tạo động sau onCreate.
     * Giới hạn tần suất quét vì layout có thể phát nhiều sự kiện liên tiếp khi cuộn/đổi kích thước.
     */
    @Override public void onActivityCreated(Activity activity, Bundle state) {
        View decor = activity.getWindow().getDecorView();
        long[] lastScan = {0L};
        decor.getViewTreeObserver().addOnGlobalLayoutListener(() -> {
            long now = SystemClock.uptimeMillis();
            if (now - lastScan[0] < 250L) return;
            lastScan[0] = now;
            AppLanguage.applyToViewTree(activity, decor);
        });
    }

    /** Áp lại ngôn ngữ khi quay lại màn hình, ví dụ sau khi người dùng đổi ngôn ngữ ở Tài khoản. */
    @Override public void onActivityResumed(Activity activity) {
        AppLanguage.applyToViewTree(activity, activity.getWindow().getDecorView());
    }

    @Override public void onActivityStarted(Activity activity) { }
    @Override public void onActivityPaused(Activity activity) { }
    @Override public void onActivityStopped(Activity activity) { }
    @Override public void onActivitySaveInstanceState(Activity activity, Bundle state) { }
    @Override public void onActivityDestroyed(Activity activity) { }
}
