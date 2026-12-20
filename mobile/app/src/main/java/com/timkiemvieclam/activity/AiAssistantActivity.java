package com.timkiemvieclam.activity;

import com.timkiemvieclam.R;

import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.os.Bundle;
import android.text.InputFilter;
import android.view.Gravity;
import android.view.View;
import android.view.inputmethod.EditorInfo;
import android.widget.EditText;
import android.widget.ImageButton;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.ScrollView;
import android.widget.TextView;

import androidx.annotation.Nullable;
import androidx.appcompat.app.AppCompatActivity;

import com.google.android.material.bottomsheet.BottomSheetDialog;
import com.google.android.material.bottomsheet.BottomSheetBehavior;
import com.google.android.material.snackbar.Snackbar;

import com.android.volley.Request;
import com.timkiemvieclam.helper.SystemBarInsets;
import com.timkiemvieclam.helper.SkeletonLoadingView;
import com.timkiemvieclam.helper.AppFeedback;
import com.timkiemvieclam.network.ApiClient;
import com.timkiemvieclam.network.SessionStore;

import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Màn hình trợ lý nghề nghiệp dùng API hội thoại gắn với tài khoản ứng viên.
 * Trước khi đọc hoặc gửi nội dung, màn hình xác nhận quyền riêng tư trên backend;
 * thao tác lịch sử được ủy quyền cho AiAssistantHistoryController.
 */
public class AiAssistantActivity extends AppCompatActivity {
    /** Chế độ hội thoại mà backend mobile dùng để phân loại phiên tư vấn nghề nghiệp của ứng viên. */
    static final String MOBILE_CHAT_MODE = "FREELANCER";
    // Khung chứa từng bong bóng tin nhắn; Activity thêm lại nội dung sau mỗi lần tải từ backend.
    LinearLayout messages;
    // Root dùng cho snackbar/insets và bảng trạng thái dùng cho tiến trình tải/gửi.
    private LinearLayout screenRoot, statusPanel;
    // Vùng cuộn hội thoại và ô nhập câu hỏi của người dùng.
    ScrollView messageScroll;
    EditText composer;
    // Nút gửi bị khóa khi request đang chạy để hạn chế gửi trùng do chạm liên tục.
    private ImageButton sendButton;
    // Trạng thái tải hiện tại và bộ điều khiển tiến trình nhỏ trên màn hình.
    private TextView status;
    private ProgressBar statusProgress;
    // Sheet tải lịch sử cần được tham chiếu để đóng khi request xong hoặc Activity bị hủy.
    BottomSheetDialog historyLoadingSheet;
    // ID hội thoại phía server; mọi thao tác tin nhắn đều phải gắn vào ID này.
    String conversationId;
    // Cờ khóa các thao tác gửi/tạo mới trong khi đang có request bất đồng bộ.
    boolean busy;
    // Chỉ cho phép chat sau khi backend xác nhận consent còn hiệu lực.
    private boolean consentGranted;
    // Màu giao diện được đọc một lần khi tạo màn hình để dùng nhất quán cho các view dựng động.
    int ink, muted, line, card, surface, accent, white;

