package com.timkiemvieclam.helper;

import android.animation.ObjectAnimator;
import android.content.Context;
import android.graphics.drawable.GradientDrawable;
import android.view.View;
import android.widget.LinearLayout;

import androidx.core.content.ContextCompat;

import com.timkiemvieclam.R;

/**
 * Dựng placeholder nhẹ bằng View Android có sẵn trong lúc lần tải dữ liệu đầu chưa xong.
 * Màn hình gọi phải thay các View này bằng dữ liệu, empty state hoặc lỗi sau callback API.
 */
public final class SkeletonLoadingView {
    private SkeletonLoadingView() { }

    /** Dựng các thẻ giả có kích thước gần với danh sách thật trong khi request đang chạy. */
    public static void show(LinearLayout container, int count, boolean horizontal) {
        // Dọn nội dung cũ trước khi dựng lại để tránh nhân đôi skeleton sau refresh.
        Context context = container.getContext();
        container.removeAllViews();
        container.setOrientation(horizontal ? LinearLayout.HORIZONTAL : LinearLayout.VERTICAL);
        for (int i = 0; i < count; i++) {
            PulseCard card = new PulseCard(context, horizontal ? LinearLayout.VERTICAL : LinearLayout.HORIZONTAL);
            card.setPadding(dp(context, 12), dp(context, 12), dp(context, 12), dp(context, 12));
            card.setBackground(ContextCompat.getDrawable(context, R.drawable.panel_background));
            card.setMinimumHeight(dp(context, horizontal ? 148 : 78));
            LinearLayout.LayoutParams cardParams = new LinearLayout.LayoutParams(
                    horizontal ? dp(context, 176) : LinearLayout.LayoutParams.MATCH_PARENT,
                    horizontal ? dp(context, 148) : LinearLayout.LayoutParams.WRAP_CONTENT);
            cardParams.setMargins(0, 0, dp(context, horizontal ? 10 : 8), dp(context, horizontal ? 0 : 8));
            container.addView(card, cardParams);

            if (horizontal) {
                addBlock(context, card, dp(context, 38), dp(context, 38), 0);
                addLine(context, card, dp(context, 132), 11, 9);
                addLine(context, card, dp(context, 106), 9, 6);
                addLine(context, card, dp(context, 122), 9, 0);
            } else {
                addBlock(context, card, dp(context, 44), dp(context, 44), 0);
                LinearLayout details = new LinearLayout(context);
                details.setOrientation(LinearLayout.VERTICAL);
                LinearLayout.LayoutParams detailsParams = new LinearLayout.LayoutParams(0,
                        LinearLayout.LayoutParams.WRAP_CONTENT, 1f);
                detailsParams.setMargins(dp(context, 12), 0, 0, 0);
                card.addView(details, detailsParams);
                addLine(context, details, dp(context, 210), 11, 8);
                addLine(context, details, dp(context, 145), 9, 7);
                addLine(context, details, dp(context, 174), 9, 0);
            }

        }
    }

    private static final class PulseCard extends LinearLayout {
        // Giữ animator để có thể dừng chính xác khi Android tháo view khỏi cây giao diện.
        private ObjectAnimator pulse;

        /** Chọn hướng xếp các khối giả theo cách bố trí của danh sách cha. */
        PulseCard(Context context, int orientation) {
            super(context);
            setOrientation(orientation);
        }

        /** Chỉ chạy hiệu ứng khi view thực sự gắn vào màn hình. */
        @Override protected void onAttachedToWindow() {
            super.onAttachedToWindow();
            pulse = ObjectAnimator.ofFloat(this, View.ALPHA, 0.58f, 1f);
            pulse.setDuration(900);
            pulse.setRepeatMode(ObjectAnimator.REVERSE);
            pulse.setRepeatCount(ObjectAnimator.INFINITE);
            pulse.start();
        }

        /** Dừng animation khi view bị tái sử dụng hoặc màn hình rời foreground. */
        @Override protected void onDetachedFromWindow() {
            // Hủy animator khi view rời màn hình để không giữ animation chạy ngầm.
            if (pulse != null) {
                pulse.cancel();
                pulse = null;
            }
            setAlpha(1f);
            super.onDetachedFromWindow();
        }
    }

    /** Thêm khối giả vuông, thường đại diện cho logo/ảnh đại diện. */
    private static void addBlock(Context context, LinearLayout parent, int width, int height, int bottom) {
        View block = block(context);
        LinearLayout.LayoutParams params = new LinearLayout.LayoutParams(width, height);
        params.bottomMargin = dp(context, bottom);
        parent.addView(block, params);
    }

    /** Thêm thanh giả cho tiêu đề hoặc thông tin phụ của thẻ việc. */
    private static void addLine(Context context, LinearLayout parent, int width, int height, int bottom) {
        View line = block(context);
        LinearLayout.LayoutParams params = new LinearLayout.LayoutParams(width, dp(context, height));
        params.topMargin = dp(context, 7);
        params.bottomMargin = dp(context, bottom);
        parent.addView(line, params);
    }

    /** Tạo một hình chữ nhật bo góc dùng lại cho mọi khối skeleton. */
    private static View block(Context context) {
        View view = new View(context);
        GradientDrawable shape = new GradientDrawable();
        shape.setColor(ContextCompat.getColor(context, R.color.line));
        shape.setCornerRadius(dp(context, 5));
        view.setBackground(shape);
        return view;
    }

    /** Đổi đơn vị dp sang pixel theo mật độ màn hình hiện tại. */
    private static int dp(Context context, int value) {
        return (int) (value * context.getResources().getDisplayMetrics().density + 0.5f);
    }
}
