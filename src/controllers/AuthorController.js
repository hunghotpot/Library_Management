const Author = require('../models/Author');
const Book = require('../models/Book');
const CatalogService = require('../services/CatalogService');
const { listContext } = require('../utils/paging');
const { parseId, notFound, failRedirect } = require('../utils/http');

const SORTABLE = { ma_tac_gia: 't.ma_tac_gia', ho_ten: 't.ho_ten', so_sach: 'so_sach' };
const BASE = '/librarian/authors';

/** Chỉ cho quay về trang tác giả/thể loại (khi sửa từ trang chi tiết). */
const safeBack = (value, fallback) => (/^\/librarian\/(authors|categories)(\/\d+)?$/.test(String(value || '')) ? value : fallback);

const AuthorController = {
  async index(req, res) {
    const q = String(req.query.q || '').trim();
    const list = listContext(req, BASE, SORTABLE, 'ho_ten');
    list.setTotal(await Author.count(q));
    const authors = await Author.list(q, list.orderSql, list.pageSize, list.offset);
    res.render('librarian/authors/index', { title: 'Tác giả', authors, list, q });
  },

  async show(req, res) {
    const id = parseId(req.params.id);
    const author = id && (await Author.findById(id));
    if (!author) return notFound(res, 'tác giả');
    const books = await Book.byAuthor(id);
    res.render('librarian/authors/show', { title: author.ho_ten, author, books });
  },

  async create(req, res) {
    try {
      await CatalogService.createAuthor(req.body);
      req.flash('success', 'Đã thêm tác giả.');
      res.redirect(BASE);
    } catch (err) { failRedirect(req, res, err, BASE); }
  },

  async update(req, res) {
    try {
      await CatalogService.updateAuthor(parseId(req.params.id), req.body);
      req.flash('success', 'Đã cập nhật tác giả.');
      res.redirect(safeBack(req.body.back, BASE));
    } catch (err) { failRedirect(req, res, err, safeBack(req.body.back, BASE)); }
  },

  async destroy(req, res) {
    try {
      await CatalogService.deleteAuthor(parseId(req.params.id));
      req.flash('success', 'Đã xóa tác giả.');
      res.redirect(BASE);
    } catch (err) { failRedirect(req, res, err, `${BASE}/${parseId(req.params.id)}`); }
  },
};

module.exports = AuthorController;
