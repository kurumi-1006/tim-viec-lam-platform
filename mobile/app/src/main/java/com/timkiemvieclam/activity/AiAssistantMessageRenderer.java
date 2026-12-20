package com.timkiemvieclam.activity;

import com.timkiemvieclam.R;


import android.content.Context;
import android.view.Gravity;
import android.view.View;
import android.widget.LinearLayout;
import android.widget.TextView;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Lớp Ai Assistant Message Renderer thuộc ứng dụng Android và giữ một trách nhiệm riêng để luồng mã dễ đọc, bảo trì.
 */
final class AiAssistantMessageRenderer {
    private final AiAssistantActivity owner;
    AiAssistantMessageRenderer(AiAssistantActivity owner) { this.owner = owner; }

    void renderMessages(JSONArray rows) {
        // Xây lại khung chat từ lịch sử server để đổi hội thoại không trộn tin cũ và tin mới.
        owner.messages.removeAllViews();
        if (rows.length() == 0) {
            LinearLayout welcome = new LinearLayout(owner);
            welcome.setOrientation(LinearLayout.VERTICAL);
            welcome.setPadding(owner.dp(17), owner.dp(17), owner.dp(17), owner.dp(17));
            welcome.setBackground(owner.background(owner.line, owner.card, 4));
            TextView eyebrow = owner.label("NAVI · CAREER ASSISTANT", 10, owner.accent, true);
            welcome.addView(eyebrow, owner.wrap(-1, -2));
            TextView greeting = owner.label("Xin chào! Mình có thể giúp gì cho hành trình nghề nghiệp của bạn?", 19, owner.ink, true);
            greeting.setLineSpacing(owner.dp(2), 1f);
            LinearLayout.LayoutParams greetingParams = new LinearLayout.LayoutParams(-1, -2);
            greetingParams.topMargin = owner.dp(9);
            welcome.addView(greeting, greetingParams);
            TextView guidance = owner.label("Chọn một gợi ý để bắt đầu, hoặc nhập câu hỏi của bạn bên dưới.", 13, owner.muted, false);
            guidance.setLineSpacing(owner.dp(2), 1f);
            LinearLayout.LayoutParams guidanceParams = new LinearLayout.LayoutParams(-1, -2);
            guidanceParams.topMargin = owner.dp(6);
            welcome.addView(guidance, guidanceParams);
            owner.messages.addView(welcome, owner.wrap(-1, -2));

            LinearLayout prompts = new LinearLayout(owner);
            prompts.setOrientation(LinearLayout.VERTICAL);
            LinearLayout.LayoutParams promptsParams = new LinearLayout.LayoutParams(-1, -2);
            promptsParams.topMargin = owner.dp(13);
            owner.messages.addView(prompts, promptsParams);
            prompts.addView(promptChip("Cải thiện CV của tôi", "Gợi ý cách cải thiện CV của tôi."), owner.wrap(-1, owner.dp(42)));
            LinearLayout.LayoutParams secondPrompt = new LinearLayout.LayoutParams(-1, owner.dp(42));
            secondPrompt.topMargin = owner.dp(8);
            prompts.addView(promptChip("Chuẩn bị phỏng vấn", "Giúp tôi chuẩn bị cho một buổi phỏng vấn."), secondPrompt);
            LinearLayout.LayoutParams thirdPrompt = new LinearLayout.LayoutParams(-1, owner.dp(42));
            thirdPrompt.topMargin = owner.dp(8);
            prompts.addView(promptChip("Định hướng nghề nghiệp", "Hãy giúp tôi xác định bước tiếp theo trong sự nghiệp."), thirdPrompt);
        } else {
            for (int i = 0; i < rows.length(); i++) {
                JSONObject item = rows.optJSONObject(i);
                if (item == null) continue;
                boolean user = "USER".equalsIgnoreCase(item.optString("role", ""));
                LinearLayout bubble = new LinearLayout(owner);
                bubble.setOrientation(LinearLayout.VERTICAL);
                bubble.setPadding(owner.dp(14), owner.dp(11), owner.dp(14), owner.dp(12));
                bubble.setBackground(owner.background(user ? owner.accent : owner.line, user ? owner.accent : owner.card, 4));
                TextView speaker = owner.label(user ? "BẠN" : "NAVI", 10,
                        user ? owner.white : owner.accent, true);
                bubble.addView(speaker, owner.wrap(-1, -2));
                TextView content = owner.label(item.optString("body", ""), 15,
                        user ? owner.white : owner.ink, false);
                content.setLineSpacing(owner.dp(2), 1f);
                LinearLayout.LayoutParams contentParams = new LinearLayout.LayoutParams(-1, -2);
                contentParams.topMargin = owner.dp(4);
                bubble.addView(content, contentParams);
                LinearLayout row = new LinearLayout(owner);
                row.setGravity(user ? Gravity.END : Gravity.START);
                LinearLayout.LayoutParams bubbleLp = new LinearLayout.LayoutParams(
                        (int) (owner.getResources().getDisplayMetrics().widthPixels * .82f), -2);
                bubbleLp.setMargins(0, 0, 0, owner.dp(10));
                row.addView(bubble, bubbleLp);
                owner.messages.addView(row, owner.wrap(-1, -2));
            }
        }
        owner.messages.post(() -> owner.messageScroll.fullScroll(View.FOCUS_DOWN));
    }

    private TextView promptChip(String title, String prompt) {
        TextView chip = owner.label(title + "   ›", 13, owner.ink, true);
        chip.setGravity(Gravity.CENTER_VERTICAL);
        chip.setPadding(owner.dp(14), 0, owner.dp(14), 0);
        chip.setBackground(owner.background(owner.line, owner.card, 4));
        chip.setOnClickListener(v -> {
            owner.composer.setText(prompt);
            owner.composer.setSelection(owner.composer.length());
            owner.composer.requestFocus();
            ((android.view.inputmethod.InputMethodManager) owner.getSystemService(Context.INPUT_METHOD_SERVICE))
                    .showSoftInput(owner.composer, android.view.inputmethod.InputMethodManager.SHOW_IMPLICIT);
        });
        return chip;
    }

}