    /** Tạo màn chat, buộc đăng nhập và xác nhận consent trước khi tải hội thoại. */
    @Override protected void onCreate(@Nullable Bundle state) {
        super.onCreate(state);
        // Lịch sử chat gắn với tài khoản; chuyển khách sang đăng nhập trước khi dựng giao diện hội thoại.
        if (SessionStore.accessToken(this).isEmpty()) {
            startActivity(new android.content.Intent(this, AuthActivity.class));
            finish();
            return;
        }
        ink = getColor(R.color.ink);
        muted = getColor(R.color.gray);
        line = getColor(R.color.line);
        card = getColor(R.color.card_background);
        surface = getColor(R.color.page_background);
        accent = getColor(R.color.accent);
        white = getColor(R.color.white);
        setContentView(R.layout.activity_ai_assistant);
        screenRoot = findViewById(R.id.ai_assistant_root);
        SystemBarInsets.apply(screenRoot);
        messageScroll = findViewById(R.id.ai_message_scroll);
        messages = findViewById(R.id.ai_messages);
        statusPanel = findViewById(R.id.ai_status_panel);
        statusProgress = findViewById(R.id.ai_status_progress);
        status = findViewById(R.id.ai_status_text);
        composer = findViewById(R.id.ai_composer);
        sendButton = findViewById(R.id.ai_send);
        composer.setFilters(new InputFilter[]{new InputFilter.LengthFilter(2000)});
        composer.setImeOptions(EditorInfo.IME_ACTION_SEND | EditorInfo.IME_FLAG_NO_EXTRACT_UI);
        findViewById(R.id.ai_back).setOnClickListener(v -> finish());
        findViewById(R.id.ai_history).setOnClickListener(v -> showConversationHistory());
        findViewById(R.id.ai_new_conversation).setOnClickListener(v -> createConversation());
        findViewById(R.id.ai_privacy).setOnClickListener(v -> showPrivacyOptions());
        sendButton.setOnClickListener(v -> sendMessage());
        composer.setOnEditorActionListener((view, action, event) -> {
            if (action == EditorInfo.IME_ACTION_SEND) { sendMessage(); return true; }
            return false;
        });
        checkConsent();
    }

    /** Kiểm tra consent ở backend mỗi lần mở màn để tôn trọng việc người dùng rút quyền ở nơi khác. */
    private void checkConsent() {
        // Đọc quyền đồng ý trực tiếp từ backend mỗi lần mở màn hình; trạng thái cũ trên máy không đủ để cho phép xử lý AI.
        setBusy(true, "Đang kiểm tra quyền sử dụng AI…");
        ApiClient.request(this, Request.Method.GET, "ai/consent", null, true, response -> {
            if (isFinishing()) return;
            setBusy(false, "");
            JSONObject consent = ApiClient.data(response);
            boolean valid = consent != null && consent.optBoolean("consented", false);
            consentGranted = valid;
            if (valid) loadConversation(); else showConsentPrompt();
        }, error -> fail("Không thể kiểm tra cài đặt quyền riêng tư: " + ApiClient.errorMessage(error)));
    }

    /** Yêu cầu người dùng đồng ý rõ ràng trước khi đọc hoặc gửi nội dung cho AI. */
    private void showConsentPrompt() {
        new com.timkiemvieclam.helper.LocalizedAlertDialogBuilder(this)
                .setTitle("Cho phép Navi hỗ trợ bạn?")
                .setMessage("Câu hỏi và hội thoại được lưu trong tài khoản. Trợ lý có thể sử dụng thông tin hồ sơ liên quan để trả lời. Vui lòng đồng ý để tiếp tục.")
                .setNegativeButton("Để sau", (dialog, which) -> finish())
                .setPositiveButton("Đồng ý và tiếp tục", (dialog, which) -> grantConsent())
                .setOnCancelListener(dialog -> finish())
                .show();
    }

    /** Ghi consent lên máy chủ trước khi cho phép tải lịch sử hoặc bắt đầu chat. */
    private void grantConsent() {
        // Lưu sự đồng ý ở máy chủ trước, rồi mới tải hoặc tạo hội thoại để bảo đảm đúng thứ tự quyền riêng tư.
        JSONObject body = new JSONObject();
        try {
            body.put("consent", true);
        } catch (org.json.JSONException error) {
            fail("Không thể chuẩn bị lựa chọn quyền riêng tư. Vui lòng thử lại.");
            return;
        }
        setBusy(true, "Đang lưu lựa chọn…");
        ApiClient.request(this, Request.Method.POST, "ai/consent", body, true, response -> {
            setBusy(false, "");
            consentGranted = true;
            loadConversation();
        }, error -> fail("Không lưu được lựa chọn: " + ApiClient.errorMessage(error)));
    }

