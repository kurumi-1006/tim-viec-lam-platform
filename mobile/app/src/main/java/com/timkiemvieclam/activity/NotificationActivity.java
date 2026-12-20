package com.timkiemvieclam.activity;

import com.timkiemvieclam.R;

import android.content.Intent;
import android.os.Bundle;
import android.content.res.ColorStateList;
import android.view.LayoutInflater;
import android.view.View;
import android.view.ViewGroup;
import android.widget.BaseAdapter;
import android.widget.Button;
import android.widget.ListView;
import android.widget.TextView;

import androidx.annotation.Nullable;
import androidx.appcompat.app.AlertDialog;
import androidx.appcompat.app.AppCompatActivity;
import androidx.swiperefreshlayout.widget.SwipeRefreshLayout;
import com.google.android.material.button.MaterialButton;
import android.widget.HorizontalScrollView;

import com.android.volley.Request;
import com.timkiemvieclam.helper.AppFeedback;
import com.timkiemvieclam.helper.SystemBarInsets;
import com.timkiemvieclam.network.ApiClient;
import com.timkiemvieclam.network.SessionStore;

import org.json.JSONArray;
import org.json.JSONObject;

import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

/**
 * Hộp thư thông báo của tài khoản đang đăng nhập.
 *
 * Activity chịu trách nhiệm tải thông báo từ API, lọc danh sách tại thiết bị,
 * mở nội dung và gửi yêu cầu đánh dấu đã đọc. Vì dữ liệu thuộc riêng từng tài khoản,
 * mọi lần tải đều yêu cầu phiên xác thực hợp lệ.
 */
public class NotificationActivity extends AppCompatActivity {
    // Mã lọc ổn định trong logic; nhãn tiếng Việt chỉ dùng để trình bày trên nút.
    private static final String FILTER_ALL = "ALL";
    private static final String FILTER_JOBS = "JOBS";
    private static final String FILTER_UNREAD = "UNREAD";
    // notifications là tập đã lọc để adapter vẽ; allNotifications là dữ liệu gốc nhận từ máy chủ.
    private final List<JSONObject> notifications = new ArrayList<>();
    private final List<JSONObject> allNotifications = new ArrayList<>();
    // ListView dựng dữ liệu đã lọc, không gọi API trực tiếp.
    private ListView list;
    // Vùng báo trạng thái tải, lỗi hoặc rỗng.
    private TextView status;
    // Nút hành động tùy trạng thái, ví dụ đăng nhập hoặc thử lại.
    private Button action;
    // Thanh lọc ngang, ẩn khi người dùng chưa đăng nhập.
    private HorizontalScrollView filters;
    // Nút lọc được giữ theo thứ tự tương ứng với FILTER_ALL/JOBS/UNREAD.
    private Button[] filterButtons;
    // Bộ lọc hiện tại được lưu qua vòng đời Activity để đổi cấu hình không làm mất lựa chọn.
    private String selectedFilter = FILTER_ALL;
    // Adapter chỉ chịu trách nhiệm vẽ hàng; dữ liệu vẫn do hai danh sách ở trên quản lý.
    private NotificationAdapter adapter;
    private SwipeRefreshLayout refreshLayout;

    @Override protected void onCreate(@Nullable Bundle state) {
        super.onCreate(state);
        // Khôi phục bộ lọc sau khi hệ điều hành tạo lại Activity, rồi gắn các sự kiện giao diện.
        setContentView(R.layout.activity_notification);
        SystemBarInsets.apply(findViewById(R.id.notification_root));
        list = findViewById(R.id.notification_feed);
        refreshLayout = findViewById(R.id.notification_refresh);
        refreshLayout.setColorSchemeResources(R.color.accent);
        refreshLayout.setOnChildScrollUpCallback((parent, child) -> list != null && list.canScrollVertically(-1));
        refreshLayout.setOnRefreshListener(() -> loadNotifications(true));
        status = findViewById(R.id.notification_status);
        action = findViewById(R.id.notification_action);
        filters = findViewById(R.id.notification_filters);
        filterButtons = new Button[]{
                findViewById(R.id.notification_filter_all),
                findViewById(R.id.notification_filter_jobs),
                findViewById(R.id.notification_filter_unread)
        };
        filterButtons[0].setOnClickListener(v -> selectFilter(FILTER_ALL));
        filterButtons[1].setOnClickListener(v -> selectFilter(FILTER_JOBS));
        filterButtons[2].setOnClickListener(v -> selectFilter(FILTER_UNREAD));
        if (state != null) selectedFilter = state.getString("notification_filter", FILTER_ALL);
        styleFilters();
        findViewById(R.id.notification_back).setOnClickListener(v -> finish());
        adapter = new NotificationAdapter();
        list.setAdapter(adapter);
        list.setOnItemClickListener((parent, view, position, id) -> openNotification(notifications.get(position)));
    }

