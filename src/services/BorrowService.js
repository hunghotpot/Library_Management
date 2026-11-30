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

  /** Điều kiện về độc giả: tài khoản còn hoạt động, rồi không có phiếu quá hạn. Dừng ở lỗi đầu tiên. */
  async function checkReader(client, reader) {
    if (!reader) return ['Độc giả không tồn tại.'];
    if (reader.trang_thai !== 'Hoạt động') return ['Tài khoản độc giả đã ngừng hoạt động.'];
    if (await Loan.hasOverdue(client, reader.ma_doc_gia, today())) {
      return ['Độc giả đang có phiếu mượn quá hạn chưa trả.'];
    }
    return [];
  }

  /**
   * Kiểm tra điều kiện mượn theo thứ tự: độc giả → hạn mức → sách; nhóm trước không đạt thì dừng.
   * `added`: các đầu sách mới đưa vào phiếu (mặc định là toàn bộ), chỉ nhóm này cần còn kho và không trùng.
   * `exceptLoanId`: phiếu đang xử lý, không tính vào hạn mức và trùng đầu sách.
   */
  async function checkEligibility(client, { reader, books, ids, added = ids, settings, exceptLoanId = null }) {
    const readerErrors = await checkReader(client, reader);
    if (readerErrors.length) return readerErrors;

    const current = await Loan.countActiveBooks(client, reader.ma_doc_gia, exceptLoanId);
    const max = settings.so_cuon_toi_da;
    if (current + ids.length > max) {
      return [`Tổng số cuốn đang mượn hoặc đang chờ (${current}) cộng số cuốn xin mượn (${ids.length}) vượt quá tối đa ${max} cuốn.`];
    }

    const errors = [];
    const found = new Map(books.map((b) => [b.ma_sach, b]));
    const holding = new Set(await Loan.activeBookIds(client, reader.ma_doc_gia, exceptLoanId));
    for (const id of added) {
      const book = found.get(id);
      if (!book) errors.push(`Sách mã ${id} không tồn tại.`);
      else if (book.trang_thai !== 'Đang lưu hành') errors.push(`Sách "${book.ten_sach}" đã ngừng lưu hành.`);
      else if (holding.has(id)) errors.push(`Sách "${book.ten_sach}" độc giả đang mượn hoặc chờ ở một phiếu khác.`);
      else if (book.so_luong_con < 1) errors.push(`Sách "${book.ten_sach}" đã hết trong kho.`);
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

    /** Thủ thư duyệt: kiểm tra lại điều kiện, trừ kho để giữ sách, chờ độc giả đến nhận. */
    async approve(loanId, librarianCode) {
      return withTransaction(async (client) => {
        const loan = await loadLoan(client, loanId);
        if (loan.trang_thai !== 'Chờ duyệt') throw new BusinessError('Chỉ duyệt được phiếu ở trạng thái Chờ duyệt.');
        const settings = await Setting.getAll(client);
        const ids = await Loan.bookIds(client, loanId);
        await lockAndCheck(client, loan.ma_doc_gia, ids, settings, loanId);
        await Book.adjustStock(client, ids, -1);
        await Loan.setApproved(client, loanId, { ma_thu_thu: librarianCode });
      });
    },

    /** Thủ thư giao sách: ngày mượn là ngày giao, hạn trả tính từ đây. Kho đã trừ khi duyệt. */
    async handOver(loanId, librarianCode) {
      return withTransaction(async (client) => {
        const loan = await loadLoan(client, loanId);
        if (loan.trang_thai !== 'Chờ nhận sách') throw new BusinessError('Chỉ giao sách cho phiếu ở trạng thái Chờ nhận sách.');
        const errors = await checkReader(client, await Reader.lockById(client, loan.ma_doc_gia));
        if (errors.length) throw new ValidationError(errors);
        const settings = await Setting.getAll(client);
        const ngayMuon = today();
        await Loan.setHandedOver(client, loanId, {
          ma_thu_thu: librarianCode, ngay_muon: ngayMuon, han_tra: addDays(ngayMuon, settings.so_ngay_muon),
        });
      });
    },

    /** Thủ thư sửa phiếu đang mượn lập nhầm sách: điều chỉnh kho, giữ nguyên ngày mượn và hạn trả. */
    async updateBooks(loanId, rawIds) {
      const ids = normalizeIds(rawIds);
      return withTransaction(async (client) => {
        const loan = await loadLoan(client, loanId);
        if (loan.trang_thai !== 'Đang mượn') throw new BusinessError('Chỉ sửa được phiếu ở trạng thái Đang mượn.');
        if (FineService.isOverdue(loan.trang_thai, loan.han_tra, today())) {
          throw new BusinessError('Phiếu đã quá hạn nên không sửa được sách. Hãy xác nhận trả để ghi nhận tiền phạt.');
        }
        const before = await Loan.bookIds(client, loanId);
        const added = ids.filter((id) => !before.includes(id));
        const removed = before.filter((id) => !ids.includes(id));
        if (!added.length && !removed.length) throw new ValidationError(['Bạn chưa thay đổi sách nào trong phiếu.']);

        const settings = await Setting.getAll(client);
        const reader = await Reader.lockById(client, loan.ma_doc_gia);
        const books = await Book.lockMany(client, [...before, ...added]);
        const errors = await checkEligibility(client, { reader, books, ids, added, settings, exceptLoanId: loanId });
        if (errors.length) throw new ValidationError(errors);

        await Book.adjustStock(client, removed, +1);
        await Book.adjustStock(client, added, -1);
        await Loan.deleteDetails(client, loanId);
        await Loan.insertDetails(client, loanId, ids);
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
     * Độc giả hủy phiếu của mình khi chưa nhận sách; thủ thư hủy thêm được phiếu Đang mượn chưa quá hạn.
     * Sách đã trừ kho thì được hoàn lại.
     */
    async cancel(loanId, actor) {
      return withTransaction(async (client) => {
        const loan = await loadLoan(client, loanId);
        const isReader = actor.role === 'Độc giả';
        if (isReader && loan.ma_doc_gia !== actor.code) throw new BusinessError('Phiếu mượn không tồn tại.');
        const unclaimed = ['Chờ duyệt', 'Chờ nhận sách'];
        const allowed = isReader ? unclaimed : [...unclaimed, 'Đang mượn'];
        if (!allowed.includes(loan.trang_thai)) {
          throw new BusinessError(`Không thể hủy phiếu ở trạng thái ${loan.trang_thai}.`);
        }
        if (FineService.isOverdue(loan.trang_thai, loan.han_tra, today())) {
          throw new BusinessError('Không thể hủy phiếu đã quá hạn. Hãy xác nhận trả để ghi nhận tiền phạt.');
        }
        if (loan.trang_thai !== 'Chờ duyệt') {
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

    /** Trả thiếu sách: đưa phiếu "Chờ xác nhận trả" về "Đang mượn"; kho và hạn trả giữ nguyên. */
    async revertReturn(loanId) {
      return withTransaction(async (client) => {
        const loan = await loadLoan(client, loanId);
        if (loan.trang_thai !== 'Chờ xác nhận trả') throw new BusinessError('Chỉ áp dụng cho phiếu Chờ xác nhận trả.');
        await Loan.setStatus(client, loanId, 'Đang mượn');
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