    /** Mở bảng thông tin quyền riêng tư và các thao tác quản lý lịch sử/consent. */
    private void showPrivacyOptions() {
        // Cho phép người dùng xem trạng thái quyền, mở lịch sử hoặc rút quyền ngay trong ngữ cảnh trợ lý.
        if (busy) return;
        BottomSheetDialog dialog = new BottomSheetDialog(this);
        LinearLayout sheet = sheetRoot();
        addSheetHeading(sheet, "Quyền riêng tư", "Bạn kiểm soát việc lưu và sử dụng dữ liệu hội thoại.");

        LinearLayout consentCard = new LinearLayout(this);
        consentCard.setGravity(Gravity.CENTER_VERTICAL);
        consentCard.setPadding(dp(14), dp(13), dp(14), dp(13));
        consentCard.setBackground(background(getColor(R.color.accent_soft), getColor(R.color.accent_soft), 4));
        TextView lock = label("✓", 18, accent, true);
        lock.setGravity(Gravity.CENTER);
        consentCard.addView(lock, new LinearLayout.LayoutParams(dp(32), dp(32)));
        LinearLayout consentCopy = new LinearLayout(this);
        consentCopy.setOrientation(LinearLayout.VERTICAL);
        LinearLayout.LayoutParams copyParams = new LinearLayout.LayoutParams(0, -2, 1);
        copyParams.setMarginStart(dp(11));
        consentCard.addView(consentCopy, copyParams);
        consentCopy.addView(label("Quyền sử dụng Navi", 14, ink, true));
        consentCopy.addView(label(consentGranted ? "Đang bật · Có thể rút lại bất cứ lúc nào" : "Chưa bật", 12, muted, false));
        sheet.addView(consentCard, wrap(-1, -2));

        TextView explanation = label("Tin nhắn và lịch sử được lưu trong tài khoản của bạn. Dịch vụ AI có thể sử dụng thông tin hồ sơ liên quan để trả lời. Tránh gửi thông tin nhạy cảm không cần thiết.", 14, ink, false);
        explanation.setLineSpacing(dp(3), 1f);
        explanation.setPadding(dp(2), dp(16), dp(2), dp(16));
        sheet.addView(explanation, wrap(-1, -2));

        TextView history = sheetAction("Xem lịch sử hội thoại", card, ink, line, false);
        history.setOnClickListener(v -> { dialog.dismiss(); showConversationHistory(); });
        LinearLayout.LayoutParams historyParams = new LinearLayout.LayoutParams(-1, dp(50));
        historyParams.bottomMargin = dp(10);
        sheet.addView(history, historyParams);

        TextView revoke = sheetAction("Ngừng sử dụng và xóa hội thoại", card, getColor(R.color.danger), getColor(R.color.danger), false);
        revoke.setOnClickListener(v -> { dialog.dismiss(); confirmRevokeConsent(); });
        sheet.addView(revoke, new LinearLayout.LayoutParams(-1, dp(50)));
        TextView note = label("Thao tác rút quyền sẽ xóa các hội thoại AI đã lưu.", 12, muted, false);
        note.setGravity(Gravity.CENTER);
        note.setPadding(0, dp(10), 0, dp(2));
        sheet.addView(note, wrap(-1, -2));

        dialog.setContentView(sheet);
        expandSheet(dialog);
        dialog.show();
    }

    private void confirmRevokeConsent() {
        new com.timkiemvieclam.helper.LocalizedAlertDialogBuilder(this)
                .setTitle("Rút quyền sử dụng AI?")
                .setMessage("Trợ lý sẽ ngừng xử lý yêu cầu của bạn. Các hội thoại AI đã lưu trong tài khoản cũng sẽ bị xóa. Bạn có thể đồng ý lại để sử dụng sau.")
                .setNegativeButton("Giữ quyền truy cập", null)
                .setPositiveButton("Rút quyền và xóa", (dialog, which) -> revokeConsent())
                .show();
    }

