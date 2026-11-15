// Ngày dạng chuỗi 'YYYY-MM-DD' theo giờ Việt Nam (tránh lệch múi giờ khi so sánh).
const TIME_ZONE = 'Asia/Ho_Chi_Minh';

function todayVN() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: TIME_ZONE }).format(new Date());
}

function toUtc(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

function addDays(dateStr, days) {
  const d = new Date(toUtc(dateStr) + days * 86400000);
  return d.toISOString().slice(0, 10);
}

/** Số ngày từ `from` đến `to` (dương nếu `to` sau `from`). */
function diffDays(from, to) {
  return Math.round((toUtc(to) - toUtc(from)) / 86400000);
}

function isValidDate(value) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && addDays(value, 0) === value;
}

module.exports = { todayVN, addDays, diffDays, isValidDate };
