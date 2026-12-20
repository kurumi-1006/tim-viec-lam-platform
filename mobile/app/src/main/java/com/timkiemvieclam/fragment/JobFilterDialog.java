package com.timkiemvieclam.fragment;

import android.content.Context;
import android.content.res.ColorStateList;
import android.view.View;
import android.view.ViewGroup;
import android.widget.ArrayAdapter;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.Spinner;
import android.widget.TextView;

import com.google.android.material.bottomsheet.BottomSheetDialog;
import com.google.android.material.chip.Chip;
import com.google.android.material.chip.ChipGroup;
import com.timkiemvieclam.R;

import java.util.ArrayList;
import java.util.List;

/**
 * Bottom sheet gom các tiêu chí lọc của luồng tìm việc ứng viên.
 * Lớp chỉ giữ lựa chọn tạm thời; host mới chuyển chúng thành query và tải kết quả,
 * nên đóng sheet không tự thay đổi bộ lọc đang được áp dụng.
 */
final class JobFilterDialog {
    /** Hợp đồng trả lựa chọn về Fragment; hộp thoại không tự gửi request hoặc sửa state đang áp dụng. */
    interface Listener {
        /** Xóa mọi lựa chọn tạm và yêu cầu màn hình tải lại không kèm bộ lọc. */
        void onReset();
        /** Trả snapshot tiêu chí để màn hình cập nhật state và gọi API tìm kiếm. */
        void onApply(Selection selection);
    }

    /** Bản sao bộ lọc đang chỉnh trong sheet; chỉ được áp dụng khi người dùng bấm nút xác nhận. */
    static final class Selection {
        // Giá trị rỗng tương ứng “Tất cả”; giá trị còn lại là mã mà Mobile API hiểu.
        // Loại hợp đồng mà API nhận, ví dụ toàn thời gian hoặc bán thời gian.
        String jobType = "";
        // Cách làm việc: tại văn phòng, kết hợp hoặc từ xa.
        String arrangement = "";
        // Tiền tệ của mức lương; ứng dụng mobile hiện giới hạn dữ liệu hiển thị ở VND.
        String currency = "";
        // Tên ngành lấy từ danh mục/kết quả công khai; được mã hóa khi tạo URL.
        String industry = "";
        // Nhóm kinh nghiệm tối thiểu của tin tuyển dụng.
        String experience = "";
        // Cận dưới và cận trên để server lọc mức lương; chuỗi rỗng nghĩa là không giới hạn phía đó.
        String amountMin = "";
        String amountMax = "";
        // Tỉnh/thành đang chọn; giá trị mặc định tương đương không giới hạn địa điểm.
        String location = "Tất cả địa điểm";
    }

    private final Context context;

    JobFilterDialog(Context context) {
        this.context = context;
    }

