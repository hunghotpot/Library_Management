const express = require('express');
const AuthController = require('../controllers/AuthController');
const HomeController = require('../controllers/HomeController');
const { requireLogin, requireRole, HOME } = require('../middleware/auth');

const router = express.Router();

// Công khai
router.get('/login', AuthController.showLogin);
router.post('/login', AuthController.login);
router.use('/reader', require('./catalog'));
// Khách vào địa chỉ gốc thì thấy thư viện
router.get('/', (req, res, next) => (req.session.userId ? next() : res.redirect('/reader/books')));

// Cần đăng nhập
router.use(requireLogin);
router.post('/logout', AuthController.logout);
router.get('/change-password', AuthController.showChangePassword);
router.post('/change-password', AuthController.changePassword);
router.get('/', (req, res) => res.redirect(HOME[req.user.role]));

// Theo vai trò (các màn hình sẽ được bổ sung ở các giai đoạn sau)
router.use('/librarian', requireRole('Thủ thư'), require('./librarian'));
router.use('/reader', requireRole('Độc giả'), require('./reader'));

module.exports = router;
