const bcrypt = require('bcrypt');
const Reader = require('../models/Reader');
const Account = require('../models/Account');
const { withTransaction } = require('../config/db');
const { ValidationError, BusinessError } = require('../utils/errors');

const BCRYPT_ROUNDS = 10;

/** Kiểm tra thông tin liên hệ (dùng chung cho thêm/sửa; độc giả tự sửa cũng dùng lại ở giai đoạn sau). */
function validateContact(input, errors) {
  const dia_chi = String(input.dia_chi || '').trim() || null;
  const email = String(input.email || '').trim() || null;
  const so_dien_thoai = String(input.so_dien_thoai || '').trim();
  if (dia_chi && dia_chi.length > 255) errors.push('Địa chỉ tối đa 255 ký tự.');
  if (email && (email.length > 100 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) errors.push('Email không hợp lệ.');
  if (!/^[0-9]{10}$/.test(so_dien_thoai)) errors.push('Số điện thoại phải gồm đúng 10 chữ số.');
  return { dia_chi, email, so_dien_thoai };
}

function validateHoTen(input, errors) {
  const ho_ten = String(input.ho_ten || '').trim().replace(/\s+/g, ' ');
  if (!ho_ten) errors.push('Vui lòng nhập họ tên.');
  else if (ho_ten.length > 100) errors.push('Họ tên tối đa 100 ký tự.');
  return ho_ten;
}

const ReaderService = {
  /** Thêm độc giả và tự cấp tài khoản (mật khẩu ban đầu = mã số, phải đổi ở lần đăng nhập đầu). */
  async create(input) {
    const errors = [];
    const ma_doc_gia = String(input.ma_doc_gia || '').trim();
    if (!/^[A-Za-z0-9]{1,20}$/.test(ma_doc_gia)) errors.push('Mã độc giả gồm chữ và số, tối đa 20 ký tự.');
    const ho_ten = validateHoTen(input, errors);
    const contact = validateContact(input, errors);
    if (errors.length) throw new ValidationError(errors);

    const hash = await bcrypt.hash(ma_doc_gia, BCRYPT_ROUNDS);
    await withTransaction(async (client) => {
      if (await Reader.findById(ma_doc_gia, client)) throw new ValidationError(['Mã độc giả đã tồn tại.']);
      await Reader.insert(client, { ma_doc_gia, ho_ten, ...contact });
      await Account.createForReader(client, ma_doc_gia, hash);
    });
    return ma_doc_gia;
  },

  /** Sửa thông tin; không sửa mã độc giả. */
  async update(code, input) {
    const errors = [];
    const ho_ten = validateHoTen(input, errors);
    const contact = validateContact(input, errors);
    if (errors.length) throw new ValidationError(errors);
    if (!(await Reader.update(code, { ho_ten, ...contact }))) throw new BusinessError('Độc giả không tồn tại.');
  },

  /** Độc giả tự sửa thông tin cá nhân: chỉ địa chỉ, email, số điện thoại. */
  async updateOwnContact(code, input) {
    const errors = [];
    const contact = validateContact(input, errors);
    if (errors.length) throw new ValidationError(errors);
    if (!(await Reader.updateContact(code, contact))) throw new BusinessError('Độc giả không tồn tại.');
  },

  /** Độc giả gửi yêu cầu xóa tài khoản; thủ thư xử lý sau. */
  async requestDeletion(code) {
    const reader = await Reader.findById(code);
    if (!reader || reader.trang_thai !== 'Hoạt động') throw new BusinessError('Độc giả không tồn tại.');
    await Reader.setDeleteRequest(code);
  },

  async resetPassword(code) {
    const reader = await Reader.findById(code);
    if (!reader) throw new BusinessError('Độc giả không tồn tại.');
    if (reader.trang_thai !== 'Hoạt động') throw new BusinessError('Không thể đặt lại mật khẩu cho độc giả đã ngừng hoạt động.');
    await Account.resetReaderPassword(code, await bcrypt.hash(code, BCRYPT_ROUNDS));
  },

  /** Ngừng hoạt động (tài khoản tự bị khóa vì đăng nhập kiểm tra trạng thái); giữ nguyên lịch sử mượn - trả. */
  async deactivate(code) {
    await withTransaction(async (client) => {
      const reader = await Reader.lockById(client, code);
      if (!reader) throw new BusinessError('Độc giả không tồn tại.');
      if (reader.trang_thai === 'Ngừng hoạt động') throw new BusinessError('Độc giả đã ngừng hoạt động.');
      if (await Reader.hasUnreturnedLoans(client, code)) {
        throw new BusinessError('Không thể ngừng hoạt động độc giả vì còn phiếu mượn chưa kết thúc.');
      }
      await Reader.deactivate(client, code);
    });
  },

  /** Mở lại tài khoản đã ngừng hoạt động; mật khẩu giữ nguyên. Tài khoản đã xóa thì phải cấp lại. */
  async reactivate(code) {
    await withTransaction(async (client) => {
      const reader = await Reader.lockById(client, code);
      if (!reader) throw new BusinessError('Độc giả không tồn tại.');
      if (reader.trang_thai === 'Hoạt động') throw new BusinessError('Độc giả đang hoạt động.');
      if (!(await Account.existsForReader(client, code))) {
        throw new BusinessError('Tài khoản đã bị xóa. Hãy dùng Cấp lại tài khoản.');
      }
      await Reader.reactivate(client, code);
    });
  },

  /** Xóa hẳn tài khoản đăng nhập; giữ hồ sơ (chuyển sang Ngừng hoạt động) và lịch sử mượn - trả. */
  async deleteAccount(code) {
    await withTransaction(async (client) => {
      if (!(await Reader.lockById(client, code))) throw new BusinessError('Độc giả không tồn tại.');
      if (!(await Account.existsForReader(client, code))) throw new BusinessError('Độc giả không có tài khoản để xóa.');
      if (await Reader.hasUnreturnedLoans(client, code)) {
        throw new BusinessError('Không thể xóa tài khoản vì độc giả còn phiếu mượn chưa kết thúc.');
      }
      await Account.deleteForReader(client, code);
      await Reader.deactivate(client, code);
    });
  },

  /** Cấp tài khoản mới cho hồ sơ đã bị xóa tài khoản: mật khẩu là mã số, phải đổi ở lần đăng nhập đầu. */
  async restoreAccount(code) {
    const hash = await bcrypt.hash(String(code), BCRYPT_ROUNDS);
    await withTransaction(async (client) => {
      if (!(await Reader.lockById(client, code))) throw new BusinessError('Độc giả không tồn tại.');
      if (await Account.existsForReader(client, code)) throw new BusinessError('Độc giả đã có tài khoản.');
      await Account.createForReader(client, code, hash);
      await Reader.reactivate(client, code);
    });
  },

  /** Xóa vĩnh viễn độc giả và tài khoản; chỉ khi chưa từng có phiếu mượn nào (để không mất lịch sử). */
  async purge(code) {
    await withTransaction(async (client) => {
      // Khóa dòng độc giả: lập phiếu cũng khóa dòng này nên không có phiếu chen vào giữa lúc kiểm tra và xóa
      if (!(await Reader.lockById(client, code))) throw new BusinessError('Độc giả không tồn tại.');
      if (await Reader.hasAnyLoan(client, code)) {
        throw new BusinessError('Không thể xóa vĩnh viễn vì độc giả đã có phiếu mượn trong lịch sử. Hãy dùng Ngừng hoạt động.');
      }
      await Account.deleteForReader(client, code);
      await Reader.remove(client, code);
    });
  },
};

module.exports = ReaderService;
