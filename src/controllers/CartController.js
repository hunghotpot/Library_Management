// D05 giỏ sách: lưu mã sách trong session; gửi yêu cầu mượn tạo phiếu "Chờ duyệt".
const Book = require('../models/Book');
const Loan = require('../models/Loan');
const Setting = require('../models/Setting');
const db = require('../config/db');
const BorrowService = require('../services/BorrowService');
const { ValidationError } = require('../utils/errors');
const { parseId } = require('../utils/http');
const { todayVN } = require('../utils/date');

const cartOf = (req) => req.session.cart || [];

/** Chỉ cho chuyển hướng về trang trong khu vực độc giả. */
function safeBack(value) {
  return /^\/reader\/[A-Za-z0-9/_?=&%.+#-]*$/.test(String(value || '')) ? value : '/reader/cart';
}

async function renderCart(req, res, status, errors) {
  const books = await Book.findActiveByIds(cartOf(req));
  // Sách đã ngừng lưu hành tự rời khỏi giỏ để giỏ luôn khớp với những gì có thể gửi
  const removed = cartOf(req).length - books.length;
  if (removed > 0) req.session.cart = books.map((b) => b.ma_sach);
  const [settings, current, hasOverdue] = await Promise.all([
    Setting.getAll(), Loan.countActiveBooks(db, req.user.code), Loan.hasOverdue(db, req.user.code, todayVN()),
  ]);
  const max = Number(settings.so_cuon_toi_da);
  const outOfStock = books.filter((b) => b.so_luong_con < 1);
  // Lý do chặn gửi: hiển thị ngay trong giỏ; máy chủ vẫn kiểm tra lại khi gửi
  const blockers = [];
  if (hasOverdue) blockers.push({ text: 'Bạn đang có phiếu mượn quá hạn chưa trả. Hãy mang sách đến thư viện để trả trước khi mượn thêm.', href: '/reader/loans?trang_thai=' + encodeURIComponent('Quá hạn'), link: 'Xem phiếu quá hạn' });
  if (outOfStock.length) blockers.push({ text: `Hết sách trong kho: ${outOfStock.map((b) => `"${b.ten_sach}"`).join(', ')}. Hãy bỏ khỏi giỏ để gửi yêu cầu.` });
  if (Number(current) + books.length > max) {
    blockers.push({ text: `Vượt hạn mức: đang mượn hoặc chờ duyệt ${current} cuốn, thêm ${books.length} cuốn trong giỏ sẽ quá tối đa ${max} cuốn. Hãy bỏ bớt ${Number(current) + books.length - max} cuốn.`, href: '/reader/loans', link: 'Xem phiếu của tôi' });
  }
  res.status(status).render('reader/cart', {
    title: 'Giỏ sách', books, errors, current, max, blockers, removed,
  });
}

const CartController = {
  show: (req, res) => renderCart(req, res, 200, []),

  async add(req, res) {
    const id = parseId(req.body.ma_sach);
    const back = safeBack(req.body.back);
    const [book] = id ? await Book.findActiveByIds([id]) : [];
    const [settings, current, hasOverdue] = await Promise.all([
      Setting.getAll(), Loan.countActiveBooks(db, req.user.code), Loan.hasOverdue(db, req.user.code, todayVN()),
    ]);
    if (!book) req.flash('error', 'Sách không tồn tại hoặc đã ngừng lưu hành.');
    else if (hasOverdue) req.flash('error', 'Bạn đang có phiếu mượn quá hạn nên chưa thể mượn thêm. Hãy trả sách trước.');
    else if (!cartOf(req).includes(id) && Number(current) + cartOf(req).length >= Number(settings.so_cuon_toi_da)) {
      req.flash('error', `Bạn đã đủ hạn mức ${settings.so_cuon_toi_da} cuốn (đang mượn hoặc chờ duyệt cộng giỏ), chưa thể thêm sách.`);
    }
    else if (cartOf(req).includes(id)) req.flash('info', `"${book.ten_sach}" đã có trong giỏ (mỗi đầu sách chỉ mượn 1 cuốn).`);
    else {
      req.session.cart = [...cartOf(req), id];
      req.flash('success', `Đã thêm "${book.ten_sach}" vào giỏ sách.`);
    }
    res.redirect(back);
  },

  async remove(req, res) {
    const id = parseId(req.body.ma_sach);
    req.session.cart = cartOf(req).filter((x) => x !== id);
    res.redirect('/reader/cart');
  },

  async checkout(req, res) {
    const ids = cartOf(req);
    if (!ids.length) {
      req.flash('error', 'Giỏ sách đang trống.');
      return res.redirect('/reader/cart');
    }
    try {
      await BorrowService.createRequest(req.user.code, ids);
      req.session.cart = [];
      req.flash('success', 'Đã gửi yêu cầu mượn sách. Vui lòng chờ thủ thư duyệt.');
      res.redirect('/reader/loans');
    } catch (err) {
      if (!(err instanceof ValidationError)) throw err;
      await renderCart(req, res, 400, err.errors);
    }
  },
};

module.exports = CartController;
