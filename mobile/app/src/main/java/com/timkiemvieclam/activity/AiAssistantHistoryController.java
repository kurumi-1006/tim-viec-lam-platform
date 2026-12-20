package com.timkiemvieclam.activity;

import com.timkiemvieclam.R;


import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import com.android.volley.Request;
import com.google.android.material.bottomsheet.BottomSheetDialog;
import com.timkiemvieclam.helper.SkeletonLoadingView;
import com.timkiemvieclam.network.ApiClient;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Quản lý riêng lịch sử hội thoại của Trợ lý AI.
 * Controller tải danh sách từ API, dựng bottom sheet, mở lại hội thoại và xác nhận xóa;
 * Activity vẫn sở hữu conversation đang hiển thị và chịu trách nhiệm nạp tin nhắn.
 */
final class AiAssistantHistoryController {
    // Activity vẫn sở hữu hội thoại đang mở; controller này chỉ dựng và xử lý bảng lịch sử.
    private final AiAssistantActivity owner;
    /** Nhận Activity để tái sử dụng theme, trạng thái chat và các hàm dựng component. */
    AiAssistantHistoryController(AiAssistantActivity owner) { this.owner = owner; }

    /** Tải lịch sử đã xác thực và chỉ mở sheet khi request trả kết quả. */
    void showConversationHistory() {
        // Không tải chồng yêu cầu nếu Activity đang gửi tin nhắn hoặc xử lý một thao tác khác.
        if (owner.busy) return;
        owner.setBusy(true, "Đang tải lịch sử hội thoại…");
        showHistoryLoadingSheet();
        ApiClient.request(owner, Request.Method.GET,
                "ai/chat/conversations?mode=" + AiAssistantActivity.MOBILE_CHAT_MODE, null, true,
                response -> {
                    owner.setBusy(false, "");
                    dismissHistoryLoadingSheet();
                    JSONArray conversations = ApiClient.items(response);
                    showHistorySheet(conversations);
                }, error -> {
                    dismissHistoryLoadingSheet();
                    owner.failWithRetry("Không tải được lịch sử: " + ApiClient.errorMessage(error), this::showConversationHistory);
                });
    }

    /** Hiện skeleton trong bottom sheet trong lúc danh sách lịch sử đang tải. */
    void showHistoryLoadingSheet() {
        // Sheet trạng thái tải giúp người dùng biết lịch sử đang được lấy, thay vì để vùng nội dung trống.
        dismissHistoryLoadingSheet();
        owner.historyLoadingSheet = new BottomSheetDialog(owner);
        LinearLayout sheet = owner.sheetRoot();
        owner.addSheetHeading(sheet, "Lịch sử hội thoại", "Đang tải các cuộc trò chuyện của bạn…");
        LinearLayout skeleton = new LinearLayout(owner);
        SkeletonLoadingView.show(skeleton, 4, false);
        sheet.addView(skeleton, new LinearLayout.LayoutParams(-1, 0, 1));
        int height = Math.min((int) (owner.getResources().getDisplayMetrics().heightPixels * .82f), owner.dp(720));
        owner.historyLoadingSheet.setContentView(sheet, new ViewGroup.LayoutParams(-1, height));
        owner.expandSheet(owner.historyLoadingSheet);
        owner.historyLoadingSheet.show();
    }

    /** Đóng sheet tải nếu còn mở và xóa tham chiếu vòng đời. */
    void dismissHistoryLoadingSheet() {
        // Đóng và xóa tham chiếu sau cả thành công lẫn thất bại để lần mở kế tiếp tạo sheet mới.
        if (owner.historyLoadingSheet != null) {
            owner.historyLoadingSheet.dismiss();
            owner.historyLoadingSheet = null;
        }
    }

