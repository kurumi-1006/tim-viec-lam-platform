const STATUS_LABELS: Record<string, [string, string]> = {
  SUBMITTED: ['Đã nộp hồ sơ', 'Submitted'],
  REVIEWING: ['Đang xem xét', 'In review'],
  SHORTLISTED: ['Đang cân nhắc', 'Under consideration'],
  INTERVIEW: ['Phỏng vấn', 'Interview'],
  OFFERED: ['Có đề nghị', 'Offer'],
  HIRED: ['Đã được tuyển', 'Hired'],
  REJECTED: ['Bị từ chối', 'Rejected'],
  WITHDRAWN: ['Đã rút hồ sơ', 'Withdrawn'],
  OPEN: ['Đang tuyển', 'Open'],
  DRAFT: ['Bản nháp', 'Draft'],
  PAUSED: ['Đang tạm dừng', 'Paused'],
  EXPIRED: ['Đã hết hạn', 'Expired'],
  IN_PROGRESS: ['Đang thực hiện', 'In progress'],
  COMPLETED: ['Đã hoàn thành', 'Completed'],
  CANCELLED: ['Đã hủy', 'Cancelled'],
  ACTIVE: ['Đang hoạt động', 'Active'],
  SUSPENDED: ['Đã tạm khóa', 'Suspended'],
  CLOSING: ['Đang đóng tài khoản', 'Closing account'],
  CLOSED: ['Đã đóng', 'Closed'],
  PENDING: ['Đang chờ xử lý', 'Pending'],
  PROCESSING: ['Đang xử lý', 'Processing'],
  FAILED: ['Thất bại', 'Failed'],
  VERIFIED: ['Đã xác minh', 'Verified'],
  UNVERIFIED: ['Chưa xác minh', 'Not verified'],
  SUCCEEDED: ['Thành công', 'Succeeded'],
  REFUNDED: ['Đã hoàn tiền', 'Refunded'],
  REVIEWED: ['Đã xem xét', 'Reviewed'],
  DISMISSED: ['Đã đóng báo cáo', 'Dismissed'],
  ACCEPTED: ['Đã chấp nhận', 'Accepted'],
  DECLINED: ['Đã từ chối', 'Declined'],
  DISPUTED: ['Đang tranh chấp', 'Disputed'],
  FUNDED: ['Đã ký quỹ', 'Funded'],
  APPROVED: ['Đã duyệt', 'Approved'],
  RELEASED: ['Đã giải ngân', 'Released'],
  PAID: ['Đã thanh toán', 'Paid'],
  SCHEDULED: ['Đã lên lịch', 'Scheduled'],
  SENT: ['Đã gửi', 'Sent'],
  QUEUED: ['Đang xếp hàng', 'Queued'],
  INVITED: ['Đã mời', 'Invited'],
  LEFT: ['Đã rời', 'Left'],
  PUBLISHED: ['Đã xuất bản', 'Published'],
  ARCHIVED: ['Đã lưu trữ', 'Archived'],
  NOT_STARTED: ['Chưa bắt đầu', 'Not started'],
  SKIPPED: ['Đã bỏ qua', 'Skipped'],
  INACTIVE: ['Đã ngừng hoạt động', 'Inactive'],
  SUPERSEDED: ['Đã được thay thế', 'Superseded'],
};

/** Converts API enum values to display copy; pass the original status to APIs unchanged. */
export function statusLabel(value: string | null | undefined, locale: string | boolean = 'vi') {
  const status = value?.trim() ?? '';
  if (!status) return '—';
  const labels = STATUS_LABELS[status.toUpperCase()];
  if (labels) return labels[locale === true || locale === 'en' ? 1 : 0];
  const readable = status.replaceAll('_', ' ').toLowerCase();
  return readable.charAt(0).toUpperCase() + readable.slice(1);
}
