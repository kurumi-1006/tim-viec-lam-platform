package com.timkiemvieclam.activity;

import com.timkiemvieclam.R;

import android.net.Uri;
import android.os.Bundle;
import android.text.TextUtils;
import android.view.View;
import android.widget.ArrayAdapter;
import android.widget.Button;
import android.widget.CheckBox;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.RadioGroup;
import android.widget.Spinner;
import android.widget.TextView;
import android.widget.Toast;

import androidx.annotation.Nullable;
import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.contract.ActivityResultContracts;
import androidx.appcompat.app.AppCompatActivity;
import androidx.core.content.ContextCompat;

import com.android.volley.Request;
import com.timkiemvieclam.helper.SystemBarInsets;
import com.timkiemvieclam.helper.SkeletonLoadingView;
import com.timkiemvieclam.helper.AppFeedback;
import com.timkiemvieclam.helper.MultipartUpload;
import com.timkiemvieclam.network.ApiClient;
import com.timkiemvieclam.network.SessionStore;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.List;

/**
 * Màn hình gửi hồ sơ ứng tuyển cho một công việc.
 * Được mở từ JobDetailsActivity và nhận job ID/title qua Intent extras.
 * Màn hình tải các CV của ứng viên qua ApiClient, cho phép chọn CV đã có hoặc tải tệp mới,
 * kiểm tra địa điểm/thư giới thiệu/điều khoản rồi gửi đơn lên mobile API.
 * Tách riêng Activity vì đây là một luồng có trạng thái nhập liệu, picker và kết quả API riêng.
 *
 * Cấu trúc form tương ứng với activity_job_application.xml:
 * [Vị trí ứng tuyển] → [Chọn/tải CV] → [Địa điểm mong muốn] → [Thư giới thiệu]
 * → [Đồng ý điều khoản] → [Nút Ứng tuyển].
 */
public class JobApplicationActivity extends AppCompatActivity {
    // Tên các Intent extra mà màn hình chi tiết dùng để truyền công việc cần ứng tuyển.
    public static final String EXTRA_JOB_ID = "com.timkiemvieclam.extra.APPLICATION_JOB_ID";
    public static final String EXTRA_JOB_TITLE = "com.timkiemvieclam.extra.APPLICATION_JOB_TITLE";
    public static final String EXTRA_JOB_JSON = "com.timkiemvieclam.extra.APPLICATION_JOB_JSON";
    // Bundle keys giữ lại input quan trọng nếu Android hủy rồi tạo lại Activity.
    private static final String STATE_DESIRED_LOCATION = "application_desired_location";
    private static final String STATE_UPLOADED_RESUME_ID = "application_uploaded_resume_id";
    // Giới hạn file CV trong form ứng tuyển: 5 MiB (5 * 1024 * 1024 byte).
    private static final int MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
    // Danh sách tỉnh/thành được dialog địa điểm dùng để gán địa điểm mong muốn.
    private static final String[] VIETNAM_PROVINCES = {
            "Hà Nội", "Hải Phòng", "Huế", "Đà Nẵng", "Cần Thơ", "Thành phố Hồ Chí Minh",
            "An Giang", "Bắc Ninh", "Cà Mau", "Cao Bằng", "Đắk Lắk", "Điện Biên",
            "Đồng Nai", "Đồng Tháp", "Gia Lai", "Hà Tĩnh", "Hưng Yên", "Khánh Hòa",
            "Lai Châu", "Lâm Đồng", "Lạng Sơn", "Lào Cai", "Nghệ An", "Ninh Bình",
            "Phú Thọ", "Quảng Ngãi", "Quảng Ninh", "Quảng Trị", "Sơn La", "Tây Ninh",
            "Thái Nguyên", "Thanh Hóa", "Tuyên Quang", "Vĩnh Long"
    };

    private static final class ResumeOption {
        // ID gửi lên backend; không gửi tên file thay cho định danh CV.
        final String id, name;
        /** Tạo một lựa chọn CV từ ID và tên file backend trả về. */
        ResumeOption(String id, String name) { this.id = id; this.name = name; }
        /** Spinner gọi toString() để hiện tên dễ đọc nhưng vẫn giữ ID trong object. */
        @Override public String toString() { return name; }
    }

