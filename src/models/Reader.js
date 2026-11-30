const db = require('../config/db');
const { escapeLike } = require('../utils/errors');

const UNRETURNED = ['Chờ duyệt', 'Chờ nhận sách', 'Đang mượn', 'Chờ xác nhận trả'];

const SORTABLE = {
  ma_doc_gia: 'd.ma_doc_gia',
  ho_ten: 'd.ho_ten',
  so_dien_thoai: 'd.so_dien_thoai',
  trang_thai: 'd.trang_thai',
};

function buildWhere(f) {
  const conds = [];
  const params = [];
  if (f.q) {
    params.push(`%${escapeLike(f.q)}%`);
    conds.push(`(d.ma_doc_gia ILIKE $${params.length} OR d.ho_ten ILIKE $${params.length})`);
  }
  if (f.trang_thai) { params.push(f.trang_thai); conds.push(`d.trang_thai = $${params.length}`); }
  if (f.yeu_cau_xoa === '1') conds.push('d.yeu_cau_xoa = TRUE');
  return { where: conds.length ? `WHERE ${conds.join(' AND ')}` : '', params };
}

const Reader = {
  SORTABLE,
  UNRETURNED,

  async count(filters) {
    const { where, params } = buildWhere(filters);
    const { rows } = await db.query(`SELECT COUNT(*) AS n FROM doc_gia d ${where}`, params);
    return rows[0].n;
  },

  async list(filters, orderSql, limit, offset) {
    const { where, params } = buildWhere(filters);
    const { rows } = await db.query(
      `SELECT d.*, EXISTS (SELECT 1 FROM tai_khoan k WHERE k.ma_doc_gia = d.ma_doc_gia) AS co_tai_khoan
       FROM doc_gia d ${where}
       ORDER BY ${orderSql}, d.ma_doc_gia
       LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      [...params, limit, offset]
    );
    return rows;
  },

  async findById(code, client = db) {
    const { rows } = await client.query('SELECT * FROM doc_gia WHERE ma_doc_gia = $1', [code]);
    return rows[0] || null;
  },

  async lockById(client, code) {
    const { rows } = await client.query('SELECT * FROM doc_gia WHERE ma_doc_gia = $1 FOR UPDATE', [code]);
    return rows[0] || null;
  },

  async insert(client, d) {
    await client.query(
      `INSERT INTO doc_gia (ma_doc_gia, ho_ten, dia_chi, email, so_dien_thoai) VALUES ($1, $2, $3, $4, $5)`,
      [d.ma_doc_gia, d.ho_ten, d.dia_chi, d.email, d.so_dien_thoai]
    );
  },

  async update(code, d) {
    const { rowCount } = await db.query(
      'UPDATE doc_gia SET ho_ten = $1, dia_chi = $2, email = $3, so_dien_thoai = $4 WHERE ma_doc_gia = $5',
      [d.ho_ten, d.dia_chi, d.email, d.so_dien_thoai, code]
    );
    return rowCount > 0;
  },

  /** Độc giả tự sửa: chỉ địa chỉ, email, số điện thoại. */
  async updateContact(code, d) {
    const { rowCount } = await db.query(
      'UPDATE doc_gia SET dia_chi = $1, email = $2, so_dien_thoai = $3 WHERE ma_doc_gia = $4',
      [d.dia_chi, d.email, d.so_dien_thoai, code]
    );
    return rowCount > 0;
  },

  async setDeleteRequest(code) {
    await db.query('UPDATE doc_gia SET yeu_cau_xoa = TRUE WHERE ma_doc_gia = $1', [code]);
  },

  async hasUnreturnedLoans(client, code) {
    const { rows } = await client.query(
      'SELECT 1 FROM phieu_muon WHERE ma_doc_gia = $1 AND trang_thai = ANY($2) LIMIT 1', [code, UNRETURNED]);
    return rows.length > 0;
  },

  async deactivate(client, code) {
    await client.query(
      "UPDATE doc_gia SET trang_thai = 'Ngừng hoạt động', yeu_cau_xoa = FALSE WHERE ma_doc_gia = $1", [code]);
  },

  async reactivate(client, code) {
    await client.query(
      "UPDATE doc_gia SET trang_thai = 'Hoạt động', yeu_cau_xoa = FALSE WHERE ma_doc_gia = $1", [code]);
  },

  /** Có phiếu mượn nào chưa, tính cả phiếu bị từ chối hoặc đã hủy. */
  async hasAnyLoan(client, code) {
    const { rows } = await client.query('SELECT 1 FROM phieu_muon WHERE ma_doc_gia = $1 LIMIT 1', [code]);
    return rows.length > 0;
  },

  /** Xóa hẳn khỏi CSDL; phải xóa tài khoản trước (khóa ngoại). */
  async remove(client, code) {
    await client.query('DELETE FROM doc_gia WHERE ma_doc_gia = $1', [code]);
  },

  /** Lịch sử mượn - trả của độc giả. */
  async loanHistory(code) {
    const { rows } = await db.query(
      `SELECT p.ma_phieu_muon, p.ngay_tao, p.ngay_muon, p.han_tra, p.ngay_tra_thuc_te, p.trang_thai, p.tien_phat,
              (p.trang_thai IN ('Đang mượn', 'Chờ xác nhận trả') AND p.han_tra < CURRENT_DATE) AS qua_han,
              (SELECT COUNT(*) FROM chi_tiet_phieu_muon ct WHERE ct.ma_phieu_muon = p.ma_phieu_muon) AS so_cuon
       FROM phieu_muon p WHERE p.ma_doc_gia = $1 ORDER BY p.ma_phieu_muon DESC`,
      [code]
    );
    return rows;
  },
};

module.exports = Reader;