    void show(List<String> availableIndustries, List<String> availableLocations,
              Selection current, Listener listener) {
        BottomSheetDialog dialog = new BottomSheetDialog(context);
        LinearLayout page = new LinearLayout(context);
        page.setOrientation(LinearLayout.VERTICAL);
        page.setBackgroundColor(color(R.color.surface));

        LinearLayout header = new LinearLayout(context);
        header.setGravity(android.view.Gravity.CENTER_VERTICAL);
        header.setPadding(dp(18), 0, dp(12), 0);
        TextView title = new TextView(context);
        title.setText("Bộ lọc");
        title.setTextColor(color(R.color.ink));
        title.setTextSize(18);
        title.setTypeface(android.graphics.Typeface.create("sans-serif", android.graphics.Typeface.BOLD));
        header.addView(title, new LinearLayout.LayoutParams(0, dp(56), 1));
        TextView close = new TextView(context);
        close.setText("×");
        close.setTextSize(26);
        close.setTextColor(color(R.color.ink));
        close.setGravity(android.view.Gravity.CENTER);
        header.addView(close, new LinearLayout.LayoutParams(dp(44), dp(48)));
        close.setOnClickListener(view -> dialog.dismiss());
        page.addView(header);

        ScrollView scroll = new ScrollView(context);
        LinearLayout form = new LinearLayout(context);
        form.setOrientation(LinearLayout.VERTICAL);
        form.setPadding(dp(18), dp(4), dp(18), dp(14));
        scroll.addView(form);
        page.addView(scroll, new LinearLayout.LayoutParams(-1, 0, 1));

        addLocationPicker(form, availableLocations, current);

        String[] typeLabels = {"Tất cả", "Toàn thời gian", "Bán thời gian", "Thực tập", "Làm tại nhà"};
        String[] typeValues = {"", "FULL_TIME", "PART_TIME", "INTERNSHIP", "REMOTE"};
        String[] experienceLabels = {"Tất cả", "Chưa có kinh nghiệm", "Dưới 1 năm", "1 năm", "2 năm", "3 năm", "4 năm", "5 năm", "Trên 5 năm"};
        String[] experienceValues = {"", "NONE", "UNDER_1", "1", "2", "3", "4", "5", "OVER_5"};
        ChipGroup experienceGroup = addChipGroup(form, "Kinh nghiệm", experienceLabels, experienceValues, current.experience);

        String[] salaryLabels = {"Tất cả", "Dưới 10 triệu", "10–15 triệu", "15–20 triệu", "20–25 triệu", "25–30 triệu", "30–50 triệu", "Trên 50 triệu"};
        String[] salaryValues = {"", "0:10000000", "10000000:15000000", "15000000:20000000", "20000000:25000000", "25000000:30000000", "30000000:50000000", "50000000:"};
        String currentRange = (current.amountMin.isEmpty() && !current.amountMax.isEmpty() ? "0" : current.amountMin)
                + ":" + current.amountMax;
        String selectedRange = "";
        for (String value : salaryValues) {
            if (value.equals(currentRange)
                    || (current.amountMin.isEmpty() && current.amountMax.isEmpty() && value.isEmpty())) {
                selectedRange = value;
            }
        }
        ChipGroup salaryGroup = addChipGroup(form, "Mức lương", salaryLabels, salaryValues, selectedRange);

        List<String> industryOptions = new ArrayList<>();
        industryOptions.add("Chọn ngành nghề");
        industryOptions.addAll(availableIndustries);
        if (!current.industry.isEmpty() && !industryOptions.contains(current.industry)) {
            industryOptions.add(current.industry);
        }
        String[] industryValues = industryOptions.toArray(new String[0]);
        Spinner industrySpinner = addSpinner(form, "Ngành nghề", industryValues);
        selectValue(industrySpinner, industryValues,
                current.industry.isEmpty() ? industryValues[0] : current.industry);

        String selectedType = "REMOTE".equals(current.arrangement) ? "REMOTE" : current.jobType;
        ChipGroup typeGroup = addChipGroup(form, "Loại hình", typeLabels, typeValues, selectedType);

        LinearLayout footer = new LinearLayout(context);
        footer.setOrientation(LinearLayout.HORIZONTAL);
        footer.setPadding(dp(16), dp(10), dp(16), dp(12));
        Button reset = new Button(context);
        reset.setText("Xóa lọc");
        reset.setBackgroundResource(R.drawable.input_background);
        Button apply = new Button(context);
        apply.setText("Áp dụng");
        reset.setAllCaps(false);
        reset.setTextColor(color(R.color.ink));
        apply.setAllCaps(false);
        apply.setTextColor(color(R.color.black));
        apply.setBackgroundTintList(ColorStateList.valueOf(color(R.color.accent)));
        footer.addView(reset, new LinearLayout.LayoutParams(0, dp(48), 1));
        LinearLayout.LayoutParams applyParams = new LinearLayout.LayoutParams(0, dp(48), 1);
        applyParams.leftMargin = dp(8);
        footer.addView(apply, applyParams);
        page.addView(footer);

        int sheetHeight = (int) (context.getResources().getDisplayMetrics().heightPixels * 0.86f);
        page.setLayoutParams(new ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, sheetHeight));
        dialog.setContentView(page);
        reset.setOnClickListener(view -> {
            dialog.dismiss();
            listener.onReset();
        });
        apply.setOnClickListener(view -> {
            Selection selection = new Selection();
            // REMOTE đi vào trường arrangement; các loại hình tuyển dụng khác đi vào jobType.
            String typeValue = chipValue(typeGroup);
            selection.arrangement = "REMOTE".equals(typeValue) ? "REMOTE" : "";
            selection.jobType = "REMOTE".equals(typeValue) ? "" : typeValue;
            String industryValue = industrySpinner.getSelectedItem() == null
                    ? "" : industrySpinner.getSelectedItem().toString();
            selection.industry = "Chọn ngành nghề".equals(industryValue) ? "" : industryValue;
            selection.location = locationValue.getText().toString();
            selection.experience = chipValue(experienceGroup);
            String range = chipValue(salaryGroup);
            // Mỗi chip lương chứa cận dưới:cận trên; cận trống biểu diễn khoảng mở.
            for (int i = 1; i < salaryValues.length; i++) {
                if (!salaryValues[i].equals(range)) continue;
                String[] bounds = range.split(":", -1);
                selection.amountMin = "0".equals(bounds[0]) ? "" : bounds[0];
                selection.amountMax = bounds.length > 1 ? bounds[1] : "";
                break;
            }
            selection.currency = range.isEmpty() ? "" : "VND";
            dialog.dismiss();
            listener.onApply(selection);
        });
        dialog.show();
        dialog.getBehavior().setPeekHeight(sheetHeight, true);
        dialog.getBehavior().setState(com.google.android.material.bottomsheet.BottomSheetBehavior.STATE_EXPANDED);
    }

    private TextView locationValue;

    /** Gắn bộ chọn địa điểm vào form; danh sách tỉnh không phụ thuộc số tin đang có trong response. */
    private void addLocationPicker(LinearLayout form, List<String> availableLocations,
                                   Selection current) {
        TextView label = new TextView(context);
        label.setText("Địa điểm");
        label.setTextColor(color(R.color.ink));
        label.setTextSize(14);
        label.setTypeface(android.graphics.Typeface.create("sans-serif", android.graphics.Typeface.BOLD));
        LinearLayout.LayoutParams labelParams = new LinearLayout.LayoutParams(-1, -2);
        labelParams.topMargin = dp(10);
        labelParams.bottomMargin = dp(6);
        form.addView(label, labelParams);

        locationValue = new TextView(context);
        locationValue.setGravity(android.view.Gravity.CENTER_VERTICAL);
        locationValue.setPadding(dp(12), 0, dp(12), 0);
        locationValue.setBackgroundResource(R.drawable.input_background);
        locationValue.setCompoundDrawablesWithIntrinsicBounds(android.R.drawable.ic_menu_mylocation, 0, 0, 0);
        locationValue.setCompoundDrawableTintList(ColorStateList.valueOf(color(R.color.accent)));
        locationValue.setCompoundDrawablePadding(dp(10));
        locationValue.setTextColor(color(R.color.ink));
        locationValue.setTextSize(14);
        locationValue.setText(current.location == null || current.location.trim().isEmpty()
                ? "Tất cả địa điểm" : current.location);
        form.addView(locationValue, new LinearLayout.LayoutParams(-1, dp(48)));
        locationValue.setOnClickListener(view -> JobLocationPickerDialog.show(
                context, JobLocationPickerDialog.VIETNAM_PROVINCES, availableLocations,
                locationValue.getText().toString(),
                location -> locationValue.setText(location)));
    }

    /** Tạo nhóm chip chọn một giá trị; tag giữ mã API tách khỏi nhãn tiếng Việt trên giao diện. */
    private ChipGroup addChipGroup(LinearLayout form, String label, String[] labels, String[] values, String selected) {
        TextView title = new TextView(context);
        title.setText(label);
        title.setTextColor(color(R.color.ink));
        title.setTextSize(14);
        title.setTypeface(android.graphics.Typeface.create("sans-serif", android.graphics.Typeface.BOLD));
        LinearLayout.LayoutParams titleParams = new LinearLayout.LayoutParams(-1, -2);
        titleParams.topMargin = dp(10);
        form.addView(title, titleParams);
        ChipGroup group = new ChipGroup(context);
        group.setSingleSelection(true);
        group.setSelectionRequired(true);
        int[][] states = new int[][]{{android.R.attr.state_checked}, {}};
        for (int i = 0; i < labels.length; i++) {
            Chip chip = new Chip(context);
            chip.setId(View.generateViewId());
            chip.setText(labels[i]);
            chip.setCheckable(true);
            chip.setTag(values[i]);
            chip.setChipBackgroundColor(new ColorStateList(states,
                    new int[]{color(R.color.accent_soft), color(R.color.card_background)}));
            chip.setChipStrokeWidth(dp(1));
            chip.setChipStrokeColor(new ColorStateList(states,
                    new int[]{color(R.color.accent), color(R.color.line)}));
            chip.setTextColor(new ColorStateList(states,
                    new int[]{color(R.color.accent), color(R.color.ink)}));
            group.addView(chip);
            if (values[i].equals(selected)) group.check(chip.getId());
        }
        if (group.getCheckedChipId() == View.NO_ID && group.getChildCount() > 0) {
            group.check(group.getChildAt(0).getId());
        }
        form.addView(group, new LinearLayout.LayoutParams(-1, -2));
        return group;
    }

    /** Đọc mã đã chọn từ tag, không gửi nguyên nhãn trình bày lên Mobile API. */
    private String chipValue(ChipGroup group) {
        Chip chip = group.findViewById(group.getCheckedChipId());
        return chip == null || chip.getTag() == null ? "" : chip.getTag().toString();
    }

    /** Tạo Spinner chuẩn Android cho danh mục dài để người dùng chọn đúng giá trị được cung cấp. */
    private Spinner addSpinner(LinearLayout form, String label, String[] choices) {
        TextView title = new TextView(context);
        title.setText(label);
        title.setTextColor(color(R.color.ink));
        title.setTextSize(14);
        title.setTypeface(android.graphics.Typeface.create("sans-serif", android.graphics.Typeface.BOLD));
        LinearLayout.LayoutParams titleParams = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        titleParams.topMargin = dp(8);
        form.addView(title, titleParams);
        FrameLayout field = new FrameLayout(context);
        field.setBackgroundResource(R.drawable.input_background);
        Spinner spinner = new Spinner(context);
        spinner.setPadding(dp(12), 0, dp(42), 0);
        ArrayAdapter<String> adapter = new ArrayAdapter<>(context,
                android.R.layout.simple_spinner_item, choices);
        adapter.setDropDownViewResource(android.R.layout.simple_spinner_dropdown_item);
        spinner.setAdapter(adapter);
        field.addView(spinner, new FrameLayout.LayoutParams(-1, dp(48)));
        TextView arrow = new TextView(context);
        arrow.setText("⌄");
        arrow.setTextSize(20);
        arrow.setTextColor(color(R.color.ink));
        arrow.setGravity(android.view.Gravity.CENTER);
        FrameLayout.LayoutParams arrowParams = new FrameLayout.LayoutParams(dp(48), -1,
                android.view.Gravity.END | android.view.Gravity.CENTER_VERTICAL);
        field.addView(arrow, arrowParams);
        arrow.setOnClickListener(view -> spinner.performClick());
        form.addView(field, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(48)));
        return spinner;
    }

    /** Khôi phục lựa chọn cũ theo nhãn; nếu giá trị không còn trong danh mục thì dùng lựa chọn đầu. */
    private void selectValue(Spinner spinner, String[] options, String value) {
        for (int i = 0; i < options.length; i++) {
            if (options[i].equals(value)) {
                spinner.setSelection(i);
                return;
            }
        }
        spinner.setSelection(0);
    }

    /** Đọc màu theo resource để sheet dùng chung theme với phần còn lại của ứng dụng. */
    private int color(int colorId) {
        return context.getResources().getColor(colorId);
    }

    /** Quy đổi kích thước dp sang pixel theo mật độ thiết bị Android. */
    private int dp(int value) {
        return (int) (value * context.getResources().getDisplayMetrics().density + 0.5f);
    }
}
