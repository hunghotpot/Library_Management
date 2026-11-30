// Phía độc giả: D02 tra cứu sách, D03 chi tiết sách, D04 tra cứu tác giả/thể loại, D07 thông tin cá nhân.
const Book = require('../models/Book');
const Author = require('../models/Author');
const Category = require('../models/Category');
const Reader = require('../models/Reader');
const Loan = require('../models/Loan');
const Setting = require('../models/Setting');
const db = require('../config/db');
const ReaderService = require('../services/ReaderService');
const { ValidationError } = require('../utils/errors');
const { listContext } = require('../utils/paging');
const { parseId, notFound, failRedirect } = require('../utils/http');
const { todayVN } = require('../utils/date');

const BOOK_SORT = { ten_sach: Book.SORTABLE.ten_sach, tac_gia: Book.SORTABLE.tac_gia, the_loai: Book.SORTABLE.the_loai };
const AUTHOR_SORT = { ho_ten: 't.ho_ten', so_sach: 'so_sach' };
const CATEGORY_SORT = { ten_the_loai: 'l.ten_the_loai', so_sach: 'so_sach' };
const inCart = (req, id) => (req.session.cart || []).includes(id);

/** Tình trạng mượn của độc giả đang đăng nhập: quá hạn, số cuốn đang giữ, hạn mức còn lại (tính cả giỏ). */
async function borrowState(req) {
  const cart = req.session.cart || [];
  const [settings, current, hasOverdue, held] = await Promise.all([
    Setting.getAll(), Loan.countActiveBooks(db, req.user.code), Loan.hasOverdue(db, req.user.code, todayVN()),
    Loan.activeBookIds(db, req.user.code),
  ]);
  const max = Number(settings.so_cuon_toi_da);
  const remaining = Math.max(0, max - Number(current) - cart.length);
  return { hasOverdue, current: Number(current), max, remaining, held, blocked: hasOverdue || remaining === 0 };
}

const PortalController = {
  // ---- D02 ----
  async books(req, res) {
    const filters = {};
    for (const key of ['ten', 'tac_gia', 'isbn', 'the_loai']) filters[key] = String(req.query[key] || '').trim();
    const searchFilters = { ...filters, trang_thai: 'Đang lưu hành' }; // độc giả chỉ thấy sách đang lưu hành
    const list = listContext(req, '/reader/books', BOOK_SORT, 'ten_sach');
    list.setTotal(await Book.count(searchFilters));
    const [books, categories] = await Promise.all([
      Book.list(searchFilters, list.orderSql, list.pageSize, list.offset),
      Category.all(),
    ]);
    const cart = req.session.cart || [];
    // Hạn mức và tình trạng bị chặn: hiện ngay khi duyệt sách để giỏ không gây bất ngờ
    const borrow = req.user ? await borrowState(req) : null; // khách không có hạn mức
    res.render('reader/books', { title: 'Tra cứu sách', books, categories, list, filters, cart, borrow });
  },

  // ---- D03 ----
  async bookDetail(req, res) {
    const id = parseId(req.params.id);
    const book = id && (await Book.findById(id));
    if (!book || book.trang_thai !== 'Đang lưu hành') return notFound(res, 'sách');
    res.render('reader/book-detail', { title: book.ten_sach, book, inCart: inCart(req, id), borrow: req.user ? await borrowState(req) : null });
  },

  // ---- D04 ----
  async authors(req, res) {
    const q = String(req.query.q || '').trim();
    const list = listContext(req, '/reader/authors', AUTHOR_SORT, 'ho_ten');
    list.setTotal(await Author.count(q));
    const items = await Author.list(q, list.orderSql, list.pageSize, list.offset, true);
    res.render('reader/catalog-list', {
      title: 'Tra cứu tác giả', kind: 'authors', q, list,
      items: items.map((a) => ({ id: a.ma_tac_gia, name: a.ho_ten, description: '', so_sach: a.so_sach })),
    });
  },

  async categories(req, res) {
    const q = String(req.query.q || '').trim();
    const list = listContext(req, '/reader/categories', CATEGORY_SORT, 'ten_the_loai');
    list.setTotal(await Category.count(q));
    const items = await Category.list(q, list.orderSql, list.pageSize, list.offset, true);
    res.render('reader/catalog-list', {
      title: 'Tra cứu thể loại', kind: 'categories', q, list,
      items: items.map((c) => ({ id: c.ma_the_loai, name: c.ten_the_loai, description: c.mo_ta || '', so_sach: c.so_sach })),
    });
  },

  async authorDetail(req, res) {
    const id = parseId(req.params.id);
    const author = id && (await Author.findById(id));
    if (!author) return notFound(res, 'tác giả');
    const books = await Book.byAuthor(id, true);
    res.render('reader/catalog-show', {
      title: author.ho_ten, heading: author.ho_ten, description: '', backUrl: '/reader/authors', backLabel: 'Danh sách tác giả',
      books: books.map((b) => ({ ...b, ten_tac_gia: author.ho_ten })),
    });
  },

  async categoryDetail(req, res) {
    const id = parseId(req.params.id);
    const category = id && (await Category.findById(id));
    if (!category) return notFound(res, 'thể loại');
    res.render('reader/catalog-show', {
      title: category.ten_the_loai, heading: category.ten_the_loai, description: category.mo_ta || '',
      backUrl: '/reader/categories', backLabel: 'Danh sách thể loại', books: await Book.byCategory(id, true),
    });
  },

  // ---- D07 ----
  async profile(req, res) {
    const reader = await Reader.findById(req.user.code);
    res.render('reader/profile', {
      title: 'Thông tin cá nhân', reader, values: reader, errors: [], fieldErrors: {},
      heldBooks: Number(await Loan.countActiveBooks(db, req.user.code)),
    });
  },

  async updateProfile(req, res) {
    try {
      // Chỉ nhận địa chỉ, email, số điện thoại; các trường khác trong body bị bỏ qua
      await ReaderService.updateOwnContact(req.user.code, req.body);
      req.flash('success', 'Đã cập nhật thông tin cá nhân.');
      res.redirect('/reader/profile');
    } catch (err) {
      if (!(err instanceof ValidationError)) return failRedirect(req, res, err, '/reader/profile');
      const reader = await Reader.findById(req.user.code);
      // Gán lỗi về từng ô để báo ngay cạnh ô nhập (thông điệp bắt đầu bằng tên trường)
      const fieldErrors = {};
      for (const e of err.errors) {
        const key = e.startsWith('Địa chỉ') ? 'dia_chi' : e.startsWith('Email') ? 'email' : e.startsWith('Số điện thoại') ? 'so_dien_thoai' : null;
        if (key) fieldErrors[key] = e;
      }
      res.status(400).render('reader/profile', {
        title: 'Thông tin cá nhân', reader, values: { ...reader, ...req.body }, errors: err.errors, fieldErrors,
        heldBooks: Number(await Loan.countActiveBooks(db, req.user.code)),
      });
    }
  },

  async requestDeletion(req, res) {
    try {
      await ReaderService.requestDeletion(req.user.code);
      req.flash('success', 'Đã gửi yêu cầu xóa tài khoản. Thủ thư sẽ xử lý yêu cầu của bạn.');
      res.redirect('/reader/profile');
    } catch (err) { failRedirect(req, res, err, '/reader/profile'); }
  },
};

module.exports = PortalController;
