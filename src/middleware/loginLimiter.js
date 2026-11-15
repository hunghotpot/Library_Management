const env = require('../config/env');

// Khóa tạm theo cặp (tư cách + mã số + IP); lưu trong bộ nhớ tiến trình.
const attempts = new Map();

function key(req) {
  const role = String((req.body && req.body.role) || '');
  const code = String((req.body && req.body.code) || '').trim().toLowerCase();
  return `${role}|${code}|${req.ip}`;
}

function lockedMinutesLeft(req) {
  const entry = attempts.get(key(req));
  if (!entry || !entry.lockedUntil) return 0;
  const left = entry.lockedUntil - Date.now();
  if (left <= 0) {
    attempts.delete(key(req));
    return 0;
  }
  return Math.ceil(left / 60000);
}

function recordFailure(req) {
  const k = key(req);
  const entry = attempts.get(k) || { count: 0, lockedUntil: 0 };
  entry.count += 1;
  if (entry.count >= env.login.maxAttempts) {
    entry.lockedUntil = Date.now() + env.login.lockMinutes * 60000;
  }
  attempts.set(k, entry);
}

function recordSuccess(req) {
  attempts.delete(key(req));
}

function reset() {
  attempts.clear();
}

module.exports = { lockedMinutesLeft, recordFailure, recordSuccess, reset };