    // CV trả về từ hồ sơ; cùng index với các mục hiển thị trong Spinner.
    private final List<ResumeOption> resumes = new ArrayList<>();
    // Nhóm chọn giữa upload file và CV đã lưu.
    private RadioGroup cvChoice;
    // Vùng bấm mở document picker và nhãn tên/trạng thái upload.
    private View uploadZone;
    private TextView uploadLabel, locationField;
    // Trạng thái tải CV và khung skeleton trong lúc GET profiles/me.
    private TextView resumeLoadStatus;
    private LinearLayout resumeSkeleton;
    // Spinner chỉ hiện khi user chọn dùng CV đã lưu.
    private Spinner resumeSpinner;
    // Nội dung thư giới thiệu; được trim và kiểm tra độ dài trước khi gửi.
    private EditText coverLetter;
    // Checkbox phải được chọn trước khi bật request gửi hồ sơ.
    private CheckBox terms;
    // Khóa nút khi request đang chạy để tránh gửi lặp do nhấn liên tiếp.
    private Button submitButton;
    // Job đang được ứng tuyển, địa điểm đã chọn và ID CV vừa upload.
    private String jobId, desiredLocation = "", uploadedResumeId = "";
    // Adapter nối danh sách ResumeOption với Spinner.
    private ArrayAdapter<ResumeOption> resumeAdapter;
    // Hệ thống Android mở document picker; callback nhận Uri của file được chọn.
    private ActivityResultLauncher<String[]> resumePicker;

    @Override protected void onCreate(@Nullable Bundle state) {
        super.onCreate(state);
        resumePicker = registerForActivityResult(new ActivityResultContracts.OpenDocument(), uri -> {
            if (uri != null && !isFinishing() && !isDestroyed()) uploadResume(uri);
        });
        setContentView(R.layout.activity_job_application);
        SystemBarInsets.apply(findViewById(R.id.job_application_root));
        jobId = getIntent().getStringExtra(EXTRA_JOB_ID);
        if (jobId == null || jobId.trim().isEmpty()) {
            finish();
            return;
        }
        if (state != null) {
            desiredLocation = state.getString(STATE_DESIRED_LOCATION, "");
            uploadedResumeId = state.getString(STATE_UPLOADED_RESUME_ID, "");
        }
        String title = getIntent().getStringExtra(EXTRA_JOB_TITLE);
        ((TextView) findViewById(R.id.application_job_title)).setText(title == null ? "Ứng tuyển" : title);
        cvChoice = findViewById(R.id.application_cv_choice);
        uploadZone = findViewById(R.id.application_upload_zone);
        uploadLabel = findViewById(R.id.application_upload_label);
        locationField = findViewById(R.id.application_location);
        resumeSpinner = findViewById(R.id.application_resume_spinner);
        resumeLoadStatus = findViewById(R.id.application_resume_load_status);
        resumeSkeleton = findViewById(R.id.application_resume_skeleton);
        coverLetter = findViewById(R.id.application_cover_letter);
        terms = findViewById(R.id.application_terms);
        submitButton = findViewById(R.id.application_submit);
        findViewById(R.id.application_back).setOnClickListener(v -> finish());
        uploadZone.setOnClickListener(v -> selectResumeFile());
        locationField.setOnClickListener(v -> showLocationPicker());
        cvChoice.setOnCheckedChangeListener((group, checkedId) -> updateResumeChoice());
        resumeAdapter = new ArrayAdapter<>(this, android.R.layout.simple_spinner_item, resumes);
        resumeAdapter.setDropDownViewResource(android.R.layout.simple_spinner_dropdown_item);
        resumeSpinner.setAdapter(resumeAdapter);
        if (!desiredLocation.isEmpty()) setLocation(desiredLocation);
        submitButton.setOnClickListener(v -> submitApplication());
        loadExistingResumes();
    }

    /** Lưu các giá trị cần thiết để giữ lựa chọn khi xoay màn hình/tái tạo Activity. */
    @Override protected void onSaveInstanceState(Bundle outState) {
        outState.putString(STATE_DESIRED_LOCATION, desiredLocation);
        outState.putString(STATE_UPLOADED_RESUME_ID, uploadedResumeId);
        super.onSaveInstanceState(outState);
    }

