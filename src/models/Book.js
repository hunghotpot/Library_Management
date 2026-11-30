const db = require('../config/db');
const { escapeLike } = require('../utils/errors');

// Phiếu chưa trả: sách trong các phiếu này không được xóa mềm.
const UNRETURNED = ['Chờ duyệt', 'Chờ nhận sách', 'Đang mượn', 'Chờ xác nhận trả'];

const SORTABLE = {
  ma_sach: 's.ma_sach',
  ten_sach: 's.ten_sach',
  tac_gia: 't.ho_ten',
  the_loai: 'l.ten_the_loai',
  tong_so_luong: 's.tong_so_luong',
  so_luong_con: 's.so_luong_con',
};

/** Ghép điều kiện tìm kiếm; các tiêu chí kết hợp bằng AND. */
function buildWhere(f) {
  const conds = [];
  const params = [];
  const add = (sql, value) => { params.push(value); conds.push(sql.replace('?', `$${params.length}`)); };

  if (f.ten) add("s.ten_sach ILIKE ?", `%${escapeLike(f.ten)}%`);
  if (f.ma && /^\d{1,9}$/.test(f.ma)) add('s.ma_sach = ?', parseInt(f.ma, 10));
  else if (f.ma) conds.push('FALSE');
  if (f.isbn) add('s.isbn ILIKE ?', `%${escapeLike(f.isbn)}%`);
  if (f.tac_gia) add('t.ho_ten ILIKE ?', `%${escapeLike(f.tac_gia)}%`);
  if (f.the_loai && /^\d+$/.test(f.the_loai)) add('s.ma_the_loai = ?', parseInt(f.the_loai, 10));
  if (f.trang_thai) add('s.trang_thai = ?', f.trang_thai);
  return { where: conds.length ? `WHERE ${conds.join(' AND ')}` : '', params };
}

const FROM = `FROM sach s
  LEFT JOIN tac_gia t ON t.ma_tac_gia = s.ma_tac_gia
  LEFT JOIN the_loai l ON l.ma_the_loai = s.ma_the_loai`;