    private void revokeConsent() {
        // Yêu cầu backend thu hồi quyền và xóa dữ liệu hội thoại; giao diện không tự xóa cục bộ trước phản hồi.
        JSONObject body = new JSONObject();
        try {
            body.put("consent", false);
        } catch (org.json.JSONException error) {
            fail("Không thể chuẩn bị yêu cầu cập nhật quyền riêng tư.");
            return;
        }
        setBusy(true, "Đang cập nhật quyền riêng tư…");
        ApiClient.request(this, Request.Method.POST, "ai/consent", body, true,
                response -> {
                    consentGranted = false;
                    new com.timkiemvieclam.helper.LocalizedAlertDialogBuilder(this)
                            .setTitle("Đã cập nhật quyền riêng tư")
                            .setMessage("Quyền AI đã được rút lại và các hội thoại đã lưu được xóa khỏi tài khoản.")
                            .setPositiveButton("Xong", (dialog, which) -> finish())
                            .setOnCancelListener(dialog -> finish())
                            .show();
                }, error -> fail("Không cập nhật được quyền riêng tư: " + ApiClient.errorMessage(error)));
    }

    /** Tái sử dụng cuộc trò chuyện gần nhất; tạo mới chỉ khi chưa có hội thoại hợp lệ. */
    private void loadConversation() {
        // Tái sử dụng hội thoại gần nhất của tài khoản; chỉ tạo hội thoại mới khi danh sách chưa có mã hợp lệ.
        setBusy(true, "Đang tải hội thoại…");
        ApiClient.request(this, Request.Method.GET, "ai/chat/conversations?mode=" + MOBILE_CHAT_MODE,
                null, true, response -> {
                    JSONArray rows = ApiClient.items(response);
                    JSONObject first = rows.length() == 0 ? null : rows.optJSONObject(0);
                    String id = first == null ? "" : first.optString("id", "");
                    setBusy(false, "");
                    if (id.isEmpty()) createConversation(); else {
                        conversationId = id;
                        loadMessages();
                    }
                }, error -> failWithRetry("Không tải được hội thoại: " + ApiClient.errorMessage(error), this::loadConversation));
    }

    private AiAssistantHistoryController historyController;
    // Khởi tạo controller khi cần để Activity không tạo thêm lớp phụ nếu người dùng không mở lịch sử.
    /** Tạo bộ điều khiển lịch sử dùng lại; khởi tạo lười để không dựng giao diện sheet khi chưa cần. */
    private AiAssistantHistoryController history() { if (historyController == null) historyController = new AiAssistantHistoryController(this); return historyController; }
    /** Chuyển yêu cầu hiển thị hội thoại cũ cho controller chuyên trách phần lịch sử. */
    private void showConversationHistory() { history().showConversationHistory(); }

    void createConversation() {
        // Không cho tạo nhiều hội thoại đồng thời khi một request khác đang chạy.
        if (busy) return;
        JSONObject body = new JSONObject();
        try {
            body.put("mode", MOBILE_CHAT_MODE);
            body.put("locale", "vi");
        } catch (org.json.JSONException error) {
            fail("Không thể chuẩn bị hội thoại mới. Vui lòng thử lại.");
            return;
        }
        setBusy(true, "Đang tạo hội thoại…");
        ApiClient.request(this, Request.Method.POST, "ai/chat/conversations", body, true,
                response -> {
                    JSONObject conversation = ApiClient.data(response);
                    conversationId = conversation == null ? "" : conversation.optString("id", "");
                    if (conversationId.isEmpty()) fail("Không thể tạo hội thoại mới. Vui lòng thử lại.");
                    else {
                        messages.removeAllViews();
                        loadMessages();
                    }
                }, error -> fail("Không tạo được hội thoại: " + ApiClient.errorMessage(error)));
    }

