const express = require('express');
const { wrap } = require('../utils/errors');
const HomeController = require('../controllers/HomeController');
const PortalController = require('../controllers/PortalController');
const CartController = require('../controllers/CartController');
const ReaderLoanController = require('../controllers/ReaderLoanController');

const router = express.Router();

// Số sách trong giỏ hiển thị trên menu
router.use((req, res, next) => {
  res.locals.cartCount = (req.session.cart || []).length;
  next();
});

router.get('/', wrap(HomeController.readerHome));

router.get('/books', wrap(PortalController.books));
router.get('/books/:id', wrap(PortalController.bookDetail));
router.get('/authors', wrap(PortalController.authors));
router.get('/authors/:id', wrap(PortalController.authorDetail));
router.get('/categories', wrap(PortalController.categories));
router.get('/categories/:id', wrap(PortalController.categoryDetail));

router.get('/cart', wrap(CartController.show));
router.post('/cart/add', wrap(CartController.add));
router.post('/cart/remove', wrap(CartController.remove));
router.post('/cart/checkout', wrap(CartController.checkout));

router.get('/loans', wrap(ReaderLoanController.index));
router.post('/loans/:id/cancel', wrap(ReaderLoanController.cancel));
router.post('/loans/:id/return-request', wrap(ReaderLoanController.requestReturn));

router.get('/profile', wrap(PortalController.profile));
router.post('/profile', wrap(PortalController.updateProfile));
router.post('/profile/delete-request', wrap(PortalController.requestDeletion));

module.exports = router;
