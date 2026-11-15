const db = require('../config/db');

const Author = {
  async count(q) {
    const { rows } = await db.query('SELECT COUNT(*) AS n FROM tac_gia WHERE ho_ten ILIKE $1', [`%${q}%`]);
    return rows[0].n;
  },

  async list(q, orderSql, limit, offset, activeOnly = false) {
    const { rows } = await db.query(
      `SELECT t.ma_tac_gia, t.ho_ten, COUNT(s.ma_sach) AS so_sach
       FROM tac_gia t LEFT JOIN sach s ON s.ma_tac_gia = t.ma_tac_gia
         AND ($4::boolean = FALSE OR s.trang_thai = 'Đang lưu hành')
       WHERE t.ho_ten ILIKE $1
       GROUP BY t.ma_tac_gia
       ORDER BY ${orderSql}, t.ma_tac_gia
       LIMIT $2 OFFSET $3`,
      [`%${q}%`, limit, offset, activeOnly]
    );
    return rows;
  },

  async all() {
    const { rows } = await db.query('SELECT ma_tac_gia, ho_ten FROM tac_gia ORDER BY ho_ten');
    return rows;
  },

  async findById(id) {
    const { rows } = await db.query('SELECT ma_tac_gia, ho_ten FROM tac_gia WHERE ma_tac_gia = $1', [id]);
    return rows[0] || null;
  },

  async create(name) {
    const { rows } = await db.query('INSERT INTO tac_gia (ho_ten) VALUES ($1) RETURNING ma_tac_gia', [name]);
    return rows[0].ma_tac_gia;
  },

  async update(id, name) {
    const { rowCount } = await db.query('UPDATE tac_gia SET ho_ten = $1 WHERE ma_tac_gia = $2', [name, id]);
    return rowCount > 0;
  },

  /** Xóa nguyên tử: chỉ xóa khi không còn sách nào gắn với tác giả. */
  async deleteIfNoBooks(id) {
    const { rowCount } = await db.query(
      `DELETE FROM tac_gia WHERE ma_tac_gia = $1
       AND NOT EXISTS (SELECT 1 FROM sach WHERE ma_tac_gia = $1)`,
      [id]
    );
    return rowCount > 0;
  },
};

module.exports = Author;
