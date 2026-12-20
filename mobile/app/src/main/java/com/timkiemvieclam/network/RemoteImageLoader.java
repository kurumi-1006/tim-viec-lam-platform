package com.timkiemvieclam.network;

import android.widget.ImageView;

import com.squareup.picasso.Callback;
import com.squareup.picasso.Picasso;
import com.squareup.picasso.RequestCreator;

/**
 * Bộ nạp ảnh dùng chung cho logo công ty và ảnh đại diện.
 * Lớp này chuẩn hóa URL tương đối từ API, cấu hình kích thước theo view và dùng Picasso
 * để hủy request cũ/cache ảnh, nhờ vậy danh sách cuộn không hiển thị nhầm ảnh của hàng khác.
 */
public final class RemoteImageLoader {
    private RemoteImageLoader() { }

    /** Tải ảnh đúng kích thước hiển thị; xử lý URL rỗng và request cũ của view được tái sử dụng. */
    public static void load(String rawUrl, ImageView target, int widthPx, int heightPx,
                            boolean centerCrop, int placeholderResource, Callback callback) {
        // Tag URL trên view để Picasso quản lý request đang gắn với ImageView được tái sử dụng.
        String url = MediaUrlResolver.resolve(rawUrl);
        target.setTag(url);
        if (url.isEmpty()) {
            Picasso.get().cancelRequest(target);
            if (placeholderResource != 0) target.setImageResource(placeholderResource);
            else target.setImageDrawable(null);
            return;
        }

        // Resize theo kích thước đích để giảm bộ nhớ; ảnh avatar/logo dùng crop, ảnh minh họa dùng inside.
        RequestCreator request = Picasso.get().load(url)
                .resize(Math.max(1, widthPx), Math.max(1, heightPx));
        if (centerCrop) request.centerCrop();
        else request.centerInside();
        if (placeholderResource != 0) {
            request.placeholder(placeholderResource).error(placeholderResource);
        } else target.setImageDrawable(null);
        if (callback == null) request.into(target);
        else request.into(target, callback);
    }

    /** Xóa bản cache cũ của Picasso sau khi upload thay ảnh nhưng URL vẫn giữ nguyên. */
    public static void invalidate(String rawUrl) {
        // Cần xóa cache khi backend giữ nguyên URL nhưng nội dung ảnh đã được người dùng thay mới.
        String url = MediaUrlResolver.resolve(rawUrl);
        if (!url.isEmpty()) Picasso.get().invalidate(url);
    }
}
