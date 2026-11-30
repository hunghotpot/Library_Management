const Book = require('../models/Book');
const Author = require('../models/Author');
const Category = require('../models/Category');
const { withTransaction } = require('../config/db');
const { ValidationError, BusinessError } = require('../utils/errors');

const MAX_QUANTITY = 100000;

/** Kiểm tra và chuẩn hóa dữ liệu form sách. */
async function validate(input) {
  const errors = [];
  const ten = String(input.ten_sach || '').trim().replace(/\s+/g, ' ');
  if (!ten) errors.push('Vui lòng nhập tên sách.');
  else if (ten.length > 255) errors.push('Tên sách tối đa 255 ký tự.');

  const authorId = /^\d+$/.test(String(input.ma_tac_gia || '')) ? parseInt(input.ma_tac_gia, 10) : null;
  if (!authorId || !(await Author.findById(authorId))) errors.push('Vui lòng chọn tác giả từ danh sách.');

  const categoryId = /^\d+$/.test(String(input.ma_the_loai || '')) ? parseInt(input.ma_the_loai, 10) : null;
  if (!categoryId || !(await Category.findById(categoryId))) errors.push('Vui lòng chọn thể loại từ danh sách.');

  const isbn = String(input.isbn || '').trim() || null;
  if (isbn && !/^[0-9Xx-]{1,20}$/.test(isbn)) errors.push('ISBN chỉ gồm chữ số, dấu gạch ngang hoặc X (tối đa 20 ký tự).');

  const totalText = String(input.tong_so_luong ?? '').trim();
  const total = /^\d+$/.test(totalText) ? parseInt(totalText, 10) : NaN;
  if (Number.isNaN(total)) errors.push('Tổng số lượng phải là số nguyên không âm.');
  else if (total > MAX_QUANTITY) errors.push(`Tổng số lượng tối đa ${MAX_QUANTITY}.`);

  if (errors.length) throw new ValidationError(errors);
  return { ten_sach: ten, ma_tac_gia: authorId, ma_the_loai: categoryId, isbn, tong_so_luong: total };
}

const BookService = {
  async create(input) {
    return Book.create(await validate(input));
  },

  /** Sửa sách; tổng số lượng mới không được nhỏ hơn số sách đang được mượn. */
  async update(id, input) {
    const data = await validate(input);
    await withTransaction(async (client) => {
      const current = await Book.lockById(client, id);
      if (!current) throw new BusinessError('Sách không tồn tại.');
      const borrowed = current.tong_so_luong - current.so_luong_con;
      if (data.tong_so_luong < borrowed) {
        throw new ValidationError([`Tổng số lượng không được nhỏ hơn số sách đang mượn hoặc giữ chỗ (${borrowed}).`]);
      }
      await Book.update(client, id, data, data.tong_so_luong - borrowed);
    });
  },

  /** Xóa mềm: chuyển sang "Ngừng lưu hành"; không xóa nếu còn nằm trong phiếu chưa trả. */
  async discontinue(id) {
    await withTransaction(async (client) => {
      const current = await Book.lockById(client, id);
      if (!current) throw new BusinessError('Sách không tồn tại.');
      if (current.trang_thai === 'Ngừng lưu hành') throw new BusinessError('Sách đã ngừng lưu hành.');
      if (await Book.hasUnreturnedLoans(client, id)) {
        throw new BusinessError('Không thể xóa sách vì sách đang nằm trong phiếu mượn chưa trả.');
      }
      await Book.markDiscontinued(client, id);
    });
  },
};

module.exports = BookService;
