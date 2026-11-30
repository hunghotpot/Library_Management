const { AuthService, AuthError } = require('../services/AuthService');
const limiter = require('../middleware/loginLimiter');
const { HOME } = require('../middleware/auth');
const { parseId } = require('../utils/http');

// Quay lại sau đăng nhập chỉ nhận MÃ SÁCH (không nhận đường dẫn) nên không thể bị chuyển ra ngoài web
const bookPath = (id) => `/reader/books/${id}`;

function renderLogin(res, status, extra = {}) {
  return res.status(status).render('login', { title: 'Đăng nhập', error: null, role: 'reader', code: '', sach: null, ...extra });
}

const AuthController = {
  showLogin(req, res) {
    const sach = parseId(req.query.sach);
    if (req.session.userId) return res.redirect(sach ? bookPath(sach) : '/');
    renderLogin(res, 200, { sach });
  },

  async login(req, res, next) {
    const role = req.body.role === 'librarian' ? 'librarian' : 'reader';
    const code = String(req.body.code || '').trim().slice(0, 20);
    const sach = parseId(req.body.sach);

    const minutes = limiter.lockedMinutesLeft(req);
    if (minutes > 0) {
      return renderLogin(res, 429, {
        role, code, sach, error: `Đăng nhập sai quá nhiều lần. Vui lòng thử lại sau ${minutes} phút.`,
      });
    }

    try {
      const user = await AuthService.login(role, code, req.body.password);
      limiter.recordSuccess(req);
      // Tạo session mới sau khi đăng nhập để chống session fixation
      req.session.regenerate((err) => {
        if (err) return next(err);
        req.session.userId = user.id;
        const returnTo = sach && user.role === 'Độc giả' ? sach : null;
        // Còn phải đổi mật khẩu thì nhớ cuốn sách để quay lại sau khi đổi
        if (returnTo && user.mustChangePassword) req.session.returnBook = returnTo;
        req.session.save((saveErr) => {
          if (saveErr) return next(saveErr);
          if (user.mustChangePassword) return res.redirect('/change-password');
          res.redirect(returnTo ? bookPath(returnTo) : HOME[user.role]);
        });
      });
    } catch (err) {
      if (!(err instanceof AuthError)) return next(err);
      limiter.recordFailure(req);
      renderLogin(res, 401, { role, code, sach, error: err.message });
    }
  },

  logout(req, res) {
    req.session.destroy(() => {
      res.clearCookie('connect.sid');
      res.redirect('/reader/books');
    });
  },

  showChangePassword(req, res) {
    res.render('change-password', { title: 'Đổi mật khẩu', errors: [], done: false });
  },

  async changePassword(req, res, next) {
    try {
      const { currentPassword, newPassword, confirmPassword } = req.body;
      const { errors } = await AuthService.changePassword(
        req.user.id, currentPassword, newPassword, confirmPassword
      );
      if (errors.length) {
        return res.status(400).render('change-password', { title: 'Đổi mật khẩu', errors, done: false });
      }
      const { returnBook } = req.session;
      if (returnBook) {
        delete req.session.returnBook;
        req.flash('success', 'Đã đổi mật khẩu thành công.');
        return res.redirect(bookPath(returnBook));
      }
      res.redirect(`${HOME[req.user.role]}?doiMatKhau=1`);
    } catch (err) {
      next(err);
    }
  },
};

module.exports = AuthController;
