package com.timkiemvieclam.fragment;

import android.content.Context;
import android.text.Editable;
import android.text.TextWatcher;
import android.view.View;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

import com.google.android.material.bottomsheet.BottomSheetDialog;
import com.timkiemvieclam.R;

import java.text.Normalizer;
import java.util.Collections;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;

/** Dialog tìm và chọn địa điểm tiếng Việt dùng trong luồng tìm việc. */
final class JobLocationPickerDialog {
    // Danh sách cấp tỉnh/thành theo địa giới hành chính được app cấu hình hiện tại.
    // Danh sách chọn độc lập với kết quả job để vẫn chọn được nơi chưa có tin tuyển dụng.
    // Danh mục tỉnh/thành cố định bảo đảm người dùng vẫn chọn được nơi chưa có tin tuyển dụng.
    static final String[] VIETNAM_PROVINCES = {
            "Hà Nội", "Hải Phòng", "Huế", "Đà Nẵng", "Cần Thơ", "Thành phố Hồ Chí Minh",
            "An Giang", "Bắc Ninh", "Cà Mau", "Cao Bằng", "Đắk Lắk", "Điện Biên",
            "Đồng Nai", "Đồng Tháp", "Gia Lai", "Hà Tĩnh", "Hưng Yên", "Khánh Hòa",
            "Lai Châu", "Lâm Đồng", "Lạng Sơn", "Lào Cai", "Nghệ An", "Ninh Bình",
            "Phú Thọ", "Quảng Ngãi", "Quảng Ninh", "Quảng Trị", "Sơn La", "Tây Ninh",
            "Thái Nguyên", "Thanh Hóa", "Tuyên Quang", "Vĩnh Long"
    };
    /** Trả địa điểm đã chọn cho màn hình gọi, nơi sở hữu trạng thái truy vấn tìm việc. */
    interface Listener { void selected(String location); }

    private JobLocationPickerDialog() { }

    /** Hiện danh sách địa điểm và lọc ngay khi nhập; kết quả được trả về chứ chưa tự gọi API. */
    static void show(Context context, String[] provinces, List<String> availableLocations,
                     String selectedLocation, Listener listener) {
        BottomSheetDialog sheet = new BottomSheetDialog(context);
        LinearLayout root = new LinearLayout(context);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setPadding(dp(context, 18), dp(context, 12), dp(context, 18), dp(context, 18));
        TextView title = new TextView(context);
        title.setText("Chọn địa điểm");
        title.setTextColor(context.getResources().getColor(R.color.ink));
        title.setTextSize(18);
        title.setTypeface(android.graphics.Typeface.create("sans-serif", android.graphics.Typeface.BOLD));
        root.addView(title, new LinearLayout.LayoutParams(-1, dp(context, 42)));
        EditText citySearch = new EditText(context);
        citySearch.setSingleLine(true); citySearch.setHint("Nhập tỉnh thành");
        citySearch.setPadding(dp(context, 12), 0, dp(context, 12), 0);
        citySearch.setBackgroundResource(R.drawable.input_background);
        root.addView(citySearch, new LinearLayout.LayoutParams(-1, dp(context, 44)));
        ScrollView scroll = new ScrollView(context);
        LinearLayout choices = new LinearLayout(context); choices.setOrientation(LinearLayout.VERTICAL);
        scroll.addView(choices);
        root.addView(scroll, new LinearLayout.LayoutParams(-1, dp(context, 390)));
        sheet.setContentView(root);
        // Tập hợp có thứ tự và loại trùng để địa điểm lấy từ tin không lặp với danh mục tỉnh.
        Runnable populate = () -> {
            choices.removeAllViews();
            String needle = normalize(citySearch.getText().toString());
            LinkedHashSet<String> locations = new LinkedHashSet<>();
            locations.add("Tất cả địa điểm");
            Collections.addAll(locations, provinces);
            locations.addAll(availableLocations);
            for (String location : locations) {
                if (!needle.isEmpty() && !normalize(location).contains(needle)) continue;
                TextView option = new TextView(context);
                option.setText(location);
                option.setTextColor(location.equals(selectedLocation)
                        ? context.getResources().getColor(R.color.accent)
                        : context.getResources().getColor(R.color.ink));
                option.setTextSize(15); option.setGravity(android.view.Gravity.CENTER_VERTICAL);
                option.setPadding(dp(context, 2), 0, dp(context, 2), 0);
                choices.addView(option, new LinearLayout.LayoutParams(-1, dp(context, 48)));
                View divider = new View(context);
                divider.setBackgroundColor(context.getResources().getColor(R.color.line));
                choices.addView(divider, new LinearLayout.LayoutParams(-1, dp(context, 1)));
                option.setOnClickListener(v -> { sheet.dismiss(); listener.selected(location); });
            }
        };
        populate.run();
        citySearch.addTextChangedListener(new TextWatcher() {
            @Override public void beforeTextChanged(CharSequence s, int start, int count, int after) { }
            @Override public void onTextChanged(CharSequence s, int start, int before, int count) { populate.run(); }
            @Override public void afterTextChanged(Editable s) { }
        });
        sheet.show();
    }

    /** Bỏ dấu tiếng Việt và chuẩn hóa chữ thường để gõ không dấu vẫn tìm được tên tỉnh. */
    private static String normalize(String value) {
        String normalized = Normalizer.normalize(value == null ? "" : value, Normalizer.Form.NFD)
                .replaceAll("\\p{InCombiningDiacriticalMarks}+", "")
                .replace('đ', 'd').replace('Đ', 'D');
        return normalized.toLowerCase(Locale.ROOT).trim();
    }

    /** Đổi kích thước giao diện từ dp sang pixel theo mật độ của thiết bị. */
    private static int dp(Context context, int value) {
        return (int) (value * context.getResources().getDisplayMetrics().density + 0.5f);
    }
}
