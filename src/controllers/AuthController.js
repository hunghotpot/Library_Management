const { AuthService, AuthError } = require('../services/AuthService');
const limiter = require('../middleware/loginLimiter');
const { HOME } = require('../middleware/auth');

function renderLogin(res, status, extra = {}) {
  return res.status(status).render('login', { title: 'Đăng nhập', error: null, role: 'reader', code: '', ...extra });
}

const AuthController = {
  showLogin(req, res) {
    if (req.session.userId) return res.redirect('/');
    renderLogin(res, 200);
  },

  async login(req, res, next) {
    const role = req.body.role === 'librarian' ? 'librarian' : 'reader';
    const code = String(req.body.code || '').trim().slice(0, 20);

    const minutes = limiter.lockedMinutesLeft(req);
    if (minutes > 0) {
      return renderLogin(res, 429, {
        role, code, error: `Đăng nhập sai quá nhiều lần. Vui lòng thử lại sau ${minutes} phút.`,
      });
    }

    try {
      const user = await AuthService.login(role, code, req.body.password);
      limiter.recordSuccess(req);
      // Tạo session mới sau khi đăng nhập để chống session fixation
      req.session.regenerate((err) => {
        if (err) return next(err);
        req.session.userId = user.id;
        req.session.save((saveErr) => {
          if (saveErr) return next(saveErr);
          res.redirect(user.mustChangePassword ? '/change-password' : HOME[user.role]);
        });
      });
    } catch (err) {
      if (!(err instanceof AuthError)) return next(err);
      limiter.recordFailure(req);
      renderLogin(res, 401, { role, code, error: err.message });
    }
  },

  logout(req, res) {
    req.session.destroy(() => {
      res.clearCookie('connect.sid');
      res.redirect('/login');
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
      res.redirect(`${HOME[req.user.role]}?doiMatKhau=1`);
    } catch (err) {
      next(err);
    }
  },
};

module.exports = AuthController;
