/** Dữ liệu nhập không hợp lệ: mang theo danh sách thông báo lỗi. */
class ValidationError extends Error {
  constructor(errors) {
    super(errors.join(' '));
    this.errors = errors;
  }
}

/** Vi phạm quy tắc nghiệp vụ (ví dụ: không xóa được vì còn dữ liệu liên quan). */
class BusinessError extends Error {}

/** Bọc handler async cho Express 4. */
const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

/** Escape ký tự đặc biệt của LIKE để tìm theo đúng nghĩa đen. */
const escapeLike = (s) => String(s).replace(/[\\%_]/g, '\\$&');

module.exports = { ValidationError, BusinessError, wrap, escapeLike };
