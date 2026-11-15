// Nghiệp vụ mượn/trả. Mọi thay đổi trạng thái phiếu và số lượng sách nằm trong MỘT transaction.
// Các phụ thuộc (DB, model, ngày hiện tại) được tiêm vào để kiểm thử không cần DB thật.
const { ValidationError, BusinessError } = require('../utils/errors');
const { addDays } = require('../utils/date');
const FineService = require('./FineService');

function createBorrowService(deps) {
  const { withTransaction, Loan, Book, Reader, Setting, today } = deps;

  /** Chuẩn hóa danh sách mã sách: số nguyên, không trùng (mỗi đầu sách 1 cuốn), không rỗng. */
  function normalizeIds(raw) {
    const list = (Array.isArray(raw) ? raw : [raw]).filter((v) => v !== undefined && v !== null && v !== '');
    const errors = [];
    const ids = [];
    for (const value of list) {
      if (!/^\d{1,9}$/.test(String(value).trim())) errors.push(`Mã sách "${value}" không hợp lệ.`);
      else ids.push(parseInt(value, 10));
    }
    if (new Set(ids).size !== ids.length) errors.push('Mỗi đầu sách chỉ được mượn 1 cuốn trong một phiếu.');
    if (!errors.length && ids.length === 0) errors.push('Vui lòng chọn ít nhất một cuốn sách.');
    if (errors.length) throw new ValidationError(errors);
    return ids;
  }

  /** Kiểm tra toàn bộ điều kiện mượn; trả về danh sách lỗi (rỗng nếu hợp lệ). */
  async function checkEligibility(client, { reader, books, ids, settings, exceptLoanId = null }) {
    const errors = [];
    if (!reader) return ['Độc giả không tồn tại.'];
    if (reader.trang_thai !== 'Hoạt động') errors.push('Tài khoản độc giả đã ngừng hoạt động.');

    const found = new Map(books.map((b) => [b.ma_sach, b]));
    for (const id of ids) {
      const book = found.get(id);
      if (!book) errors.push(`Sách mã ${id} không tồn tại.`);
      else if (book.trang_thai !== 'Đang lưu hành') errors.push(`Sách "${book.ten_sach}" đã ngừng lưu hành.`);
      else if (book.so_luong_con < 1) errors.push(`Sách "${book.ten_sach}" đã hết trong kho.`);
    }

    if (await Loan.hasOverdue(client, reader.ma_doc_gia, today())) {
      errors.push('Độc giả đang có phiếu mượn quá hạn chưa trả.');
    }

    const current = await Loan.countActiveBooks(client, reader.ma_doc_gia, exceptLoanId);
    const max = settings.so_cuon_toi_da;
    if (current + ids.length > max) {
      errors.push(
        `Tổng số cuốn đang mượn hoặc chờ duyệt (${current}) cộng số cuốn xin mượn (${ids.length}) vượt quá tối đa ${max} cuốn.`
      );
    }
    return errors;
  }

  /** Khóa độc giả + sách rồi kiểm tra điều kiện; ném ValidationError nếu không đạt. */
  async function lockAndCheck(client, readerCode, ids, settings, exceptLoanId = null) {
    const reader = await Reader.lockById(client, readerCode);
    const books = await Book.lockMany(client, ids);
    const errors = await checkEligibility(client, { reader, books, ids, settings, exceptLoanId });
    if (errors.length) throw new ValidationError(errors);
  }

  async function loadLoan(client, id) {
    const loan = await Loan.lockById(client, id);
    if (!loan) throw new BusinessError('Phiếu mượn không tồn tại.');
    return loan;
  }

  return {
    normalizeIds,
    checkEligibility,

    /** Độc giả gửi yêu cầu mượn: tạo phiếu "Chờ duyệt", CHƯA trừ kho. */
    async createRequest(readerCode, rawIds) {
      const ids = normalizeIds(rawIds);
      return withTransaction(async (client) => {
        const settings = await Setting.getAll(client);
        await lockAndCheck(client, readerCode, ids, settings);
        const id = await Loan.insert(client, { ma_doc_gia: readerCode, trang_thai: 'Chờ duyệt', ngay_tao: today() });
        await Loan.insertDetails(client, id, ids);
        return id;
      });
    },

    /** Thủ thư duyệt: kiểm tra lại điều kiện, trừ kho, đặt ngày mượn/hạn trả. */
    async approve(loanId, librarianCode) {
      return withTransaction(async (client) => {
        const loan = await loadLoan(client, loanId);
        if (loan.trang_thai !== 'Chờ duyệt') throw new BusinessError('Chỉ duyệt được phiếu ở trạng thái Chờ duyệt.');
        const settings = await Setting.getAll(client);
        const ids = await Loan.bookIds(client, loanId);
        await lockAndCheck(client, loan.ma_doc_gia, ids, settings, loanId);
        await Book.adjustStock(client, ids, -1);
        const ngayMuon = today();
        await Loan.setApproved(client, loanId, {
          ma_thu_thu: librarianCode, ngay_muon: ngayMuon, han_tra: addDays(ngayMuon, settings.so_ngay_muon),
        });
      });
    },

    async reject(loanId, librarianCode, rawReason) {
      const reason = String(rawReason || '').trim();
      if (!reason) throw new ValidationError(['Vui lòng nhập lý do từ chối.']);
      if (reason.length > 255) throw new ValidationError(['Lý do từ chối tối đa 255 ký tự.']);
      return withTransaction(async (client) => {
        const loan = await loadLoan(client, loanId);
        if (loan.trang_thai !== 'Chờ duyệt') throw new BusinessError('Chỉ từ chối được phiếu ở trạng thái Chờ duyệt.');
        await Loan.setRejected(client, loanId, librarianCode, reason);
      });
    },

    /** Thủ thư lập phiếu trực tiếp: bỏ qua bước chờ duyệt, trạng thái "Đang mượn", trừ kho ngay. */
    async createDirect(readerCode, rawIds, librarianCode) {
      const ids = normalizeIds(rawIds);
      return withTransaction(async (client) => {
        const settings = await Setting.getAll(client);
        await lockAndCheck(client, readerCode, ids, settings);
        const ngayMuon = today();
        const id = await Loan.insert(client, {
          ma_doc_gia: readerCode, ma_thu_thu: librarianCode, trang_thai: 'Đang mượn',
          ngay_tao: ngayMuon, ngay_muon: ngayMuon, han_tra: addDays(ngayMuon, settings.so_ngay_muon),
        });
        await Loan.insertDetails(client, id, ids);
        await Book.adjustStock(client, ids, -1);
        return id;
      });
    },

    /**
     * Hủy phiếu. actor = { role: 'Độc giả'|'Thủ thư', code }.
     * Độc giả chỉ hủy phiếu của mình khi còn Chờ duyệt; thủ thư hủy được Chờ duyệt và Đang mượn (hoàn kho).
     */
    async cancel(loanId, actor) {
      return withTransaction(async (client) => {
        const loan = await loadLoan(client, loanId);
        const isReader = actor.role === 'Độc giả';
        if (isReader && loan.ma_doc_gia !== actor.code) throw new BusinessError('Phiếu mượn không tồn tại.');
        const allowed = isReader ? ['Chờ duyệt'] : ['Chờ duyệt', 'Đang mượn'];
        if (!allowed.includes(loan.trang_thai)) {
          throw new BusinessError(`Không thể hủy phiếu ở trạng thái ${loan.trang_thai}.`);
        }
        if (loan.trang_thai === 'Đang mượn') {
          const ids = await Loan.bookIds(client, loanId);
          await Book.lockMany(client, ids);
          await Book.adjustStock(client, ids, +1);
        }
        await Loan.setStatus(client, loanId, 'Đã hủy');
      });
    },

    /** Độc giả gửi yêu cầu trả (cả phiếu): chuyển "Chờ xác nhận trả", chưa cộng kho. */
    async requestReturn(loanId, readerCode) {
      return withTransaction(async (client) => {
        const loan = await loadLoan(client, loanId);
        if (loan.ma_doc_gia !== readerCode) throw new BusinessError('Phiếu mượn không tồn tại.');
        if (loan.trang_thai !== 'Đang mượn') throw new BusinessError('Chỉ gửi yêu cầu trả cho phiếu đang mượn.');
        await Loan.setStatus(client, loanId, 'Chờ xác nhận trả');
      });
    },

    /** Thủ thư xác nhận đã nhận đủ sách: ghi ngày trả, cộng kho, tính phạt. */
    async confirmReturn(loanId) {
      return withTransaction(async (client) => {
        const loan = await loadLoan(client, loanId);
        if (!FineService.HELD_STATUSES.includes(loan.trang_thai)) {
          throw new BusinessError('Chỉ xác nhận trả cho phiếu Đang mượn hoặc Chờ xác nhận trả.');
        }
        const settings = await Setting.getAll(client);
        const ids = await Loan.bookIds(client, loanId);
        await Book.lockMany(client, ids);
        await Book.adjustStock(client, ids, +1);
        const ngayTra = today();
        const input = { hanTra: loan.han_tra, ngayTra, soCuon: ids.length, mucPhat: settings.muc_phat_moi_ngay };
        const tienPhat = FineService.calculateFine(input);
        await Loan.setReturned(client, loanId, { ngay_tra: ngayTra, tien_phat: tienPhat });
        return { tienPhat, soNgayTre: FineService.daysLate(loan.han_tra, ngayTra), soCuon: ids.length };
      });
    },
  };
}

const defaultService = createBorrowService({
  withTransaction: require('../config/db').withTransaction,
  Loan: require('../models/Loan'),
  Book: require('../models/Book'),
  Reader: require('../models/Reader'),
  Setting: require('../models/Setting'),
  today: require('../utils/date').todayVN,
});

module.exports = defaultService;
module.exports.createBorrowService = createBorrowService;