    @Override protected void onSaveInstanceState(Bundle state) {
        state.putString("notification_filter", selectedFilter);
        super.onSaveInstanceState(state);
    }

    @Override protected void onResume() {
        super.onResume();
        // Tải lại khi quay lại màn hình để phản ánh thông báo mới hoặc trạng thái vừa đổi ở nơi khác.
        loadNotifications(false);
    }

    private void loadNotifications() {
        loadNotifications(false);
    }

    private void loadNotifications(boolean preserveContent) {
        // Xóa dữ liệu cũ trước khi yêu cầu mạng để không vô tình hiển thị thông báo của phiên trước.
        if (!preserveContent) {
            allNotifications.clear();
            notifications.clear();
            adapter.notifyDataSetChanged();
        }
        // Thông báo là dữ liệu riêng; khách chưa đăng nhập được hướng sang luồng đăng nhập thay vì gọi API.
        if (SessionStore.accessToken(this).isEmpty()) {
            filters.setVisibility(View.GONE);
            showMessage("Đăng nhập để xem thông báo của bạn.", "Đăng nhập", () ->
                    startActivity(new Intent(this, AuthActivity.class)));
            finishPullToRefresh();
            return;
        }
        filters.setVisibility(View.VISIBLE);
        if (!preserveContent || allNotifications.isEmpty()) showMessage("Đang tải thông báo…", null, null);
        ApiClient.request(this, Request.Method.GET, "notifications", null, true, response -> {
            allNotifications.clear();
            JSONArray items = ApiClient.items(response);
            for (int i = 0; i < items.length(); i++) {
                JSONObject item = items.optJSONObject(i);
                if (item != null) allNotifications.add(item);
            }
            renderNotifications();
            finishPullToRefresh();
        }, error -> {
            if (preserveContent && !allNotifications.isEmpty()) {
                AppFeedback.show(findViewById(android.R.id.content),
                        "Không làm mới được thông báo: " + ApiClient.errorMessage(error), AppFeedback.Kind.ERROR);
            } else {
                showMessage("Không tải được thông báo. " + ApiClient.errorMessage(error),
                        "Thử lại", this::loadNotifications);
            }
            finishPullToRefresh();
        });
    }

    private void finishPullToRefresh() {
        if (refreshLayout != null) refreshLayout.setRefreshing(false);
    }

    /** Ghi nhận bộ lọc do người dùng chọn rồi vẽ lại từ dữ liệu gốc đã tải. */
    private void selectFilter(String filter) {
        selectedFilter = filter;
        styleFilters();
        renderNotifications();
    }

    /** Làm nổi nút đang chọn để biểu diễn trạng thái lọc bằng giao diện và màu sắc. */
    private void styleFilters() {
        if (filterButtons == null) return;
        String[] values = {FILTER_ALL, FILTER_JOBS, FILTER_UNREAD};
        for (int i = 0; i < filterButtons.length; i++) {
            boolean selected = values[i].equals(selectedFilter);
            filterButtons[i].setTextColor(getColor(selected ? R.color.white : R.color.ink));
            filterButtons[i].setBackgroundTintList(ColorStateList.valueOf(
                    getColor(selected ? R.color.accent : R.color.card_background)));
            if (filterButtons[i] instanceof MaterialButton) {
                ((MaterialButton) filterButtons[i]).setStrokeColor(ColorStateList.valueOf(
                        getColor(selected ? R.color.accent : R.color.line)));
            }
        }
    }

    /** Áp dụng lọc tại thiết bị; allNotifications luôn được giữ nguyên làm nguồn trước lọc. */
    private void renderNotifications() {
        // Bộ lọc chỉ áp dụng trên danh sách đã tải; máy chủ vẫn là nguồn dữ liệu chuẩn.
        notifications.clear();
        for (JSONObject item : allNotifications) {
            if (FILTER_UNREAD.equals(selectedFilter) && !item.isNull("readAt")) continue;
            if (FILTER_JOBS.equals(selectedFilter) && !isJobNotification(item)) continue;
            notifications.add(item);
        }
        adapter.notifyDataSetChanged();
        if (notifications.isEmpty()) {
            showMessage(allNotifications.isEmpty()
                    ? "Bạn chưa có thông báo nào."
                    : FILTER_UNREAD.equals(selectedFilter)
                        ? "Bạn đã đọc hết thông báo."
                        : "Chưa có thông báo việc làm.", null, null);
        } else {
            hideMessage();
        }
    }

    /** Nhận diện thông báo việc làm bằng mã loại hoặc nội dung dự phòng từ API cũ. */
    private boolean isJobNotification(JSONObject item) {
        // API có thể phân loại bằng type hoặc chỉ cung cấp nội dung; dùng cả hai để hỗ trợ dữ liệu cũ.
        String type = item.optString("type", "").toUpperCase(Locale.ROOT);
        if (type.startsWith("JOB") || type.startsWith("APPLICATION") || type.contains("INTERVIEW")) return true;
        String content = (item.optString("title", "") + " " + item.optString("body", ""))
                .toLowerCase(Locale.ROOT);
        return content.contains("việc làm") || content.contains("ứng tuyển")
                || content.contains("hồ sơ") || content.contains("phỏng vấn");
    }

