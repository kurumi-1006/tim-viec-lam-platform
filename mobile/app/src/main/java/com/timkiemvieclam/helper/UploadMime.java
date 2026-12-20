package com.timkiemvieclam.helper;

/**
 * Nhận diện loại tệp từ chữ ký nhị phân rồi áp dụng allowlist theo mục đích upload.
 * Tên tệp/MIME do hệ thống chọn tệp khai báo không đủ tin cậy; máy chủ vẫn phải lặp lại
 * việc kiểm tra này vì kiểm tra phía Android chỉ giúp báo lỗi sớm cho người dùng.
 */
public final class UploadMime {
    private UploadMime() { }

    /**
     * Xác định MIME bằng chữ ký file rồi áp quy tắc riêng cho ảnh đại diện hay CV.
     * Đây là kiểm tra sớm trên thiết bị; API vẫn phải xác minh lại vì client không đáng tin cậy.
     */
    public static String detect(byte[] bytes, boolean imageOnly, String unsupportedTypeError) {
        // Chỉ chấp nhận PDF/DOCX cho CV và PNG/JPEG/WebP cho ảnh.
        String detected = null;
        if (startsWith(bytes, new byte[]{0x25, 0x50, 0x44, 0x46, 0x2d})) detected = "application/pdf";
        else if (startsWith(bytes, new byte[]{0x50, 0x4b, 0x03, 0x04}))
            detected = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
        else if (startsWith(bytes, new byte[]{(byte) 0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a})) detected = "image/png";
        else if (startsWith(bytes, new byte[]{(byte) 0xff, (byte) 0xd8, (byte) 0xff})) detected = "image/jpeg";
        else if (bytes != null && bytes.length >= 12
                && bytes[0] == 'R' && bytes[1] == 'I' && bytes[2] == 'F' && bytes[3] == 'F'
                && bytes[8] == 'W' && bytes[9] == 'E' && bytes[10] == 'B' && bytes[11] == 'P') detected = "image/webp";

        boolean allowed = imageOnly
                ? "image/png".equals(detected) || "image/jpeg".equals(detected) || "image/webp".equals(detected)
                : "application/pdf".equals(detected)
                    || "application/vnd.openxmlformats-officedocument.wordprocessingml.document".equals(detected);
        if (!allowed) throw new IllegalArgumentException(unsupportedTypeError);
        return detected;
    }

    /** So sánh byte đầu file với magic number, không dựa riêng vào phần mở rộng tên file. */
    private static boolean startsWith(byte[] source, byte[] prefix) {
        if (source == null || source.length < prefix.length) return false;
        for (int i = 0; i < prefix.length; i++) if (source[i] != prefix[i]) return false;
        return true;
    }
}
