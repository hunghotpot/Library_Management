const { ValidationError, BusinessError } = require('./errors');

/** Đọc mã số nguyên từ tham số URL; trả về null nếu không hợp lệ. */
function parseId(value) {
  return /^\d{1,9}$/.test(String(value)) ? parseInt(value, 10) : null;
}

/** Render trang lỗi 404 dùng chung. */
function notFound(res, what = 'dữ liệu') {
  return res.status(404).render('error', { title: 'Không tìm thấy', code: 404, message: `Không tìm thấy ${what} yêu cầu.` });
}

/**
 * Với thao tác dạng "bấm nút rồi quay lại": lỗi nghiệp vụ/dữ liệu -> flash lỗi + chuyển hướng;
 * lỗi khác ném tiếp để trả về 500.
 */
function failRedirect(req, res, err, backUrl) {
  if (err instanceof ValidationError) req.flash('error', err.errors.join(' '));
  else if (err instanceof BusinessError) req.flash('error', err.message);
  else throw err;
  return res.redirect(backUrl);
}

module.exports = { parseId, notFound, failRedirect };
