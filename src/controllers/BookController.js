const Book = require('../models/Book');
const Author = require('../models/Author');
const Category = require('../models/Category');
const BookService = require('../services/BookService');
const Setting = require('../models/Setting');
const FineService = require('../services/FineService');
const { todayVN } = require('../utils/date');
const { ValidationError } = require('../utils/errors');
const { listContext } = require('../utils/paging');
const { parseId, notFound, failRedirect } = require('../utils/http');

const BASE = '/librarian/books';
const FILTER_KEYS = ['ten', 'ma', 'isbn', 'tac_gia', 'the_loai', 'trang_thai'];

async function renderForm(res, status, { book, values, errors, action, heading }) {
  const [authors, categories] = await Promise.all([Author.all(), Category.all()]);
  res.status(status).render('librarian/books/form', {
    title: heading, heading, action, errors, values, book, authors, categories,
  });
}

const BookController = {
  async index(req, res) {
    const filters = {};
    for (const key of FILTER_KEYS) filters[key] = String(req.query[key] || '').trim();
    const list = listContext(req, BASE, Book.SORTABLE, 'ma_sach');
    list.setTotal(await Book.count(filters));
    const [books, categories] = await Promise.all([
      Book.list(filters, list.orderSql, list.pageSize, list.offset),
      Category.all(),
    ]);
    res.render('librarian/books/index', { title: 'Sách', books, categories, list, filters });
  },

  async show(req, res) {
    const id = parseId(req.params.id);
    const book = id && (await Book.findById(id));
    if (!book) return notFound(res, 'sách');
    const [rows, settings] = await Promise.all([Book.activeLoans(id), Setting.getAll()]);
    const loans = FineService.decorate(rows.map((l) => ({ ...l, so_cuon: 1 })), settings.muc_phat_moi_ngay, todayVN());
    res.render('librarian/books/show', {
      title: book.ten_sach, book, loans, borrowed: book.tong_so_luong - book.so_luong_con,
    });
  },

  /** JSON cho ô tìm sách khi lập phiếu trực tiếp. */
  async search(req, res) {
    const q = String(req.query.q || '').trim().slice(0, 100);
    res.json(q ? await Book.quickSearch(q) : []);
  },

  newForm(req, res) {
    return renderForm(res, 200, {
      book: null, values: { tong_so_luong: 1 }, errors: [], action: BASE, heading: 'Thêm sách',
    });
  },

  async create(req, res) {
    try {
      const id = await BookService.create(req.body);
      req.flash('success', 'Đã thêm sách.');
      res.redirect(`${BASE}/${id}`);
    } catch (err) {
      if (!(err instanceof ValidationError)) throw err;
      await renderForm(res, 400, {
        book: null, values: req.body, errors: err.errors, action: BASE, heading: 'Thêm sách',
      });
    }
  },

  async editForm(req, res) {
    const id = parseId(req.params.id);
    const book = id && (await Book.findById(id));
    if (!book) return notFound(res, 'sách');
    return renderForm(res, 200, {
      book, values: book, errors: [], action: `${BASE}/${id}`, heading: 'Sửa sách',
    });
  },

  async update(req, res) {
    const id = parseId(req.params.id);
    const book = id && (await Book.findById(id));
    if (!book) return notFound(res, 'sách');
    try {
      await BookService.update(id, req.body);
      req.flash('success', 'Đã cập nhật sách.');
      res.redirect(`${BASE}/${id}`);
    } catch (err) {
      if (!(err instanceof ValidationError)) return failRedirect(req, res, err, `${BASE}/${id}`);
      await renderForm(res, 400, {
        book, values: req.body, errors: err.errors, action: `${BASE}/${id}`, heading: 'Sửa sách',
      });
    }
  },

  async destroy(req, res) {
    const id = parseId(req.params.id);
    try {
      await BookService.discontinue(id);
      req.flash('success', 'Sách đã chuyển sang trạng thái Ngừng lưu hành.');
      res.redirect(BASE);
    } catch (err) { failRedirect(req, res, err, `${BASE}/${id}`); }
  },
};

module.exports = BookController;
