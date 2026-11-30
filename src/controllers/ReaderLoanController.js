// D06 phiếu mượn của tôi: xem, hủy yêu cầu, gửi yêu cầu trả.
const Loan = require('../models/Loan');
const Setting = require('../models/Setting');
const BorrowService = require('../services/BorrowService');
const FineService = require('../services/FineService');
const db = require('../config/db');
const { listContext } = require('../utils/paging');
const { todayVN, diffDays } = require('../utils/date');
const { parseId, notFound, failRedirect } = require('../utils/http');

const BASE = '/reader/loans';

const ReaderLoanController = {
  async index(req, res) {
    const today = todayVN();
    // Luôn ép lọc theo chính độc giả đăng nhập: không đọc mã độc giả từ request
    const filters = { ma_doc_gia_exact: req.user.code, trang_thai: String(req.query.trang_thai || '') };
    const list = listContext(req, BASE, Loan.SORTABLE, 'ma_phieu_muon', 'desc');
    list.setTotal(await Loan.count(filters, today));
    const [rows, settings, summary] = await Promise.all([
      Loan.search(filters, today, list.orderSql, list.pageSize, list.offset),
      Setting.getAll(),
      Loan.readerSummary(req.user.code, today),
    ]);
    const nhacHan = Number(settings.so_ngay_nhac_han);
    // conLai: số ngày còn lại tới hạn; sapDenHan: phiếu đang mượn, chưa quá hạn, trong cửa sổ nhắc hạn (THAM_SO)
    const loans = FineService.decorate(rows, settings.muc_phat_moi_ngay, today).map((l) => {
      const conLai = l.trang_thai === 'Đang mượn' ? diffDays(today, l.han_tra) : null;
      return { ...l, conLai, sapDenHan: conLai !== null && conLai >= 0 && conLai <= nhacHan };
    });
    res.render('reader/loans', { title: 'Phiếu mượn của tôi', loans, list, filters, statuses: Loan.STATUSES, summary, nhacHan });
  },

  async show(req, res) {
    const id = parseId(req.params.id);
    const loan = id && (await Loan.findDetail(id));
    // Phiếu của người khác coi như không tồn tại
    if (!loan || loan.ma_doc_gia !== req.user.code) return notFound(res, 'phiếu mượn');
    const [books, settings, hasOverdue] = await Promise.all([
      Loan.detailBooks(id), Setting.getAll(), Loan.hasOverdue(db, req.user.code, todayVN()),
    ]);
    const today = todayVN();
    const [info] = FineService.decorate([loan], settings.muc_phat_moi_ngay, today);
    res.render('reader/loan-detail', {
      title: `Phiếu mượn #${id}`,
      loan: { ...info, ds_sach: books.map((b) => b.ten_sach).join('; ') },
      books, hasOverdue, borrowDays: settings.so_ngay_muon,
      conLai: loan.trang_thai === 'Đang mượn' ? diffDays(today, loan.han_tra) : null,
    });
  },

  async cancel(req, res) {
    try {
      await BorrowService.cancel(parseId(req.params.id), { role: 'Độc giả', code: req.user.code });
      req.flash('success', 'Đã hủy yêu cầu mượn.');
      res.redirect(BASE);
    } catch (err) { failRedirect(req, res, err, BASE); }
  },

  async requestReturn(req, res) {
    try {
      await BorrowService.requestReturn(parseId(req.params.id), req.user.code);
      req.flash('success', 'Đã gửi yêu cầu trả sách. Vui lòng mang sách đến thư viện để thủ thư xác nhận.');
      res.redirect(BASE);
    } catch (err) { failRedirect(req, res, err, BASE); }
  },
};

module.exports = ReaderLoanController;
