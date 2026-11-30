const { AuthService } = require('../services/AuthService');

const HOME = { 'Thủ thư': '/librarian', 'Độc giả': '/reader' };

function forbidden(req, res) {
  return res.status(403).render('error', {
    title: 'Không có quyền truy cập',
    code: 403,
    message: 'Bạn không có quyền truy cập chức năng này.',
  });
}

/** Bắt buộc đăng nhập; nạp lại người dùng từ DB; ép đổi mật khẩu lần đầu. */
async function requireLogin(req, res, next) {
  try {
    if (!req.session.userId) return res.redirect('/login');
    const user = await AuthService.loadSessionUser(req.session.userId);
    if (!user) {
      return req.session.destroy(() => res.redirect('/login'));
    }
    req.user = user;
    res.locals.user = user;

    const allowedWhileMustChange = ['/change-password', '/logout'];
    if (user.mustChangePassword && !allowedWhileMustChange.includes(req.path)) {
      return res.redirect('/change-password');
    }
    next();
  } catch (err) {
    next(err);
  }
}

/** Trang công khai: khách đi tiếp; đã đăng nhập thì kiểm tra như bình thường (kể cả ép đổi mật khẩu). */
function optionalLogin(req, res, next) {
  return req.session.userId ? requireLogin(req, res, next) : next();
}

function requireRole(role) {
  return (req, res, next) => (req.user && req.user.role === role ? next() : forbidden(req, res));
}

module.exports = { requireLogin, optionalLogin, requireRole, forbidden, HOME };
