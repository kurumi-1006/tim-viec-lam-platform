package com.timkiemvieclam.fragment;

import android.view.View;
import android.view.LayoutInflater;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.CheckBox;
import android.widget.Button;
import android.widget.TextView;
import android.view.Window;

import androidx.appcompat.app.AlertDialog;
import androidx.core.content.ContextCompat;

import com.android.volley.Request;
import com.timkiemvieclam.R;
import com.timkiemvieclam.helper.AppFeedback;
import com.timkiemvieclam.network.ApiClient;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * Xác thực biểu mẫu và gọi API tạo, sửa hoặc xóa đúng mục hồ sơ.
 */
final class ProfileEditorController {
    private final ProfileFragment owner;
    private AlertDialog dialog;
    ProfileEditorController(ProfileFragment owner) { this.owner = owner; }

    void openProfileEditor(String kind) {
        // Mục hồ sơ là dữ liệu gắn với tài khoản; không mở form có thể ghi khi đang ở chế độ khách.
        if (!owner.requireLogin()) return;
        owner.editorKind = kind;
        buildProfileEditor();
    }

    void buildProfileEditor() {
        // Fragment có thể đã rời màn hình trong lúc chuyển trang, vì vậy chỉ tạo dialog khi còn gắn Activity.
        if (!owner.isAdded()) return;
        if (dialog != null) dialog.dismiss();
        View content = LayoutInflater.from(owner.requireContext())
                .inflate(R.layout.profile_editor, null, false);
        owner.profileEditorTitle = content.findViewById(R.id.profile_editor_title);
        owner.profileEditorHint = content.findViewById(R.id.profile_editor_hint);
        owner.profileEditorForm = content.findViewById(R.id.profile_editor_form);
        owner.profileEditorSave = content.findViewById(R.id.profile_editor_save);
        Button cancel = content.findViewById(R.id.profile_editor_cancel);
        dialog = new AlertDialog.Builder(owner.requireContext()).setView(content).create();
        cancel.setOnClickListener(v -> dialog.dismiss());
        owner.profileEditorSave.setOnClickListener(v -> saveProfileEditor());
        dialog.setOnDismissListener(ignored -> {
            // Loại bỏ tham chiếu tới view sau khi đóng dialog để không giữ Activity cũ và tránh dùng nhầm input.
            owner.editorFields.clear();
            owner.editorCurrentJob = null;
            owner.profileEditorForm = null;
            owner.profileEditorTitle = null;
            owner.profileEditorHint = null;
            owner.profileEditorSave = null;
            dialog = null;
        });

        owner.editorFields.clear();
        owner.editorCurrentJob = null;
        owner.profileEditorForm.removeAllViews();
        owner.profileEditorForm.setVisibility(View.VISIBLE);
        owner.profileEditorSave.setVisibility(View.VISIBLE);
        owner.profileEditorSave.setEnabled(true);

        // Dữ liệu hồ sơ hiện tại dùng để điền các mục có thể sửa; các mục tạo mới khởi đầu bằng chuỗi rỗng.
        JSONObject data = owner.currentProfileData == null ? null : owner.currentProfileData.optJSONObject("freelancer");
        // Mỗi loại nội dung có bộ trường và endpoint riêng; nhánh switch giúp form gửi đúng cấu trúc backend.
        switch (owner.editorKind) {
            case "intro":
                setEditorHeading("Giới thiệu bản thân", "Cập nhật phần giới thiệu và định hướng nghề nghiệp.");
                addEditorField("headline", "Chức danh / định hướng", owner.optionalText(data, "headline"), false);
                addEditorField("bio", "Giới thiệu bản thân", owner.optionalText(data, "bio"), true);
                break;
            case "experience":
                setEditorHeading("Kinh nghiệm", "Thêm một kinh nghiệm làm việc vào hồ sơ.");
                addEditorField("title", "Chức danh *", "", false);
                addEditorField("companyName", "Công ty *", "", false);
                addEditorField("startedOn", "Ngày bắt đầu (YYYY-MM-DD) *", "", false);
                addEditorField("endedOn", "Ngày kết thúc (YYYY-MM-DD, nếu có)", "", false);
                addEditorField("description", "Mô tả công việc", "", true);
                owner.editorCurrentJob = new CheckBox(owner.requireContext());
                owner.editorCurrentJob.setText("Đây là công việc hiện tại");
                owner.profileEditorForm.addView(owner.editorCurrentJob);
                break;
            case "education":
                setEditorHeading("Học vấn", "Thêm một mục học vấn riêng vào hồ sơ.");
                addEditorField("institution", "Trường học *", "", false);
                addEditorField("degree", "Bằng cấp", "", false);
                addEditorField("fieldOfStudy", "Chuyên ngành", "", false);
                addEditorField("startedOn", "Ngày bắt đầu (YYYY-MM-DD)", "", false);
                addEditorField("endedOn", "Ngày kết thúc (YYYY-MM-DD)", "", false);
                break;
            case "skills":
                setEditorHeading("Kỹ năng", "Cập nhật kỹ năng riêng biệt với chứng chỉ.");
                addEditorField("skills", "Kỹ năng, phân cách bằng dấu phẩy", owner.skillNamesForEdit(data == null ? null : data.optJSONArray("skills")), true);
                break;
            default:
                break;
        }
        owner.profileEditorSave.setText("Lưu mục này");
        dialog.show();
        Window window = dialog.getWindow();
        if (window != null) {
            int screenWidth = owner.getResources().getDisplayMetrics().widthPixels;
            int screenHeight = owner.getResources().getDisplayMetrics().heightPixels;
            int width = Math.max(owner.dp(280), screenWidth - owner.dp(32));
            // Đo form theo chiều rộng cuối cùng để nội dung ngắn chỉ chiếm đúng chiều cao cần thiết.
            // Nếu form dài hơn vùng hiển thị thì giới hạn chiều cao, còn nội dung bên trong vẫn cuộn được.
            content.measure(
                    View.MeasureSpec.makeMeasureSpec(width, View.MeasureSpec.EXACTLY),
                    View.MeasureSpec.makeMeasureSpec(0, View.MeasureSpec.UNSPECIFIED));
            int height = Math.min(content.getMeasuredHeight(), (int) (screenHeight * 0.86f));
            window.setLayout(width, height);
        }
    }

