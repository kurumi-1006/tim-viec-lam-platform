package com.timkiemvieclam.activity;

import android.os.Bundle;
import android.widget.ImageButton;
import android.widget.TextView;

import androidx.appcompat.app.AppCompatActivity;

import com.timkiemvieclam.R;
import com.timkiemvieclam.fragment.ActivityFragment;
import com.timkiemvieclam.helper.SystemBarInsets;

/**
 * Vỏ Activity dùng chung cho lịch sử ứng tuyển và việc làm đã lưu.
 * Màn hình con được chọn bằng section truyền qua Intent, nhờ vậy hai luồng
 * có thể chia sẻ cùng thanh tiêu đề và cùng ActivityFragment mà không thêm tab gốc.
 */
public class ActivityHistoryActivity extends AppCompatActivity {
    public static final String EXTRA_SECTION = "activity_section";

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        setContentView(R.layout.activity_history);
        SystemBarInsets.apply(findViewById(R.id.activity_history_root));

        // Mặc định mở lịch sử ứng tuyển nếu caller không truyền section hợp lệ.
        String section = getIntent().getStringExtra(EXTRA_SECTION);
        if (section == null || section.trim().isEmpty()) section = "applications";
        TextView title = findViewById(R.id.activity_history_title);
        title.setText("saved".equals(section) ? "Việc làm đã lưu" : "Việc làm đã ứng tuyển");
        ImageButton back = findViewById(R.id.activity_history_back);
        back.setOnClickListener(v -> finish());

        if (state == null) {
            // Không tạo lại Fragment khi xoay màn hình; FragmentManager khôi phục fragment đã có.
            getSupportFragmentManager().beginTransaction()
                    .replace(R.id.activity_history_content, ActivityFragment.newInstance(section))
                    .commit();
        }
    }
}