    void loadMessages() {
        // Không gửi yêu cầu nếu chưa có conversationId; skeleton chỉ xuất hiện ở lần tải đầu khi chưa có nội dung.
        if (conversationId == null || conversationId.isEmpty()) return;
        if (messages.getChildCount() == 0) SkeletonLoadingView.show(messages, 3, false);
        setBusy(true, "Đang tải tin nhắn…");
        ApiClient.request(this, Request.Method.GET,
                "ai/chat/conversations/" + conversationId + "/messages", null, true,
                response -> {
                    setBusy(false, "");
                    renderMessages(ApiClient.items(response));
                }, error -> {
                    setBusy(false, "");
                    showMessageLoadError(error);
                });
    }

    /** Thay skeleton bằng lỗi có nút thử lại, giữ thao tác khôi phục ngay tại hội thoại. */
    private void showMessageLoadError(com.android.volley.VolleyError error) {
        messages.removeAllViews();
        LinearLayout panel = new LinearLayout(this);
        panel.setOrientation(LinearLayout.VERTICAL);
        panel.setGravity(Gravity.CENTER);
        panel.setPadding(dp(20), dp(26), dp(20), dp(24));
        panel.setBackground(background(line, card, 4));
        TextView title = label("Không tải được hội thoại", 16, ink, true);
        TextView detail = label(ApiClient.errorMessage(error), 13, muted, false);
        detail.setGravity(Gravity.CENTER);
        LinearLayout.LayoutParams detailParams = new LinearLayout.LayoutParams(-1, -2);
        detailParams.topMargin = dp(6);
        TextView retry = label("Thử tải lại", 14, white, true);
        retry.setGravity(Gravity.CENTER);
        retry.setBackground(background(accent, accent, 4));
        LinearLayout.LayoutParams retryParams = new LinearLayout.LayoutParams(-1, dp(44));
        retryParams.topMargin = dp(14);
        panel.addView(title, wrap(-1, -2));
        panel.addView(detail, detailParams);
        panel.addView(retry, retryParams);
        retry.setOnClickListener(v -> loadMessages());
        messages.addView(panel, wrap(-1, -2));
        AppFeedback.show(screenRoot, "Hội thoại chưa tải được. Kiểm tra kết nối rồi thử lại.", AppFeedback.Kind.ERROR);
    }

    /** Gửi một lượt chat duy nhất và giữ nội dung trong ô nhập nếu API báo lỗi. */
    private void sendMessage() {
        String bodyText = composer.getText().toString().trim();
        if (busy || conversationId == null || conversationId.isEmpty() || bodyText.isEmpty()) return;
        JSONObject body = new JSONObject();
        try { body.put("body", bodyText); body.put("locale", "vi"); }
        catch (org.json.JSONException error) {
            fail("Không thể chuẩn bị tin nhắn. Nội dung vẫn được giữ lại để bạn thử lại.");
            return;
        }
        composer.setText("");
        setBusy(true, "Đang gửi câu hỏi · trợ lý đang soạn câu trả lời…");
        // Không retry POST theo timeout mặc định: request AI đầu có thể vẫn chạy và giữ khóa hội thoại.
        ApiClient.requestWithoutAutomaticRetry(this, Request.Method.POST,
                "ai/chat/conversations/" + conversationId + "/messages", body, true,
                response -> loadMessages(),
                error -> {
                    composer.setText(bodyText);
                    fail("Chưa gửi được tin nhắn: " + ApiClient.errorMessage(error));
                });
    }

    private AiAssistantMessageRenderer messageRenderer;
    void renderMessages(JSONArray rows) { if (messageRenderer == null) messageRenderer = new AiAssistantMessageRenderer(this); messageRenderer.renderMessages(rows); }