    /** Đặt tiêu đề và mô tả theo loại mục để một dialog có thể phục vụ nhiều phần hồ sơ. */
    private void setEditorHeading(String title, String hint) {
        owner.profileEditorTitle.setText(title);
        owner.profileEditorHint.setText(hint);
    }

    /** Tạo trường nhập động và lưu theo key để nhánh lưu dựng đúng JSON theo hợp đồng API. */
    private void addEditorField(String key, String label, String value, boolean multiline) {
        // Tạo nhãn và ô nhập dùng chung cho các loại hồ sơ; key là tên trường JSON backend mong đợi.
        if (!label.isEmpty()) {
            TextView fieldLabel = new TextView(owner.requireContext());
            fieldLabel.setText(label);
            fieldLabel.setTextColor(ContextCompat.getColor(owner.requireContext(), R.color.ink));
            fieldLabel.setTextSize(14);
            fieldLabel.setTypeface(android.graphics.Typeface.create("sans-serif", android.graphics.Typeface.BOLD));
            LinearLayout.LayoutParams labelParams = new LinearLayout.LayoutParams(-1, -2);
            labelParams.bottomMargin = owner.dp(5);
            owner.profileEditorForm.addView(fieldLabel, labelParams);
        }
        EditText field = new EditText(owner.requireContext());
        field.setText(value);
        field.setHint(label);
        field.setBackgroundResource(R.drawable.input_background);
        field.setPadding(owner.dp(12), owner.dp(10), owner.dp(12), owner.dp(10));
        field.setMinHeight(owner.dp(multiline ? 104 : 48));
        if (multiline) {
            field.setMinLines(3);
            field.setGravity(android.view.Gravity.TOP | android.view.Gravity.START);
        } else field.setSingleLine(true);
        LinearLayout.LayoutParams fieldParams = new LinearLayout.LayoutParams(-1, -2);
        fieldParams.bottomMargin = owner.dp(14);
        owner.profileEditorForm.addView(field, fieldParams);
        owner.editorFields.put(key, field);
    }