const Book = {
  SORTABLE,
  UNRETURNED,

  async count(filters) {
    const { where, params } = buildWhere(filters);
    const { rows } = await db.query(`SELECT COUNT(*) AS n ${FROM} ${where}`, params);
    return rows[0].n;
  },

  async list(filters, orderSql, limit, offset) {
    const { where, params } = buildWhere(filters);
    const { rows } = await db.query(
      `SELECT s.ma_sach, s.ten_sach, s.isbn, s.tong_so_luong, s.so_luong_con, s.trang_thai,
              t.ho_ten AS ten_tac_gia, l.ten_the_loai
       ${FROM} ${where}
       ORDER BY ${orderSql}, s.ma_sach
       LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      [...params, limit, offset]
    );
    return rows;
  },

  async findById(id, client = db) {
    const { rows } = await client.query(
      `SELECT s.*, t.ho_ten AS ten_tac_gia, l.ten_the_loai ${FROM} WHERE s.ma_sach = $1`, [id]);
    return rows[0] || null;
  },

  /** Khóa dòng sách trong transaction. */
  async lockById(client, id) {
    const { rows } = await client.query('SELECT * FROM sach WHERE ma_sach = $1 FOR UPDATE', [id]);
    return rows[0] || null;
  },

  async create(d) {
    const { rows } = await db.query(
      `INSERT INTO sach (ten_sach, ma_tac_gia, ma_the_loai, isbn, tong_so_luong, so_luong_con)
       VALUES ($1, $2, $3, $4, $5, $5) RETURNING ma_sach`,
      [d.ten_sach, d.ma_tac_gia, d.ma_the_loai, d.isbn, d.tong_so_luong]
    );
    return rows[0].ma_sach;
  },

  async update(client, id, d, soLuongCon) {
    await client.query(
      `UPDATE sach SET ten_sach = $1, ma_tac_gia = $2, ma_the_loai = $3, isbn = $4,
              tong_so_luong = $5, so_luong_con = $6 WHERE ma_sach = $7`,
      [d.ten_sach, d.ma_tac_gia, d.ma_the_loai, d.isbn, d.tong_so_luong, soLuongCon, id]
    );
  },

  async hasUnreturnedLoans(client, id) {
    const { rows } = await client.query(
      `SELECT 1 FROM chi_tiet_phieu_muon ct JOIN phieu_muon p ON p.ma_phieu_muon = ct.ma_phieu_muon
       WHERE ct.ma_sach = $1 AND p.trang_thai = ANY($2) LIMIT 1`,
      [id, UNRETURNED]
    );
    return rows.length > 0;
  },

  /** Tìm nhanh sách đang lưu hành theo tên, ISBN hoặc mã sách (ô chọn sách khi lập phiếu). */
  async quickSearch(q, limit = 10) {
    const like = `%${escapeLike(q)}%`;
    const id = /^\d{1,9}$/.test(q) ? parseInt(q, 10) : null;
    const { rows } = await db.query(
      `SELECT s.ma_sach, s.ten_sach, s.isbn, s.so_luong_con, t.ho_ten AS ten_tac_gia
       FROM sach s LEFT JOIN tac_gia t ON t.ma_tac_gia = s.ma_tac_gia
       WHERE s.trang_thai = 'Đang lưu hành'
         AND (s.ten_sach ILIKE $1 OR s.isbn ILIKE $1 OR s.ma_sach = COALESCE($2, -1))
       ORDER BY (s.ma_sach = COALESCE($2, -1)) DESC, s.ten_sach LIMIT $3`,
      [like, id, limit]
    );
    return rows;
  },

  /** Khóa nhiều dòng sách theo thứ tự mã (tránh deadlock khi nhiều giao dịch cùng chạy). */
  async lockMany(client, ids) {
    const { rows } = await client.query(
      'SELECT * FROM sach WHERE ma_sach = ANY($1) ORDER BY ma_sach FOR UPDATE', [ids]);
    return rows;
  },

  /** Cộng/trừ số lượng còn trong kho cho các sách (delta = +1 hoặc -1 mỗi cuốn). */
  async adjustStock(client, ids, delta) {
    await client.query('UPDATE sach SET so_luong_con = so_luong_con + $2 WHERE ma_sach = ANY($1)', [ids, delta]);
  },

  /** Sách đang lưu hành, dùng cho giỏ sách. */
  async findActiveByIds(ids) {
    if (!ids.length) return [];
    const { rows } = await db.query(
      `SELECT s.ma_sach, s.ten_sach, s.so_luong_con, s.trang_thai, t.ho_ten AS ten_tac_gia
       FROM sach s LEFT JOIN tac_gia t ON t.ma_tac_gia = s.ma_tac_gia
       WHERE s.ma_sach = ANY($1) AND s.trang_thai = 'Đang lưu hành' ORDER BY s.ma_sach`, [ids]);
    return rows;
  },

  async markDiscontinued(client, id) {
    await client.query("UPDATE sach SET trang_thai = 'Ngừng lưu hành' WHERE ma_sach = $1", [id]);
  },

  /** Các phiếu chưa trả đang chứa sách này (hiển thị ở trang chi tiết). */
  async activeLoans(id) {
    const { rows } = await db.query(
      `SELECT p.ma_phieu_muon, p.ma_doc_gia, d.ho_ten, p.trang_thai, p.han_tra,
              (p.trang_thai IN ('Đang mượn', 'Chờ xác nhận trả') AND p.han_tra < CURRENT_DATE) AS qua_han
       FROM chi_tiet_phieu_muon ct
       JOIN phieu_muon p ON p.ma_phieu_muon = ct.ma_phieu_muon
       JOIN doc_gia d ON d.ma_doc_gia = p.ma_doc_gia
       WHERE ct.ma_sach = $1 AND p.trang_thai = ANY($2)
       ORDER BY p.ma_phieu_muon`,
      [id, UNRETURNED]
    );
    return rows;
  },

  async byAuthor(authorId, activeOnly = false) {
    const { rows } = await db.query(
      `SELECT ma_sach, ten_sach, isbn, so_luong_con, tong_so_luong, trang_thai
       FROM sach WHERE ma_tac_gia = $1 AND ($2::boolean = FALSE OR trang_thai = 'Đang lưu hành')
       ORDER BY ten_sach`, [authorId, activeOnly]);
    return rows;
  },

  async byCategory(categoryId, activeOnly = false) {
    const { rows } = await db.query(
      `SELECT s.ma_sach, s.ten_sach, s.isbn, s.so_luong_con, s.tong_so_luong, s.trang_thai, t.ho_ten AS ten_tac_gia
       FROM sach s LEFT JOIN tac_gia t ON t.ma_tac_gia = s.ma_tac_gia
       WHERE s.ma_the_loai = $1 AND ($2::boolean = FALSE OR s.trang_thai = 'Đang lưu hành')
       ORDER BY s.ten_sach`, [categoryId, activeOnly]);
    return rows;
  },
};

module.exports = Book;