    /** Tải hồ sơ hiện tại để lấy CV đã lưu và dựng lựa chọn Spinner. */
    private void loadExistingResumes() {
        if (SessionStore.accessToken(this).isEmpty()) return;
        resumeSkeleton.setVisibility(View.VISIBLE);
        SkeletonLoadingView.show(resumeSkeleton, 2, false);
        findViewById(R.id.application_saved_choice).setVisibility(View.GONE);
        ApiClient.request(this, Request.Method.GET, "profiles/me", null, true, response -> {
            if (isFinishing() || isDestroyed()) return;
            resumeSkeleton.setVisibility(View.GONE);
            resumeLoadStatus.setVisibility(View.GONE);
            JSONObject profile = ApiClient.data(response);
            JSONObject freelancer = profile == null ? null : profile.optJSONObject("freelancer");
            JSONArray rows = freelancer == null ? null : freelancer.optJSONArray("resumes");
            if (rows != null) {
                resumes.clear();
                // Chuyển từng CV JSON thành cặp ID/tên; bỏ phần tử thiếu ID vì không thể gửi lên API.
                for (int i = 0; i < rows.length(); i++) {
                    JSONObject row = rows.optJSONObject(i);
                    if (row == null || row.optString("id").isEmpty()) continue;
                    resumes.add(new ResumeOption(row.optString("id"), row.optString("fileName", "CV ứng tuyển")));
                }
                // Nếu Activity được tái tạo, tìm lại vị trí theo resumeId chứ không tin index cũ.
                int restoredResumePosition = -1;
                if (!uploadedResumeId.isEmpty()) {
                    // So sánh ID đã lưu trong Bundle với danh sách mới, vì thứ tự CV có thể đã đổi.
                    for (int i = 0; i < resumes.size(); i++) {
                        if (uploadedResumeId.equals(resumes.get(i).id)) {
                            restoredResumePosition = i;
                            break;
                        }
                    }
                }
                resumeAdapter.notifyDataSetChanged();
                if (!uploadedResumeId.isEmpty() && restoredResumePosition >= 0) {
                    cvChoice.check(R.id.application_saved_choice);
                    resumeSpinner.setSelection(restoredResumePosition);
                } else if (!uploadedResumeId.isEmpty()) {
                    // CV đã chọn không còn trong dữ liệu server; bỏ ID cũ để tránh gửi đơn với tham chiếu lỗi.
                    uploadedResumeId = "";
                    cvChoice.check(R.id.application_upload_choice);
                    uploadLabel.setText("Nhấn để tải lên");
                }
                findViewById(R.id.application_saved_choice).setVisibility(resumes.isEmpty() ? View.GONE : View.VISIBLE);
                updateResumeChoice();
            }
        }, error -> {
            if (isFinishing() || isDestroyed()) return;
            resumeSkeleton.setVisibility(View.GONE);
            resumeLoadStatus.setText("Không tải được CV đã lưu. Bạn vẫn có thể tải CV mới lên.");
            resumeLoadStatus.setVisibility(View.VISIBLE);
            resumeLoadStatus.setOnClickListener(v -> loadExistingResumes());
            AppFeedback.retry(findViewById(android.R.id.content),
                    "Không tải được CV đã lưu: " + ApiClient.errorMessage(error),
                    "Thử lại", v -> loadExistingResumes());
        });
    }

    /** Đồng bộ hai cách chọn CV với vùng upload và Spinner tương ứng trên form. */
    private void updateResumeChoice() {
        // Chỉ coi lựa chọn "CV đã tải lên" hợp lệ khi danh sách CV thực sự có phần tử.
        boolean useSaved = cvChoice.getCheckedRadioButtonId() == R.id.application_saved_choice
                && !resumes.isEmpty();
        uploadZone.setVisibility(useSaved ? View.GONE : View.VISIBLE);
        resumeSpinner.setVisibility(useSaved ? View.VISIBLE : View.GONE);
    }

    /** Mở document picker chỉ cho phép chọn PDF hoặc DOCX. */
    private void selectResumeFile() {
        resumePicker.launch(new String[]{
                "application/pdf",
                "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
        });
    }

    /** Đọc, kiểm tra và tải CV; khi thành công lưu ID để request ứng tuyển tham chiếu tới file đó. */
    private void uploadResume(Uri uri) {
        uploadLabel.setText("Đang đọc CV…"); uploadZone.setEnabled(false);
        MultipartUpload.prepare(this, uri, "file", null, false,
                "Chọn CV định dạng PDF hoặc DOCX.", MAX_UPLOAD_BYTES,
                "CV phải nhỏ hơn hoặc bằng 5 MB.", new MultipartUpload.Callback() {
            @Override public void onReady(byte[] body, String boundary) {
                if (isFinishing() || isDestroyed()) return;
                uploadLabel.setText("Đang tải CV lên…");
                ApiClient.requestMultipart(JobApplicationActivity.this, Request.Method.POST,
                        "ai/resumes", body, boundary, true, response -> {
                JSONObject resume = ApiClient.data(response);
                if (resume == null) resume = response;
                String id = resume.optString("id", "");
                String fileName = resume.optString("fileName", "CV ứng tuyển");
                if (id.isEmpty()) { uploadLabel.setText("Không đọc được thông tin CV vừa tải."); uploadZone.setEnabled(true); return; }
                uploadedResumeId = id;
                resumes.add(new ResumeOption(id, fileName));
                resumeAdapter.notifyDataSetChanged();
                uploadLabel.setText(fileName);
                uploadZone.setEnabled(true);
                findViewById(R.id.application_saved_choice).setVisibility(View.VISIBLE);
            }, error -> {
                if (isFinishing() || isDestroyed()) return;
                uploadLabel.setText("Nhấn để tải lên"); uploadZone.setEnabled(true);
                showMessage("Tải CV thất bại: " + ApiClient.errorMessage(error));
            });
            }
            @Override public void onError(String message) {
                if (isFinishing() || isDestroyed()) return;
                uploadLabel.setText("Nhấn để tải lên"); uploadZone.setEnabled(true);
                showMessage(message);
            }
        });
    }