    void setBusy(boolean value, String text) {
        busy = value;
        if (sendButton != null) {
            sendButton.setEnabled(!value);
            sendButton.setAlpha(value ? .68f : 1f);
            sendButton.setContentDescription(value ? "Đang gửi tin nhắn" : "Gửi tin nhắn cho Navi");
        }
        if (composer != null) composer.setEnabled(!value);
        if (status != null) {
            status.setText(text);
            statusPanel.setVisibility(text.isEmpty() ? View.GONE : View.VISIBLE);
        }
    }

    void fail(String message) {
        setBusy(false, "");
        showNotice(message, true);
    }

    void failWithRetry(String message, Runnable retry) {
        setBusy(false, "");
        Snackbar.make(screenRoot, message, Snackbar.LENGTH_INDEFINITE)
                .setBackgroundTint(getColor(R.color.danger))
                .setTextColor(getColor(R.color.white))
                .setActionTextColor(getColor(R.color.white))
                .setAction("Thử lại", view -> retry.run())
                .show();
    }

    @Override protected void onDestroy() {
        history().dismissHistoryLoadingSheet();
        super.onDestroy();
    }

    void showNotice(String message) { showNotice(message, false); }

    void showNotice(String message, boolean isError) {
        AppFeedback.show(screenRoot, message, isError ? AppFeedback.Kind.ERROR : AppFeedback.Kind.INFO);
    }

    LinearLayout sheetRoot() {
        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setPadding(dp(20), dp(10), dp(20), dp(20));
        root.setBackground(background(line, card, 4));
        View handle = new View(this);
        handle.setBackground(background(line, line, 99));
        LinearLayout.LayoutParams handleParams = new LinearLayout.LayoutParams(dp(38), dp(4));
        handleParams.gravity = Gravity.CENTER_HORIZONTAL;
        handleParams.bottomMargin = dp(17);
        root.addView(handle, handleParams);
        return root;
    }

    void addSheetHeading(LinearLayout sheet, String title, String subtitle) {
        TextView heading = label(title, 20, ink, true);
        sheet.addView(heading, wrap(-1, -2));
        TextView description = label(subtitle, 13, muted, false);
        description.setLineSpacing(dp(2), 1f);
        LinearLayout.LayoutParams descriptionParams = new LinearLayout.LayoutParams(-1, -2);
        descriptionParams.topMargin = dp(5);
        descriptionParams.bottomMargin = dp(15);
        sheet.addView(description, descriptionParams);
    }

    TextView sheetAction(String title, int fill, int foreground, int stroke, boolean bold) {
        TextView action = label(title, 14, foreground, bold);
        action.setGravity(Gravity.CENTER);
        action.setBackground(background(stroke, fill, 4));
        action.setClickable(true);
        action.setFocusable(true);
        action.setBackgroundTintList(null);
        return action;
    }

    void expandSheet(BottomSheetDialog dialog) {
        dialog.setOnShowListener(ignored -> {
            View bottom = dialog.findViewById(com.google.android.material.R.id.design_bottom_sheet);
            if (bottom != null) {
                BottomSheetBehavior<View> behavior = BottomSheetBehavior.from(bottom);
                behavior.setState(BottomSheetBehavior.STATE_EXPANDED);
                behavior.setSkipCollapsed(true);
            }
        });
    }

    TextView label(String text, int size, int color, boolean bold) {
        TextView view = new TextView(this);
        view.setText(text);
        view.setTextSize(size);
        view.setTextColor(color);
        view.setFontFeatureSettings("kern");
        if (bold) view.setTypeface(Typeface.create("sans-serif", Typeface.BOLD));
        return view;
    }

    GradientDrawable background(int stroke, int fill, int radius) {
        GradientDrawable shape = new GradientDrawable();
        shape.setColor(fill);
        shape.setCornerRadius(dp(radius));
        shape.setStroke(dp(1), stroke);
        return shape;
    }

    LinearLayout.LayoutParams wrap(int width, int height) {
        return new LinearLayout.LayoutParams(width, height);
    }

    int dp(int value) {
        return (int) (value * getResources().getDisplayMetrics().density + .5f);
    }
}
