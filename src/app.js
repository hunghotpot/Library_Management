const path = require('path');
const express = require('express');
const helmet = require('helmet');
const session = require('express-session');
const PgSession = require('connect-pg-simple')(session);
const env = require('./config/env');
const { pool } = require('./config/db');
const csrf = require('./middleware/csrf');
const routes = require('./routes');

const app = express();

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'"],
      styleSrc: ["'self'"],
      imgSrc: ["'self'", 'data:'],
      formAction: ["'self'"],
    },
  },
}));
app.use(express.urlencoded({ extended: false }));
app.use(express.static(path.join(__dirname, 'public')));

app.use(session({
  store: new PgSession({ pool, tableName: 'session', createTableIfMissing: true }),
  secret: env.sessionSecret,
  resave: false,
  saveUninitialized: false,
  cookie: { httpOnly: true, sameSite: 'lax', secure: env.isProduction, maxAge: 2 * 60 * 60 * 1000 },
}));

app.use((req, res, next) => {
  // Flash message: lưu trong session, hiển thị một lần ở lần tải trang kế tiếp
  req.flash = (type, message) => { req.session.flash = { type, message }; };
  // Với session lưu ở Postgres, phải lưu xong rồi mới redirect, nếu không trang kế tiếp có thể không thấy flash
  const redirect = res.redirect.bind(res);
  res.redirect = (...args) => {
    if (req.session && req.session.save) return req.session.save(() => redirect(...args));
    return redirect(...args);
  };
  res.locals.flash = req.session.flash || null;
  delete req.session.flash;
  res.locals.user = null;
  res.locals.cartCount = 0;
  res.locals.money = (n) => `${Number(n || 0).toLocaleString('vi-VN')} đ`;
  res.locals.fmtDate = (d) => (d ? String(d).split('-').reverse().join('/') : '');
  res.locals.currentPath = req.path;
  next();
});
app.use(csrf);
app.use(routes);

app.use((req, res) => {
  res.status(404).render('error', { title: 'Không tìm thấy', code: 404, message: 'Không tìm thấy trang yêu cầu.' });
});

// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).render('error', { title: 'Lỗi hệ thống', code: 500, message: 'Đã xảy ra lỗi. Vui lòng thử lại sau.' });
});

module.exports = app;
