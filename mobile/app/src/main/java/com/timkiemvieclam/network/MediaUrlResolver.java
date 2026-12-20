package com.timkiemvieclam.network;

import android.net.Uri;

/**
 * Chuẩn hóa địa chỉ ảnh/tệp công khai do backend trả về.
 * Backend có thể trả URL tuyệt đối, đường dẫn tương đối hoặc URL cũ chứa tiền tố API;
 * lớp này quy đổi các dạng đó về máy chủ mobile đang cấu hình trước khi nạp media.
 */
public final class MediaUrlResolver {
    private static final String API_PREFIX = "/api/v1/";

    /**
     * Quy đổi URL ảnh/tệp của API về địa chỉ có thể tải từ thiết bị hiện tại.
     * URL tương đối dùng base URL mobile; URL tuyệt đối bên ngoài được giữ nguyên.
     */
    public static String resolve(String rawUrl) {
        // Thiếu URL thì trả rỗng để bộ nạp ảnh dùng placeholder thay vì tạo request vô nghĩa.
        if (rawUrl == null || rawUrl.trim().isEmpty()) return "";
        String raw = rawUrl.trim();
        String base = ApiConfig.MOBILE_API_BASE_URL;
        String normalizedBase = base.endsWith("/") ? base : base + "/";
        // URL cũ có thể trỏ vào /api/v1/ của backend dùng chung; giữ phần endpoint và ghép host mobile hiện tại.
        int apiPath = raw.indexOf(API_PREFIX);
        if (apiPath >= 0) {
            String endpoint = raw.substring(apiPath + API_PREFIX.length());
            if (normalizedBase.endsWith("/mobile/") && endpoint.startsWith("mobile/")) {
                endpoint = endpoint.substring("mobile/".length());
            }
            return normalizedBase + endpoint;
        }

        // URL đã có scheme (https/http) được giữ nguyên; các đường dẫn tương đối mới dùng host mobile cấu hình.
        Uri parsed = Uri.parse(raw);
        if (parsed.getScheme() != null) return raw;
        if (raw.startsWith("/")) {
            Uri baseUri = Uri.parse(normalizedBase);
            return baseUri.buildUpon().encodedPath(raw).build().toString();
        }
        return normalizedBase + raw;
    }

    private MediaUrlResolver() { }
}
