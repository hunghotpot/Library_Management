// Tra cứu sách, tác giả, thể loại: khách xem được, độc giả xem và mượn, thủ thư về khu quản lý.
const express = require('express');
const { wrap } = require('../utils/errors');
const { optionalLogin, HOME } = require('../middleware/auth');
const PortalController = require('../controllers/PortalController');

const router = express.Router();

function audience(req, res, next) {
  if (req.user && req.user.role !== 'Độc giả') return res.redirect(HOME[req.user.role]);
  res.locals.guestNav = !req.user;
  res.locals.cartCount = (req.session.cart || []).length;
  next();
}

// Middleware gắn theo từng đường dẫn để các địa chỉ khác của /reader vẫn đi tiếp tới bước bắt đăng nhập
const page = (path, handler) => router.get(path, optionalLogin, audience, wrap(handler));

page('/books', PortalController.books);
page('/books/:id', PortalController.bookDetail);
page('/authors', PortalController.authors);
page('/authors/:id', PortalController.authorDetail);
page('/categories', PortalController.categories);
page('/categories/:id', PortalController.categoryDetail);

module.exports = router;
