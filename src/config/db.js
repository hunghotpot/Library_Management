const { Pool, types } = require('pg');
const env = require('./env');

// Giữ kiểu DATE dưới dạng chuỗi 'YYYY-MM-DD' để tránh lệch múi giờ.
types.setTypeParser(1082, (value) => value);
// NUMERIC -> số nguyên (tien_phat không có phần thập phân).
types.setTypeParser(1700, (value) => parseInt(value, 10));
// COUNT(*) (bigint) -> số.
types.setTypeParser(20, (value) => parseInt(value, 10));

const pool = new Pool({
  ...env.db,
  max: 20,
  options: '-c timezone=Asia/Ho_Chi_Minh',
});

/** Chạy một hàm trong một transaction; tự COMMIT/ROLLBACK. */
async function withTransaction(fn) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

module.exports = { pool, query: (text, params) => pool.query(text, params), withTransaction };
