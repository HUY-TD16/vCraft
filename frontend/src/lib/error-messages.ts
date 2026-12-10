/**
 * Bảng ánh xạ toàn bộ mã lỗi `code` theo RFC 7807 Problem Details
 * trong `docs/contracts/frontend.md` và `docsAI/04-architecture/api-design.md` (mục 2).
 *
 * Quy tắc hợp đồng frontend: luôn hiển thị thông báo dựa theo `code`,
 * không suy luận từ chuỗi `detail`.
 */
export const API_ERROR_MESSAGES = {
  // 400 Bad Request
  INVALID_INPUT: 'Dữ liệu nhập chưa hợp lệ. Vui lòng kiểm tra lại các trường được đánh dấu.',
  INVALID_IMAGE_FORMAT: 'Định dạng ảnh không hợp lệ hoặc tệp ảnh bị hỏng.',

  // 401 Unauthorized
  AUTHENTICATION_REQUIRED: 'Vui lòng đăng nhập để tiếp tục.',
  SESSION_EXPIRED: 'Phiên đăng nhập đã hết hạn hoặc bị thu hồi. Vui lòng đăng nhập lại.',
  INVALID_CREDENTIALS: 'Tên đăng nhập hoặc mật khẩu không chính xác.',

  // 403 Forbidden
  PERMISSION_DENIED: 'Bạn không có quyền thực hiện thao tác này.',
  TEMP_PASSWORD_RESTRICTED:
    'Tài khoản đang sử dụng mật khẩu tạm. Vui lòng đổi mật khẩu trước khi tiếp tục.',
  CSRF_INVALID: 'Phiên bảo mật đã thay đổi. Vui lòng tải lại trang và thử lại.',

  // 404 Not Found
  RESOURCE_NOT_FOUND: 'Không tìm thấy dữ liệu yêu cầu hoặc bạn không có quyền xem.',

  // 409 Conflict
  CONCURRENCY_CONFLICT:
    'Dữ liệu vừa được cập nhật ở nơi khác. Vui lòng tải lại phiên bản mới nhất trước khi thao tác.',
  IDEMPOTENCY_CONFLICT:
    'Yêu cầu trùng khóa giao dịch nhưng khác nội dung. Vui lòng tải lại trang và thao tác mới.',
  USERNAME_TAKEN: 'Tên đăng nhập này đã được sử dụng. Vui lòng chọn tên khác.',
  NAME_TAKEN: 'Tên này đã tồn tại trong hệ thống. Vui lòng chọn tên khác.',
  STORAGE_QUOTA_EXCEEDED: 'Xưởng đã vượt quá dung lượng lưu trữ ảnh cho phép.',
  UPLOAD_SCOPE_LIMIT_EXCEEDED: 'Đã vượt quá số lượng phiên tải ảnh cho phép.',
  UPLOAD_SCOPE_BUSY: 'Phiên tải ảnh đang được xử lý. Vui lòng thử lại sau giây lát.',

  // 413 & 415
  PAYLOAD_TOO_LARGE: 'Dung lượng tệp hoặc dữ liệu gửi lên vượt quá giới hạn cho phép.',
  UNSUPPORTED_MEDIA_TYPE: 'Định dạng dữ liệu hoặc tệp tải lên không được hỗ trợ.',

  // 422 Unprocessable Entity
  QUOTE_EXPIRED: 'Báo giá đã quá hạn chấp nhận và không thể chọn được nữa.',
  WORKSHOP_SUSPENDED: 'Xưởng gốm đang tạm ngừng hoạt động nên không thể thực hiện thao tác này.',
  DEADLINE_VIOLATION: 'Mốc thời hạn không hợp lệ so với quy định của đơn hàng.',
  INVALID_STATE: 'Trạng thái hiện tại của bản ghi không cho phép thực hiện thao tác này.',
  BIDDING_CLOSED: 'Yêu cầu báo giá đã đóng nhận giá.',
  NO_ELIGIBLE_WORKSHOP: 'Hiện chưa có xưởng gốm phù hợp để gửi yêu cầu báo giá này.',
  INSUFFICIENT_CAPACITY: 'Tổng số lượng phân bổ chưa đáp ứng đủ số lượng yêu cầu.',
  RESOURCE_IN_USE: 'Dữ liệu đang được sử dụng ở nơi khác nên không thể xóa hoặc thay đổi.',
  IMAGE_CONTEXT_MISMATCH: 'Ảnh đính kèm không khớp với ngữ cảnh đang lưu. Vui lòng tải lại ảnh.',
  UPLOAD_SCOPE_UNAVAILABLE: 'Phiên tải ảnh không khả dụng hoặc đã hết hạn. Vui lòng tạo phiên mới.',

  // 429 Too Many Requests
  RATE_LIMIT_EXCEEDED: 'Bạn thao tác quá nhanh. Vui lòng chờ một lát rồi thử lại.',

  // 500 & 503
  INTERNAL_SERVER_ERROR: 'Hệ thống gặp sự cố nội bộ. Vui lòng thử lại sau.',
  SECURITY_SERVICE_UNAVAILABLE:
    'Dịch vụ xác thực đang tạm thời gián đoạn. Vui lòng thử lại sau ít phút.',
  STORAGE_CAPACITY_LOW: 'Hệ thống lưu trữ đang đầy. Vui lòng liên hệ Ban quản lý.',
  IMAGE_PROCESSING_UNAVAILABLE:
    'Dịch vụ xử lý ảnh đang tạm thời gián đoạn. Vui lòng thử lại sau ít phút.',
} as const;

export type ApiErrorCode = keyof typeof API_ERROR_MESSAGES;

export const DEFAULT_ERROR_MESSAGE =
  'Đã có lỗi xảy ra. Vui lòng thử lại hoặc liên hệ Ban quản lý nếu sự cố tiếp diễn.';

export function getErrorMessage(
  code?: string | null,
  fallback: string = DEFAULT_ERROR_MESSAGE,
): string {
  if (!code) return fallback;
  const message = (API_ERROR_MESSAGES as Record<string, string | undefined>)[code];
  return message ?? fallback;
}

export function formatRateLimitMessage(retryAfterSeconds?: number | null): string {
  if (
    typeof retryAfterSeconds === 'number' &&
    Number.isFinite(retryAfterSeconds) &&
    retryAfterSeconds > 0
  ) {
    const rounded = Math.ceil(retryAfterSeconds);
    return `Bạn thao tác quá nhanh. Vui lòng thử lại sau ${rounded} giây.`;
  }
  return API_ERROR_MESSAGES.RATE_LIMIT_EXCEEDED;
}
