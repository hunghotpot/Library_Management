// Phiếu mượn phía thủ thư: T12 danh sách, T13 chi tiết, T14 lập phiếu trực tiếp.
const Loan = require('../models/Loan');
const Book = require('../models/Book');
const Reader = require('../models/Reader');
const db = require('../config/db');
const Setting = require('../models/Setting');
const BorrowService = require('../services/BorrowService');
const FineService = require('../services/FineService');
const { ValidationError } = require('../utils/errors');
const { listContext } = require('../utils/paging');
const { todayVN, isValidDate, diffDays } = require('../utils/date');
const { parseId, notFound, failRedirect } = require('../utils/http');

const BASE = '/librarian/loans';
const FILTER_KEYS = ['ma_phieu', 'doc_gia', 'ma_sach', 'trang_thai', 'tu_ngay', 'den_ngay'];
const ADVANCED_KEYS = ['ma_phieu', 'ma_sach', 'tu_ngay', 'den_ngay'];
const bookCodes = (body) => [].concat(body.ma_sach || []).map((v) => String(v).trim()).filter(Boolean);

async function renderNewForm(res, status, { values, errors }) {
  const settings = await Setting.getAll();
  // Sách đã chọn (dựng lại khi form báo lỗi); mã lạ vẫn giữ để người dùng thấy và bỏ đi
  const chosen = [];
  for (const code of values.ma_sach) {
    const book = /^\d{1,9}$/.test(code) ? await Book.findById(parseInt(code, 10)) : null;
    chosen.push({ ma_sach: code, ten_sach: book ? book.ten_sach : `Mã ${code} (không tồn tại)` });
  }
  res.status(status).render('librarian/loans/new', {
    title: 'Lập phiếu mượn trực tiếp', values, errors, chosen, maxBooks: settings.so_cuon_toi_da,
  });
}

/** Trang sửa sách của phiếu đang mượn; ids là danh sách đang chọn (giữ lại khi form báo lỗi). */
async function renderEditForm(res, status, loan, ids, errors) {
  const settings = await Setting.getAll();
  const chosen = [];
  for (const code of ids) {
    const book = /^\d{1,9}$/.test(code) ? await Book.findById(parseInt(code, 10)) : null;
    chosen.push({ ma_sach: code, ten_sach: book ? book.ten_sach : `Mã ${code} (không tồn tại)` });
  }
  res.status(status).render('librarian/loans/edit', {
    title: `Sửa phiếu mượn #${loan.ma_phieu_muon}`, loan, errors, chosen, maxBooks: settings.so_cuon_toi_da,
  });
}

/** Phiếu sửa được: đang mượn và chưa quá hạn. */
const editable = (loan) => loan.trang_thai === 'Đang mượn' && !FineService.isOverdue(loan.trang_thai, loan.han_tra, todayVN());