    /** Mở nội dung thông báo và cho phép đánh dấu đã đọc khi bản ghi còn unread. */
    private void openNotification(JSONObject item) {
        // Chỉ đưa ra hành động đánh dấu đã đọc nếu thông báo còn unread và có mã để gửi về máy chủ.
        boolean unread = item.isNull("readAt");
        String id = item.optString("id", "");
        AlertDialog.Builder dialog = new AlertDialog.Builder(this)
                .setTitle(item.optString("title", "Thông báo"))
                .setMessage(item.optString("body", ""));
        if (unread && !id.isEmpty()) {
            dialog.setPositiveButton("Đánh dấu đã đọc", (d, which) -> markRead(item));
            dialog.setNegativeButton("Đóng", null);
        } else dialog.setPositiveButton("Đóng", null);
        dialog.show();
    }

    /** Yêu cầu máy chủ đánh dấu đã đọc rồi mới cập nhật JSON trên thiết bị. */
    private void markRead(JSONObject item) {
        // Cập nhật giao diện sau phản hồi thành công, tránh báo đã đọc nếu máy chủ từ chối yêu cầu.
        String id = item.optString("id", "");
        if (id.isEmpty()) return;
        ApiClient.request(this, Request.Method.PATCH, "notifications/" + id + "/read",
                new JSONObject(), true, response -> {
                    try { item.put("readAt", Instant.now().toString()); }
                    catch (org.json.JSONException ignored) { }
                    adapter.notifyDataSetChanged();
                }, error -> AppFeedback.show(findViewById(android.R.id.content),
                        "Không đánh dấu được thông báo: " + ApiClient.errorMessage(error),
                        AppFeedback.Kind.ERROR));
    }

    /** Chuyển danh sách sang trạng thái thông báo và gắn nút hành động nếu có callback. */
    private void showMessage(String message, @Nullable String label, @Nullable Runnable callback) {
        status.setText(message);
        status.setVisibility(View.VISIBLE);
        list.setVisibility(View.GONE);
        action.setVisibility(label == null ? View.GONE : View.VISIBLE);
        if (label != null) {
            action.setText(label);
            action.setOnClickListener(v -> callback.run());
        }
    }

    /** Ẩn vùng trạng thái và đưa danh sách trở lại khi đã có dữ liệu để vẽ. */
    private void hideMessage() {
        status.setVisibility(View.GONE);
        action.setVisibility(View.GONE);
        list.setVisibility(View.VISIBLE);
    }

    /** Đổi thời gian ISO từ API sang định dạng Việt Nam; timestamp sai không làm hỏng toàn danh sách. */
    private String time(String value) {
        // Hỗ trợ cả timestamp có múi giờ lẫn ISO-8601 UTC; dữ liệu sai định dạng không làm hỏng cả danh sách.
        try {
            Instant instant;
            try { instant = OffsetDateTime.parse(value).toInstant(); }
            catch (Exception ignored) { instant = Instant.parse(value); }
            return DateTimeFormatter.ofPattern("dd/MM/yyyy · HH:mm", Locale.forLanguageTag("vi"))
                    .withZone(java.time.ZoneId.systemDefault()).format(instant);
        } catch (Exception ignored) { return ""; }
    }

    private final class NotificationAdapter extends BaseAdapter {
        /** Số hàng là số thông báo sau lọc để ListView chỉ hiển thị đúng bộ dữ liệu hiện tại. */
        @Override public int getCount() { return notifications.size(); }
        /** Trả về JSON của hàng; vị trí được lấy từ danh sách đã lọc. */
        @Override public Object getItem(int position) { return notifications.get(position); }
        /** ID hiển thị của adapter dùng vị trí vì API không yêu cầu ID ổn định cho ListView này. */
        @Override public long getItemId(int position) { return position; }

        /** Tái sử dụng view của ListView và ghép tiêu đề, nội dung, thời gian cùng trạng thái đọc. */
        @Override public View getView(int position, View convertView, ViewGroup parent) {
            View row = convertView == null
                    ? LayoutInflater.from(NotificationActivity.this).inflate(R.layout.row_notification, parent, false)
                    : convertView;
            JSONObject item = notifications.get(position);
            boolean unread = item.isNull("readAt");
            ((TextView) row.findViewById(R.id.notification_title)).setText(
                    (unread ? "●  " : "") + item.optString("title", "Thông báo"));
            ((TextView) row.findViewById(R.id.notification_body)).setText(item.optString("body", ""));
            ((TextView) row.findViewById(R.id.notification_time)).setText(time(item.optString("createdAt", "")));
            row.setBackgroundColor(getColor(unread ? R.color.accent_soft : R.color.surface));
            return row;
        }
    }
}
