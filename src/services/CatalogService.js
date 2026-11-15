// Nghiệp vụ tác giả và thể loại (danh mục đơn giản nên gộp một service).
const Author = require('../models/Author');
const Category = require('../models/Category');
const { ValidationError, BusinessError } = require('../utils/errors');

const clean = (v) => String(v || '').trim().replace(/\s+/g, ' ');

function validateAuthor(input) {
  const name = clean(input.ho_ten);
  const errors = [];
  if (!name) errors.push('Vui lòng nhập họ tên tác giả.');
  else if (name.length > 100) errors.push('Họ tên tác giả tối đa 100 ký tự.');
  if (errors.length) throw new ValidationError(errors);
  return name;
}

function validateCategory(input) {
  const name = clean(input.ten_the_loai);
  const description = String(input.mo_ta || '').trim() || null;
  const errors = [];
  if (!name) errors.push('Vui lòng nhập tên thể loại.');
  else if (name.length > 100) errors.push('Tên thể loại tối đa 100 ký tự.');
  if (description && description.length > 1000) errors.push('Mô tả tối đa 1000 ký tự.');
  if (errors.length) throw new ValidationError(errors);
  return { name, description };
}

const CatalogService = {
  // ---- Tác giả ----
  async createAuthor(input) {
    return Author.create(validateAuthor(input));
  },

  async updateAuthor(id, input) {
    const name = validateAuthor(input);
    if (!(await Author.update(id, name))) throw new BusinessError('Tác giả không tồn tại hoặc đã bị xóa.');
  },

  async deleteAuthor(id) {
    if (await Author.deleteIfNoBooks(id)) return;
    if (!(await Author.findById(id))) throw new BusinessError('Tác giả không tồn tại hoặc đã bị xóa.');
    throw new BusinessError('Không thể xóa tác giả vì vẫn còn sách gắn với tác giả này.');
  },

  // ---- Thể loại ----
  async createCategory(input) {
    const { name, description } = validateCategory(input);
    if (await Category.nameTaken(name)) throw new ValidationError(['Tên thể loại đã tồn tại.']);
    return Category.create(name, description);
  },

  async updateCategory(id, input) {
    const { name, description } = validateCategory(input);
    if (await Category.nameTaken(name, id)) throw new ValidationError(['Tên thể loại đã tồn tại.']);
    if (!(await Category.update(id, name, description))) {
      throw new BusinessError('Thể loại không tồn tại hoặc đã bị xóa.');
    }
  },

  async deleteCategory(id) {
    if (await Category.deleteIfNoBooks(id)) return;
    if (!(await Category.findById(id))) throw new BusinessError('Thể loại không tồn tại hoặc đã bị xóa.');
    throw new BusinessError('Không thể xóa thể loại vì vẫn còn sách thuộc thể loại này.');
  },
};

module.exports = CatalogService;
