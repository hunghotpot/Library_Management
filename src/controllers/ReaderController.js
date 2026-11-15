const Reader = require('../models/Reader');
const Loan = require('../models/Loan');
const Setting = require('../models/Setting');
const db = require('../config/db');
const { todayVN } = require('../utils/date');
const FineService = require('../services/FineService');
const ReaderService = require('../services/ReaderService');
const { ValidationError } = require('../utils/errors');
const { listContext } = require('../utils/paging');
const { notFound, failRedirect } = require('../utils/http');

const BASE = '/librarian/readers';

const ReaderController = {
  async index(req, res) {
    const filters = {
      q: String(req.query.q || '').trim(),
      trang_thai: String(req.query.trang_thai || ''),
      yeu_cau_xoa: String(req.query.yeu_cau_xoa || ''),
    };
    const list = listContext(req, BASE, Reader.SORTABLE, 'ma_doc_gia');
    list.setTotal(await Reader.count(filters));
    const [readers, pendingDelete, total] = await Promise.all([
      Reader.list(filters, list.orderSql, list.pageSize, list.offset),
      Reader.count({ yeu_cau_xoa: '1' }),
      Reader.count({}),
    ]);
    res.render('librarian/readers/index', { title: 'Độc giả', readers, list, filters, pendingDelete: Number(pendingDelete), totalReaders: Number(total) });
  },

  async show(req, res) {
    const reader = await Reader.findById(req.params.code);
    if (!reader) return notFound(res, 'độc giả');
    const [rows, settings] = await Promise.all([Reader.loanHistory(reader.ma_doc_gia), Setting.getAll()]);
    const today = todayVN();
    const loans = FineService.decorate(rows, settings.muc_phat_moi_ngay, today);
    // Tóm tắt trạng thái mượn: quyết định "xóa được không / lập phiếu được không" nhìn thấy ngay, không cần đọc bảng
    const unreturned = loans.filter((l) => ['Chờ duyệt', 'Đang mượn', 'Chờ xác nhận trả'].includes(l.trang_thai));
    const overdue = loans.filter((l) => l.quaHan);
    const summary = {
      unreturned, overdue,
      fine: overdue.reduce((sum, l) => sum + Number(l.tienPhatTamTinh), 0),
    };
    res.render('librarian/readers/show', { title: reader.ho_ten, reader, loans, summary });
  },

  /** JSON cho ô tra độc giả khi lập phiếu: tên, trạng thái, số cuốn đang giữ/chờ và có quá hạn không. */
  async lookup(req, res) {
    const code = String(req.query.code || '').trim();
    const reader = /^[A-Za-z0-9]{1,20}$/.test(code) ? await Reader.findById(code) : null;
    if (!reader) return res.json({ found: false });
    const [settings, dangGiu, quaHan] = await Promise.all([
      Setting.getAll(), Loan.countActiveBooks(db, code), Loan.hasOverdue(db, code, todayVN()),
    ]);
    res.json({
      found: true, ma_doc_gia: reader.ma_doc_gia, ho_ten: reader.ho_ten, trang_thai: reader.trang_thai,
      dang_giu: dangGiu, toi_da: settings.so_cuon_toi_da, qua_han: quaHan,
    });
  },

  newForm(req, res) {
    res.render('librarian/readers/form', {
      title: 'Thêm độc giả', heading: 'Thêm độc giả', action: BASE, errors: [], values: {}, reader: null,
    });
  },

  async create(req, res) {
    try {
      const code = await ReaderService.create(req.body);
      req.flash('success', `Đã thêm độc giả. Mật khẩu ban đầu là mã số ${code}; độc giả phải đổi mật khẩu ở lần đăng nhập đầu tiên.`);
      res.redirect(`${BASE}/${code}`);
    } catch (err) {
      if (!(err instanceof ValidationError)) throw err;
      res.status(400).render('librarian/readers/form', {
        title: 'Thêm độc giả', heading: 'Thêm độc giả', action: BASE, errors: err.errors, values: req.body, reader: null,
      });
    }
  },

  async editForm(req, res) {
    const reader = await Reader.findById(req.params.code);
    if (!reader) return notFound(res, 'độc giả');
    res.render('librarian/readers/form', {
      title: 'Sửa độc giả', heading: 'Sửa độc giả', action: `${BASE}/${reader.ma_doc_gia}`,
      errors: [], values: reader, reader,
    });
  },

  async update(req, res) {
    const reader = await Reader.findById(req.params.code);
    if (!reader) return notFound(res, 'độc giả');
    try {
      await ReaderService.update(reader.ma_doc_gia, req.body);
      req.flash('success', 'Đã cập nhật thông tin độc giả.');
      res.redirect(`${BASE}/${reader.ma_doc_gia}`);
    } catch (err) {
      if (!(err instanceof ValidationError)) return failRedirect(req, res, err, `${BASE}/${reader.ma_doc_gia}`);
      res.status(400).render('librarian/readers/form', {
        title: 'Sửa độc giả', heading: 'Sửa độc giả', action: `${BASE}/${reader.ma_doc_gia}`,
        errors: err.errors, values: { ...req.body, ma_doc_gia: reader.ma_doc_gia }, reader,
      });
    }
  },

  async resetPassword(req, res) {
    const back = `${BASE}/${encodeURIComponent(req.params.code)}`;
    try {
      await ReaderService.resetPassword(req.params.code);
      req.flash('success', 'Đã đặt lại mật khẩu về mã số; độc giả phải đổi mật khẩu khi đăng nhập.');
      res.redirect(back);
    } catch (err) { failRedirect(req, res, err, back); }
  },

  async destroy(req, res) {
    const back = `${BASE}/${encodeURIComponent(req.params.code)}`;
    try {
      await ReaderService.deactivate(req.params.code);
      req.flash('success', 'Độc giả đã chuyển sang Ngừng hoạt động và tài khoản đã bị khóa.');
      res.redirect(back);
    } catch (err) { failRedirect(req, res, err, back); }
  },
};

module.exports = ReaderController;