    /** Hiện danh sách tỉnh/thành; chọn một mục sẽ cập nhật trường địa điểm trong form. */
    private void showLocationPicker() {
        // Đánh dấu sẵn lựa chọn hiện tại để người dùng biết giá trị đang áp dụng khi mở danh sách.
        int current = -1;
        for (int i = 0; i < VIETNAM_PROVINCES.length; i++) if (VIETNAM_PROVINCES[i].equals(desiredLocation)) current = i;
        new com.timkiemvieclam.helper.LocalizedAlertDialogBuilder(this).setTitle("Chọn địa điểm làm việc")
                .setSingleChoiceItems(VIETNAM_PROVINCES, current, (dialog, which) -> {
                    setLocation(VIETNAM_PROVINCES[which]); dialog.dismiss();
                }).setNegativeButton("Đóng", null).show();
    }

    /** Cập nhật lựa chọn địa điểm vào state Activity và chữ đang hiển thị trên form. */
    private void setLocation(String value) {
        // Giữ lựa chọn trong state của Activity đồng thời cập nhật nhãn hiển thị cho form.
        desiredLocation = value.trim();
        locationField.setText(desiredLocation);
        locationField.setTextColor(ContextCompat.getColor(this, R.color.ink));
    }

    /** Kiểm tra form rồi gửi POST application; API response quyết định thành công hay lỗi. */
    private void submitApplication() {
        // Kiểm tra ở form giúp phản hồi nhanh; máy chủ vẫn phải kiểm tra trạng thái và quyền sở hữu.
        // Dừng ở lỗi đầu tiên và đưa focus về đúng trường để user sửa ngay trên form.
        // Kiểm tra theo thứ tự trường nhập để dừng ngay tại lỗi đầu tiên và hướng focus về vị trí cần sửa.
        if (TextUtils.isEmpty(jobId)) { showMessage("Không xác định được tin tuyển dụng."); return; }
        if (desiredLocation.trim().length() < 2) { locationField.setError("Chọn địa điểm làm việc mong muốn."); locationField.requestFocus(); return; }
        String letter = coverLetter.getText().toString().trim();
        if (letter.length() < 10) { coverLetter.setError("Thư giới thiệu cần ít nhất 10 ký tự sau khi bỏ khoảng trắng đầu/cuối."); coverLetter.requestFocus(); return; }
        if (!terms.isChecked()) { terms.setError("Vui lòng xác nhận thỏa thuận trước khi ứng tuyển."); return; }
        // Spinner hiển thị tên file, nhưng body API cần ID của CV đã lưu.
        String resumeId = "";
        if (cvChoice.getCheckedRadioButtonId() == R.id.application_saved_choice && !resumes.isEmpty()) {
            int position = resumeSpinner.getSelectedItemPosition();
            if (position >= 0 && position < resumes.size()) resumeId = resumes.get(position).id;
        } else if (!uploadedResumeId.isEmpty()) resumeId = uploadedResumeId;
        // Payload chứa định danh CV, địa điểm và thư ứng tuyển; không gửi tên file thay cho resumeId.
        JSONObject body = new JSONObject();
        try {
            body.put("desiredLocation", desiredLocation.trim());
            body.put("coverLetter", letter);
            if (!resumeId.isEmpty()) body.put("resumeId", resumeId);
        } catch (JSONException error) {
            // Không gửi payload thiếu trường nếu không thể tạo JSON; cho phép người dùng thử lại.
            showMessage("Không thể chuẩn bị thông tin ứng tuyển. Vui lòng thử lại.");
            return;
        }
        submitButton.setEnabled(false); submitButton.setText("Đang gửi hồ sơ…");
        ApiClient.request(this, Request.Method.POST, "jobs/" + jobId + "/applications", body, true,
                response -> {
                    // Chỉ trả RESULT_OK và đóng form sau khi backend tạo đơn thành công.
                    setResult(RESULT_OK);
                    com.timkiemvieclam.helper.AppFeedback.makeToast(this, "Đã gửi hồ sơ ứng tuyển.", Toast.LENGTH_LONG).show();
                    finish();
                }, error -> {
                    // Giữ người dùng ở lại form để có thể sửa hoặc gửi lại sau lỗi mạng/nghiệp vụ.
                    submitButton.setEnabled(true); submitButton.setText("Ứng tuyển");
                    showMessage("Ứng tuyển thất bại: " + ApiClient.errorMessage(error));
                });
    }

    private void showMessage(String value) {
        new com.timkiemvieclam.helper.LocalizedAlertDialogBuilder(this).setMessage(value).setPositiveButton("Đóng", null).show();
    }
}
