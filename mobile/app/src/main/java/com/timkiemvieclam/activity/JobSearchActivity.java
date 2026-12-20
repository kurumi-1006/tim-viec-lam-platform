package com.timkiemvieclam.activity;

import com.timkiemvieclam.R;

import android.os.Bundle;

import androidx.annotation.Nullable;
import androidx.appcompat.app.AppCompatActivity;

import com.timkiemvieclam.fragment.JobsFragment;
import com.timkiemvieclam.helper.SystemBarInsets;

/**
 * Màn hình tìm kiếm công khai được mở từ ô tìm kiếm ở Trang chủ.
 * Nó tái sử dụng JobsFragment ở chế độ tìm kiếm công khai, nhưng không đi qua
 * tab Việc làm vốn có thể yêu cầu đăng nhập để hiển thị danh sách cá nhân hóa.
 */
public class JobSearchActivity extends AppCompatActivity {
    // Hợp đồng điều hướng với nơi gọi: query ban đầu được chuyển cho JobsFragment công khai.
    public static final String EXTRA_QUERY = "com.timkiemvieclam.extra.JOB_SEARCH_QUERY";

    /** Tạo vùng tìm việc riêng để khách chưa đăng nhập vẫn có thể tra cứu và xem chi tiết. */
    @Override
    protected void onCreate(@Nullable Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        setContentView(R.layout.activity_public_job_search);
        SystemBarInsets.apply(findViewById(R.id.public_job_search_root));

        if (savedInstanceState == null) {
            // Chỉ gắn Fragment ở lần tạo đầu; khi Android phục hồi Activity thì FragmentManager tự giữ trang hiện tại.
            JobsFragment fragment = JobsFragment.newPublicSearch(
                    getIntent().getStringExtra(EXTRA_QUERY));
            getSupportFragmentManager().beginTransaction()
                    .replace(R.id.public_job_search_fragment_container, fragment)
                    .commitNow();
        }
    }
}
