require('dotenv').config({ quiet: true });

process.env.TZ = process.env.TZ || 'Asia/Ho_Chi_Minh';

module.exports = {
  port: parseInt(process.env.PORT, 10) || 3000,
  isProduction: process.env.NODE_ENV === 'production',
  sessionSecret: process.env.SESSION_SECRET || 'dev-secret-change-me',
  db: {
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT, 10) || 5433,
    user: process.env.DB_USER || 'library',
    password: process.env.DB_PASSWORD || 'library_pass',
    database: process.env.DB_NAME || 'library',
  },
  login: {
    maxAttempts: parseInt(process.env.LOGIN_MAX_ATTEMPTS, 10) || 5,
    lockMinutes: parseInt(process.env.LOGIN_LOCK_MINUTES, 10) || 15,
  },
};
