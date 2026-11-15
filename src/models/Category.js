const db = require('../config/db');

const Category = {
  async count(q) {
    const { rows } = await db.query('SELECT COUNT(*) AS n FROM the_loai WHERE ten_the_loai ILIKE $1', [`%${q}%`]);
    return rows[0].n;
  },

  async list(q, orderSql, limit, offset, activeOnly = false) {
    const { rows } = await db.query(
      `SELECT l.ma_the_loai, l.ten_the_loai, l.mo_ta, COUNT(s.ma_sach) AS so_sach
       FROM the_loai l LEFT JOIN sach s ON s.ma_the_loai = l.ma_the_loai
         AND ($4::boolean = FALSE OR s.trang_thai = 'Đang lưu hành')
       WHERE l.ten_the_loai ILIKE $1
       GROUP BY l.ma_the_loai
       ORDER BY ${orderSql}, l.ma_the_loai
       LIMIT $2 OFFSET $3`,
      [`%${q}%`, limit, offset, activeOnly]
    );
    return rows;
  },

  async all() {
    const { rows } = await db.query('SELECT ma_the_loai, ten_the_loai FROM the_loai ORDER BY ten_the_loai');
    return rows;
  },

  async findById(id) {
    const { rows } = await db.query(
      'SELECT ma_the_loai, ten_the_loai, mo_ta FROM the_loai WHERE ma_the_loai = $1', [id]);
    return rows[0] || null;
  },

  /** Tìm thể loại trùng tên (không phân biệt hoa/thường), bỏ qua chính nó khi sửa. */
  async nameTaken(name, exceptId = null) {
    const { rows } = await db.query(
      'SELECT 1 FROM the_loai WHERE lower(ten_the_loai) = lower($1) AND ma_the_loai <> COALESCE($2, -1)',
      [name, exceptId]
    );
    return rows.length > 0;
  },

  async create(name, description) {
    const { rows } = await db.query(
      'INSERT INTO the_loai (ten_the_loai, mo_ta) VALUES ($1, $2) RETURNING ma_the_loai', [name, description]);
    return rows[0].ma_the_loai;
  },

  async update(id, name, description) {
    const { rowCount } = await db.query(
      'UPDATE the_loai SET ten_the_loai = $1, mo_ta = $2 WHERE ma_the_loai = $3', [name, description, id]);
    return rowCount > 0;
  },

  async deleteIfNoBooks(id) {
    const { rowCount } = await db.query(
      `DELETE FROM the_loai WHERE ma_the_loai = $1
       AND NOT EXISTS (SELECT 1 FROM sach WHERE ma_the_loai = $1)`,
      [id]
    );
    return rowCount > 0;
  },
};

module.exports = Category;
