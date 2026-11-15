const fs = require('fs');
const path = require('path');
const { pool } = require('../src/config/db');

async function main() {
  const sql = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
  await pool.query(sql);
  console.log('Migrate xong: đã tạo 9 bảng và index.');
}

main()
  .catch((err) => {
    console.error('Migrate thất bại:', err.message);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