    /** Dựng danh sách hội thoại, empty state và hành động mở/xóa từng mục. */
    void showHistorySheet(JSONArray conversations) {
        // Mỗi dòng hội thoại cho phép mở nội dung; thao tác xóa được tách thành hành động riêng có xác nhận.
        BottomSheetDialog dialog = new BottomSheetDialog(owner);
        LinearLayout sheet = owner.sheetRoot();
        owner.addSheetHeading(sheet, "Lịch sử hội thoại", "Các cuộc trò chuyện được lưu riêng trong tài khoản của bạn.");
        ScrollView scroll = new ScrollView(owner);
        scroll.setFillViewport(false);
        scroll.setVerticalScrollBarEnabled(false);
        LinearLayout list = new LinearLayout(owner);
        list.setOrientation(LinearLayout.VERTICAL);
        list.setPadding(0, owner.dp(6), 0, owner.dp(6));
        scroll.addView(list, new ScrollView.LayoutParams(-1, -2));
        sheet.addView(scroll, new LinearLayout.LayoutParams(-1, 0, 1));

        if (conversations.length() == 0) {
            TextView empty = owner.label("Chưa có hội thoại nào.\nBắt đầu một cuộc trò chuyện để xem lại tại đây.", 14, owner.muted, false);
            empty.setGravity(Gravity.CENTER);
            empty.setPadding(owner.dp(20), owner.dp(34), owner.dp(20), owner.dp(26));
            list.addView(empty, owner.wrap(-1, -2));
            TextView start = owner.sheetAction("Tạo hội thoại mới", owner.accent, owner.white, owner.accent, true);
            LinearLayout.LayoutParams startParams = new LinearLayout.LayoutParams(-1, owner.dp(50));
            startParams.bottomMargin = owner.dp(8);
            list.addView(start, startParams);
            start.setOnClickListener(v -> { dialog.dismiss(); owner.createConversation(); });
        } else {
            for (int i = 0; i < conversations.length(); i++) {
                JSONObject item = conversations.optJSONObject(i);
                if (item == null) continue;
                final int position = i;
                String title = item.optString("title", "Cuộc trò chuyện");
                JSONArray latestMessages = item.optJSONArray("messages");
                JSONObject latest = latestMessages == null || latestMessages.length() == 0 ? null : latestMessages.optJSONObject(0);
                String preview = latest == null ? "Chưa có tin nhắn" : latest.optString("body", "").trim();
                if (preview.length() > 96) preview = preview.substring(0, 93) + "…";

                LinearLayout cardRow = new LinearLayout(owner);
                cardRow.setGravity(Gravity.CENTER_VERTICAL);
                cardRow.setPadding(owner.dp(13), owner.dp(12), owner.dp(8), owner.dp(12));
                cardRow.setBackground(owner.background(owner.line, owner.card, 4));
                LinearLayout.LayoutParams rowParams = new LinearLayout.LayoutParams(-1, -2);
                rowParams.bottomMargin = owner.dp(9);
                list.addView(cardRow, rowParams);

                TextView glyph = owner.label("✦", 17, owner.accent, true);
                glyph.setGravity(Gravity.CENTER);
                glyph.setBackground(owner.background(owner.getColor(R.color.accent_soft), owner.getColor(R.color.accent_soft), 4));
                LinearLayout.LayoutParams glyphParams = new LinearLayout.LayoutParams(owner.dp(38), owner.dp(38));
                glyphParams.setMarginEnd(owner.dp(11));
                cardRow.addView(glyph, glyphParams);

                LinearLayout copy = new LinearLayout(owner);
                copy.setOrientation(LinearLayout.VERTICAL);
                cardRow.addView(copy, new LinearLayout.LayoutParams(0, -2, 1));
                copy.addView(owner.label(title, 14, owner.ink, true));
                TextView previewText = owner.label(preview.isEmpty() ? "Chưa có tin nhắn" : preview, 12, owner.muted, false);
                previewText.setMaxLines(2);
                previewText.setEllipsize(android.text.TextUtils.TruncateAt.END);
                LinearLayout.LayoutParams previewParams = new LinearLayout.LayoutParams(-1, -2);
                previewParams.topMargin = owner.dp(4);
                copy.addView(previewText, previewParams);

                TextView delete = owner.label("⋯", 22, owner.muted, true);
                delete.setGravity(Gravity.CENTER);
                delete.setContentDescription("Xóa " + title);
                delete.setBackgroundResource(android.R.drawable.list_selector_background);
                cardRow.addView(delete, new LinearLayout.LayoutParams(owner.dp(40), owner.dp(44)));
                View.OnClickListener open = v -> { dialog.dismiss(); openConversation(conversations, position); };
                copy.setOnClickListener(open);
                glyph.setOnClickListener(open);
                cardRow.setOnClickListener(open);
                delete.setOnClickListener(v -> {
                    dialog.dismiss();
                    confirmDeleteConversation(conversations, position);
                });
            }
        }
        int sheetHeight = Math.min((int) (owner.getResources().getDisplayMetrics().heightPixels * .82f), owner.dp(720));
        dialog.setContentView(sheet, new ViewGroup.LayoutParams(-1, sheetHeight));
        owner.expandSheet(dialog);
        dialog.show();
    }

    /** Chuyển Activity sang hội thoại được chọn rồi tải tin nhắn từ API. */
    void openConversation(JSONArray conversations, int position) {
        // Bỏ qua mục thiếu ID và hội thoại hiện tại; nếu khác thì Activity tải lại tin nhắn theo mã mới.
        JSONObject item = conversations.optJSONObject(position);
        String id = item == null ? "" : item.optString("id", "");
        if (id.isEmpty() || id.equals(owner.conversationId)) return;
        owner.conversationId = id;
        owner.loadMessages();
    }

    /** Xác nhận trước khi xóa dữ liệu hội thoại trên server; thao tác này không thể hoàn tác. */
    void confirmDeleteConversation(JSONArray conversations, int position) {
        // Xóa hội thoại là thao tác không thể hoàn tác từ UI, nên phải xin xác nhận trước khi gọi DELETE.
        JSONObject item = conversations.optJSONObject(position);
        String id = item == null ? "" : item.optString("id", "");
        String title = item == null ? "hội thoại này" : item.optString("title", "hội thoại này");
        if (id.isEmpty()) return;
        new com.timkiemvieclam.helper.LocalizedAlertDialogBuilder(owner)
                .setTitle("Xóa hội thoại?")
                .setMessage("“" + title + "” và tin nhắn trong đó sẽ bị xóa khỏi tài khoản.")
                .setNegativeButton("Hủy", null)
                .setPositiveButton("Xóa", (dialog, which) -> {
                    owner.setBusy(true, "Đang xóa hội thoại…");
                    ApiClient.request(owner, Request.Method.DELETE,
                            "ai/chat/conversations/" + id, null, true,
                            response -> {
                                // Nếu vừa xóa hội thoại đang xem thì tạo một phiên mới để khung chat tiếp tục dùng được.
                                owner.setBusy(false, "");
                                if (id.equals(owner.conversationId)) {
                                    owner.conversationId = "";
                                    owner.createConversation();
                                }
                                owner.showNotice("Đã xóa hội thoại.");
                            }, error -> owner.fail("Không xóa được hội thoại: " + ApiClient.errorMessage(error)));
                })
                .show();
    }

}
