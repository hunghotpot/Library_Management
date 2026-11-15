const db = require('../config/db');

const Setting = {
  /** Đọc toàn bộ tham số dạng { so_ngay_muon: 14, ... }. */
  async getAll(client = db) {
    const { rows } = await client.query('SELECT ten_tham_so, gia_tri FROM tham_so');
    return Object.fromEntries(rows.map((r) => [r.ten_tham_so, r.gia_tri]));
  },
};

module.exports = Setting;