const LoanController = {
  async index(req, res) {
    const filters = {};
    for (const key of FILTER_KEYS) filters[key] = String(req.query[key] || '').trim();
    if (!isValidDate(filters.tu_ngay)) filters.tu_ngay = '';
    if (!isValidDate(filters.den_ngay)) filters.den_ngay = '';

    const today = todayVN();
    // Cột "Trạng thái" sắp theo mức ưu tiên xử lý (quá hạn trước); mặc định là hàng đợi cần làm ngay
    const sortable = { ...Loan.SORTABLE, trang_thai: Loan.priorityOrderSql(today) };
    const list = listContext(req, BASE, sortable, 'trang_thai');
    list.setTotal(await Loan.count(filters, today));
    const [rows, settings, counts] = await Promise.all([
      Loan.search(filters, today, list.orderSql, list.pageSize, list.offset),
      Setting.getAll(),
      Loan.queueCounts(today),
    ]);
    const loans = FineService.decorate(rows, settings.muc_phat_moi_ngay, today).map((l) => ({
      ...l,
      conLai: l.trang_thai === 'Đang mượn' && l.han_tra ? diffDays(today, l.han_tra) : null,
    }));
    const advancedOpen = ADVANCED_KEYS.some((key) => filters[key]);
    // Mô tả các bộ lọc đang áp dụng để trạng thái rỗng nói rõ vì sao không có kết quả
    const filterLabels = {
      trang_thai: 'Trạng thái', doc_gia: 'Độc giả', ma_phieu: 'Mã phiếu', ma_sach: 'Mã sách',
      tu_ngay: 'Ngày mượn từ', den_ngay: 'Đến ngày',
    };
    const activeFilters = FILTER_KEYS.filter((key) => filters[key]).map((key) => ({
      label: filterLabels[key],
      value: key.endsWith('_ngay') ? filters[key].split('-').reverse().join('/') : filters[key],
    }));
    res.render('librarian/loans/index', {
      title: 'Phiếu mượn', loans, list, filters, counts, advancedOpen, activeFilters, statuses: Loan.STATUSES,
      nhacHan: Number(settings.so_ngay_nhac_han),
    });
  },

  async show(req, res) {
    const id = parseId(req.params.id);
    const loan = id && (await Loan.findDetail(id));
    if (!loan) return notFound(res, 'phiếu mượn');
    const [books, settings] = await Promise.all([Loan.detailBooks(id), Setting.getAll()]);
    const [info] = FineService.decorate([loan], settings.muc_phat_moi_ngay, todayVN());
    // Phạt dự kiến nếu xác nhận trả hôm nay (chỉ phiếu chưa trả)
    const returnFine = FineService.HELD_STATUSES.includes(loan.trang_thai) ? info.tienPhatTamTinh : 0;
    const today = todayVN();
    const conLai = loan.han_tra ? diffDays(today, loan.han_tra) : null;
    const next = await Loan.nextInQueue(today, id);
    // Lý do chưa giao được sách (máy chủ vẫn kiểm tra lại khi bấm)
    let handOverBlock = '';
    if (loan.trang_thai === 'Chờ nhận sách') {
      const reader = await Reader.findById(loan.ma_doc_gia);
      if (reader.trang_thai !== 'Hoạt động') handOverBlock = 'Tài khoản độc giả đã ngừng hoạt động.';
      else if (await Loan.hasOverdue(db, loan.ma_doc_gia, today)) handOverBlock = 'Độc giả đang có phiếu mượn quá hạn chưa trả.';
    }
    res.render('librarian/loans/show', {
      title: `Phiếu mượn #${id}`, loan: info, books, returnFine, conLai, next, borrowDays: settings.so_ngay_muon,
      handOverBlock, canEdit: editable(loan),
      nhacHan: Number(settings.so_ngay_nhac_han),
    });
  },

  newForm(req, res) {
    return renderNewForm(res, 200, { values: { ma_doc_gia: String(req.query.doc_gia || ''), ma_sach: [] }, errors: [] });
  },

  async createDirect(req, res) {
    const values = { ma_doc_gia: String(req.body.ma_doc_gia || '').trim(), ma_sach: bookCodes(req.body) };
    try {
      if (!values.ma_doc_gia) throw new ValidationError(['Vui lòng nhập mã độc giả.']);
      const id = await BorrowService.createDirect(values.ma_doc_gia, values.ma_sach, req.user.code);
      req.flash('success', 'Đã lập phiếu mượn. Vui lòng bàn giao sách cho độc giả.');
      res.redirect(`${BASE}/${id}`);
    } catch (err) {
      if (!(err instanceof ValidationError)) throw err;
      await renderNewForm(res, 400, { values, errors: err.errors });
    }
  },

  async approve(req, res) {
    const id = parseId(req.params.id);
    try {
      await BorrowService.approve(id, req.user.code);
      req.flash('success', 'Đã duyệt; sách được giữ lại chờ độc giả đến nhận.');
      res.redirect(`${BASE}/${id}`);
    } catch (err) { failRedirect(req, res, err, `${BASE}/${id}`); }
  },

  async handOver(req, res) {
    const id = parseId(req.params.id);
    try {
      await BorrowService.handOver(id, req.user.code);
      req.flash('success', 'Đã giao sách; hạn trả được tính từ hôm nay.');
      res.redirect(`${BASE}/${id}`);
    } catch (err) { failRedirect(req, res, err, `${BASE}/${id}`); }
  },

  async revertReturn(req, res) {
    const id = parseId(req.params.id);
    try {
      await BorrowService.revertReturn(id);
      req.flash('success', 'Đã đưa phiếu về trạng thái Đang mượn; kho và hạn trả không đổi.');
      res.redirect(`${BASE}/${id}`);
    } catch (err) { failRedirect(req, res, err, `${BASE}/${id}`); }
  },

  async editForm(req, res) {
    const id = parseId(req.params.id);
    const loan = id && (await Loan.findDetail(id));
    if (!loan) return notFound(res, 'phiếu mượn');
    if (!editable(loan)) {
      req.flash('error', 'Chỉ sửa được sách của phiếu đang mượn và chưa quá hạn.');
      return res.redirect(`${BASE}/${id}`);
    }
    const books = await Loan.detailBooks(id);
    return renderEditForm(res, 200, loan, books.map((b) => String(b.ma_sach)), []);
  },

  async updateBooks(req, res) {
    const id = parseId(req.params.id);
    const ids = bookCodes(req.body);
    try {
      await BorrowService.updateBooks(id, ids);
      req.flash('success', 'Đã cập nhật sách trong phiếu; kho đã được điều chỉnh.');
      res.redirect(`${BASE}/${id}`);
    } catch (err) {
      const loan = err instanceof ValidationError && id && (await Loan.findDetail(id));
      if (!loan) return failRedirect(req, res, err, `${BASE}/${id}`);
      return renderEditForm(res, 400, loan, ids, err.errors);
    }
  },

  async reject(req, res) {
    const id = parseId(req.params.id);
    try {
      await BorrowService.reject(id, req.user.code, req.body.ly_do_tu_choi);
      req.flash('success', 'Đã từ chối phiếu mượn.');
      res.redirect(`${BASE}/${id}`);
    } catch (err) { failRedirect(req, res, err, `${BASE}/${id}`); }
  },

  async confirmReturn(req, res) {
    const id = parseId(req.params.id);
    try {
      const { tienPhat, soNgayTre, soCuon } = await BorrowService.confirmReturn(id);
      const fine = tienPhat > 0
        ? `Trả trễ ${soNgayTre} ngày, tiền phạt ${res.locals.money(tienPhat)} đã được ghi nhận; thu tiền ngoài hệ thống.`
        : 'Trả đúng hạn, không có tiền phạt.';
      req.flash('success', `Đã trả ${soCuon} cuốn của phiếu #${id}; kho đã được cộng lại. ${fine}`);
      res.redirect(`${BASE}/${id}`);
    } catch (err) { failRedirect(req, res, err, `${BASE}/${id}`); }
  },

  async cancel(req, res) {
    const id = parseId(req.params.id);
    try {
      await BorrowService.cancel(id, { role: 'Thủ thư', code: req.user.code });
      req.flash('success', 'Đã hủy phiếu mượn.');
      res.redirect(`${BASE}/${id}`);
    } catch (err) { failRedirect(req, res, err, `${BASE}/${id}`); }
  },
};

module.exports = LoanController;
