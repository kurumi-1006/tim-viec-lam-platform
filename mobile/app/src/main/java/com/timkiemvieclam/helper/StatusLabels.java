package com.timkiemvieclam.helper;

import android.content.Context;

import java.util.HashMap;
import java.util.Locale;
import java.util.Map;

/**
 * Chuyển mã trạng thái ổn định từ API thành nhãn giao diện theo ngôn ngữ đang chọn.
 * Không đổi mã trạng thái lưu trên server; quy tắc này chỉ tác động cách Android trình bày.
 */
public final class StatusLabels {
    private static final Map<String, String[]> LABELS = new HashMap<>();

    static {
        add("SUBMITTED", "Đã nộp hồ sơ", "Submitted");
        add("REVIEWING", "Đang xem xét", "In review");
        add("SHORTLISTED", "Đang cân nhắc", "Under consideration");
        add("INTERVIEW", "Phỏng vấn", "Interview");
        add("OFFERED", "Có đề nghị", "Offer received");
        add("HIRED", "Đã được tuyển", "Hired");
        add("REJECTED", "Không được chọn", "Not selected");
        add("WITHDRAWN", "Đã rút hồ sơ", "Withdrawn");
        add("REJECTED", "Đã từ chối", "Rejected");
        add("OPEN", "Đang tuyển", "Open");
        add("DRAFT", "Bản nháp", "Draft");
        add("PAUSED", "Đang tạm dừng", "Paused");
        add("EXPIRED", "Đã hết hạn", "Expired");
        add("IN_PROGRESS", "Đang thực hiện", "In progress");
        add("COMPLETED", "Đã hoàn thành", "Completed");
        add("CANCELLED", "Đã hủy", "Cancelled");
        add("ACTIVE", "Đang hoạt động", "Active");
        add("SUSPENDED", "Đã tạm khóa", "Suspended");
        add("CLOSING", "Đang đóng tài khoản", "Closing account");
        add("CLOSED", "Đã đóng", "Closed");
        add("PENDING", "Đang chờ xử lý", "Pending");
        add("PROCESSING", "Đang xử lý", "Processing");
        add("FAILED", "Thất bại", "Failed");
        add("VERIFIED", "Đã xác minh", "Verified");
        add("UNVERIFIED", "Chưa xác minh", "Not verified");
        add("SUCCEEDED", "Thành công", "Succeeded");
        add("REFUNDED", "Đã hoàn tiền", "Refunded");
        add("REVIEWED", "Đã xem xét", "Reviewed");
        add("DISMISSED", "Đã đóng báo cáo", "Dismissed");
        add("ACCEPTED", "Đã chấp nhận", "Accepted");
        add("DECLINED", "Đã từ chối", "Declined");
        add("DISPUTED", "Đang tranh chấp", "Disputed");
        add("FUNDED", "Đã ký quỹ", "Funded");
        add("APPROVED", "Đã duyệt", "Approved");
        add("RELEASED", "Đã giải ngân", "Released");
        add("PAID", "Đã thanh toán", "Paid");
        add("SCHEDULED", "Đã lên lịch", "Scheduled");
        add("SENT", "Đã gửi", "Sent");
        add("QUEUED", "Đang xếp hàng", "Queued");
        add("INVITED", "Đã mời", "Invited");
        add("LEFT", "Đã rời", "Left");
        add("PUBLISHED", "Đã xuất bản", "Published");
        add("ARCHIVED", "Đã lưu trữ", "Archived");
        add("NOT_STARTED", "Chưa bắt đầu", "Not started");
        add("SKIPPED", "Đã bỏ qua", "Skipped");
        add("INACTIVE", "Đã ngừng hoạt động", "Inactive");
        add("SUPERSEDED", "Đã được thay thế", "Superseded");
    }

    private StatusLabels() { }

    public static String label(Context context, String status) {
        // Chuẩn hóa dữ liệu trước khi tra cứu để khác biệt định dạng nhỏ không lộ mã kỹ thuật.
        String value = status == null ? "" : status.trim();
        if (value.isEmpty()) return "";
        String[] labels = LABELS.get(value.toUpperCase(Locale.ROOT));
        if (labels != null) return labels[AppLanguage.isEnglish(context) ? 1 : 0];
        return readableCode(value);
    }

    private static void add(String code, String vietnamese, String english) {
        LABELS.put(code, new String[]{vietnamese, english});
    }

    private static String readableCode(String code) {
        // Trạng thái mới chưa có bản dịch vẫn được hiển thị dễ đọc thay vì để trống.
        String words = code.replace('_', ' ').toLowerCase(Locale.ROOT);
        if (words.isEmpty()) return words;
        return Character.toUpperCase(words.charAt(0)) + words.substring(1);
    }
}
