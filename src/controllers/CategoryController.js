const Category = require('../models/Category');
const Book = require('../models/Book');
const CatalogService = require('../services/CatalogService');
const { listContext } = require('../utils/paging');
const { parseId, notFound, failRedirect } = require('../utils/http');

const SORTABLE = { ma_the_loai: 'l.ma_the_loai', ten_the_loai: 'l.ten_the_loai', so_sach: 'so_sach' };
const BASE = '/librarian/categories';

/** Chỉ cho quay về trang tác giả/thể loại (khi sửa từ trang chi tiết). */
const safeBack = (value, fallback) => (/^\/librarian\/(authors|categories)(\/\d+)?$/.test(String(value || '')) ? value : fallback);

const CategoryController = {
  async index(req, res) {
    const q = String(req.query.q || '').trim();
    const list = listContext(req, BASE, SORTABLE, 'ten_the_loai');
    list.setTotal(await Category.count(q));
    const categories = await Category.list(q, list.orderSql, list.pageSize, list.offset);
    res.render('librarian/categories/index', { title: 'Thể loại', categories, list, q });
  },

  async show(req, res) {
    const id = parseId(req.params.id);
    const category = id && (await Category.findById(id));
    if (!category) return notFound(res, 'thể loại');
    const books = await Book.byCategory(id);
    res.render('librarian/categories/show', { title: category.ten_the_loai, category, books });
  },

  async create(req, res) {
    try {
      await CatalogService.createCategory(req.body);
      req.flash('success', 'Đã thêm thể loại.');
      res.redirect(BASE);
    } catch (err) { failRedirect(req, res, err, BASE); }
  },

  async update(req, res) {
    try {
      await CatalogService.updateCategory(parseId(req.params.id), req.body);
      req.flash('success', 'Đã cập nhật thể loại.');
      res.redirect(safeBack(req.body.back, BASE));
    } catch (err) { failRedirect(req, res, err, safeBack(req.body.back, BASE)); }
  },

  async destroy(req, res) {
    try {
      await CatalogService.deleteCategory(parseId(req.params.id));
      req.flash('success', 'Đã xóa thể loại.');
      res.redirect(BASE);
    } catch (err) { failRedirect(req, res, err, `${BASE}/${parseId(req.params.id)}`); }
  },
};

module.exports = CategoryController;