    void saveProfileEditor() {
        // Kiểm tra lại phiên trước khi ghi vì đăng xuất có thể xảy ra khi dialog vẫn còn mở.
        if (!owner.requireLogin()) return;
        Button saveButton = owner.profileEditorSave;
        AlertDialog savingDialog = dialog;
        if (saveButton == null) return;
        JSONObject body = new JSONObject();
        String path = "profiles/freelancer";
        int method = Request.Method.PATCH;
        // Xây dựng payload theo loại mục; các trường ngày tùy chọn chỉ gửi khi có giá trị hợp lệ.
        try {
            switch (owner.editorKind) {
                case "intro":
                    body.put("headline", editorValue("headline"));
                    body.put("bio", editorValue("bio"));
                    break;
                case "experience":
                    // Kinh nghiệm cần chức danh, công ty và ngày bắt đầu; ngày kết thúc để trống nếu đang làm.
                    String start = editorValue("startedOn");
                    String end = editorValue("endedOn");
                    if (editorValue("title").length() < 2 || editorValue("companyName").length() < 2 || !isIsoDate(start)) {
                        owner.toast("Nhập chức danh, công ty và ngày bắt đầu hợp lệ."); return;
                    }
                    boolean currentJob = owner.editorCurrentJob.isChecked();
                    if (!currentJob && !end.isEmpty() && !isIsoDate(end)) {
                        owner.toast("Ngày kết thúc phải là ngày hợp lệ theo định dạng YYYY-MM-DD."); return;
                    }
                    if (!currentJob && !end.isEmpty() && end.compareTo(start) < 0) {
                        owner.toast("Ngày kết thúc không thể trước ngày bắt đầu."); return;
                    }
                    body.put("title", editorValue("title"));
                    body.put("companyName", editorValue("companyName"));
                    body.put("startedOn", start);
                    body.put("isCurrent", owner.editorCurrentJob.isChecked());
                    if (!owner.editorCurrentJob.isChecked() && !end.isEmpty()) body.put("endedOn", end);
                    body.put("description", editorValue("description"));
                    path += "/experience"; method = Request.Method.POST;
                    break;
                case "education":
                    // Học vấn chỉ bắt buộc tên trường; các thông tin còn lại có thể cập nhật sau.
                    if (editorValue("institution").length() < 2) { owner.toast("Nhập tên trường hợp lệ."); return; }
                    String from = editorValue("startedOn"), to = editorValue("endedOn");
                    if ((!from.isEmpty() && !isIsoDate(from)) || (!to.isEmpty() && !isIsoDate(to))) { owner.toast("Ngày phải là ngày hợp lệ theo định dạng YYYY-MM-DD."); return; }
                    if (!from.isEmpty() && !to.isEmpty() && to.compareTo(from) < 0) { owner.toast("Ngày kết thúc không thể trước ngày bắt đầu."); return; }
                    body.put("institution", editorValue("institution"));
                    body.put("degree", editorValue("degree"));
                    body.put("fieldOfStudy", editorValue("fieldOfStudy"));
                    if (!from.isEmpty()) body.put("startedOn", from);
                    if (!to.isEmpty()) body.put("endedOn", to);
                    path += "/education"; method = Request.Method.POST;
                    break;
                case "skills":
                    // Chuẩn hóa chuỗi phân cách dấu phẩy thành JSON array và bỏ các mục rỗng.
                    body.put("skills", csvArray(editorValue("skills")));
                    break;
                default: return;
            }
        } catch (JSONException error) {
            // Giữ nguyên biểu mẫu đang mở để không làm mất nội dung đã nhập khi không tạo được payload.
            owner.toast("Không thể chuẩn bị dữ liệu hồ sơ. Vui lòng thử lại.");
            return;
        }
        // Khóa nút trong lúc ghi để tránh tạo trùng mục do nhấn nhanh nhiều lần.
        saveButton.setEnabled(false);
        saveButton.setText("Đang lưu…");
        ApiClient.request(owner.requireContext(), method, path, body, true, response -> {
            if (!owner.isAdded()) return;
            // Chỉ đóng dialog sau khi server xác nhận; sau đó tải lại hồ sơ để UI phản ánh dữ liệu chuẩn.
            saveButton.setEnabled(true);
            saveButton.setText("Lưu mục này");
            owner.toast("Đã lưu mục hồ sơ.");
            owner.loadProfile();
            if (savingDialog != null && savingDialog.isShowing()) savingDialog.dismiss();
        }, error -> {
            if (!owner.isAdded()) return;
            // Khi thất bại giữ nguyên dialog và dữ liệu người dùng nhập để có thể sửa hoặc thử lại.
            saveButton.setEnabled(true);
            saveButton.setText("Lưu mục này");
            if (owner.getView() != null) {
                AppFeedback.show(owner.getView(), "Không lưu được: " + ApiClient.errorMessage(error), AppFeedback.Kind.ERROR);
            }
        });
    }

    /** Lấy nội dung đã trim; mọi nhánh lưu dùng cùng cách chuẩn hóa khoảng trắng đầu/cuối. */
    private String editorValue(String key) {
        EditText field = owner.editorFields.get(key);
        return field == null ? "" : field.getText().toString().trim();
    }

    /** Chuyển kỹ năng ngăn bằng dấu phẩy thành mảng JSON và loại bỏ phần tử trống. */
    private JSONArray csvArray(String raw) {
        JSONArray values = new JSONArray();
        for (String token : raw.split(",")) {
            String value = token.trim();
            if (!value.isEmpty()) values.put(value);
        }
        return values;
    }

    /** Xác nhận ngày theo dạng ISO và ngày lịch có thật; regex đơn thuần vẫn nhận ngày như 2025-99-99. */
    private boolean isIsoDate(String value) {
        if (value == null || !value.matches("\\d{4}-\\d{2}-\\d{2}")) return false;
        java.text.SimpleDateFormat format = new java.text.SimpleDateFormat("yyyy-MM-dd", java.util.Locale.US);
        format.setLenient(false);
        try {
            java.util.Date parsed = format.parse(value);
            return parsed != null && format.format(parsed).equals(value);
        } catch (java.text.ParseException error) {
            return false;
        }
    }
}
