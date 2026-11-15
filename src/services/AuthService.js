const bcrypt = require('bcrypt');
const Account = require('../models/Account');

const ROLES = { librarian: 'Thủ thư', reader: 'Độc giả' };
const MIN_PASSWORD_LENGTH = 8;
const BCRYPT_ROUNDS = 10;
const LOGIN_ERROR = 'Mã số hoặc mật khẩu không đúng.';

// Hash giả để thời gian phản hồi không lộ việc mã số có tồn tại hay không.
const DUMMY_HASH = bcrypt.hashSync('khong-ton-tai', BCRYPT_ROUNDS);

class AuthError extends Error {}

const AuthService = {
  ROLES,
  MIN_PASSWORD_LENGTH,

  /** Trả về thông tin người dùng cho session, hoặc ném AuthError (thông báo chung, không lộ lý do). */
  async login(roleKey, code, password) {
    const role = ROLES[roleKey];
    const maSo = String(code || '').trim();
    if (!role || !maSo || !password) throw new AuthError(LOGIN_ERROR);

    const account = await Account.findByRoleAndCode(role, maSo);
    const ok = await bcrypt.compare(String(password), account ? account.mat_khau_hash : DUMMY_HASH);
    if (!account || !ok || account.trang_thai !== 'Hoạt động') throw new AuthError(LOGIN_ERROR);

    return AuthService.toSessionUser(account);
  },

  toSessionUser(account) {
    return {
      id: account.ma_tai_khoan,
      role: account.vai_tro,
      code: account.ma_so,
      name: account.ho_ten,
      mustChangePassword: account.phai_doi_mat_khau,
    };
  },

  /** Nạp lại người dùng từ DB mỗi request: tài khoản bị khóa thì mất quyền ngay. */
  async loadSessionUser(id) {
    const account = await Account.findById(id);
    if (!account || account.trang_thai !== 'Hoạt động') return null;
    return AuthService.toSessionUser(account);
  },

  /** Kiểm tra dữ liệu đổi mật khẩu; trả về danh sách lỗi (rỗng nếu hợp lệ). */
  validateNewPassword(currentPassword, newPassword, confirmPassword) {
    const errors = [];
    if (!currentPassword) errors.push('Vui lòng nhập mật khẩu hiện tại.');
    if (!newPassword || newPassword.length < MIN_PASSWORD_LENGTH) {
      errors.push(`Mật khẩu mới phải có ít nhất ${MIN_PASSWORD_LENGTH} ký tự.`);
    }
    if (newPassword && currentPassword && newPassword === currentPassword) {
      errors.push('Mật khẩu mới phải khác mật khẩu hiện tại.');
    }
    if (newPassword !== confirmPassword) errors.push('Xác nhận mật khẩu mới không khớp.');
    return errors;
  },

  async changePassword(accountId, currentPassword, newPassword, confirmPassword) {
    const errors = AuthService.validateNewPassword(currentPassword, newPassword, confirmPassword);
    if (errors.length) return { errors };

    const account = await Account.findById(accountId);
    if (!account || !(await bcrypt.compare(String(currentPassword), account.mat_khau_hash))) {
      return { errors: ['Mật khẩu hiện tại không đúng.'] };
    }
    await Account.updatePassword(accountId, await bcrypt.hash(newPassword, BCRYPT_ROUNDS), false);
    return { errors: [] };
  },
};

module.exports = { AuthService, AuthError };
