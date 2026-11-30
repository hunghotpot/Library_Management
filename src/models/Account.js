const db = require('../config/db');

const SELECT_ACCOUNT = `
  SELECT t.ma_tai_khoan, t.vai_tro, t.mat_khau_hash, t.phai_doi_mat_khau,
         COALESCE(t.ma_doc_gia, t.ma_thu_thu) AS ma_so,
         COALESCE(d.ho_ten, th.ho_ten) AS ho_ten,
         COALESCE(d.trang_thai, 'Hoạt động') AS trang_thai
  FROM tai_khoan t
  LEFT JOIN doc_gia d ON d.ma_doc_gia = t.ma_doc_gia
  LEFT JOIN thu_thu th ON th.ma_thu_thu = t.ma_thu_thu`;

const Account = {
  /** Tìm tài khoản theo vai trò và mã số (mã độc giả hoặc mã thủ thư). */
  async findByRoleAndCode(role, code) {
    const column = role === 'Thủ thư' ? 't.ma_thu_thu' : 't.ma_doc_gia';
    const { rows } = await db.query(`${SELECT_ACCOUNT} WHERE t.vai_tro = $1 AND ${column} = $2`, [role, code]);
    return rows[0] || null;
  },

  async findById(id) {
    const { rows } = await db.query(`${SELECT_ACCOUNT} WHERE t.ma_tai_khoan = $1`, [id]);
    return rows[0] || null;
  },

  async existsForReader(client, readerCode) {
    const { rows } = await client.query('SELECT 1 FROM tai_khoan WHERE ma_doc_gia = $1', [readerCode]);
    return rows.length > 0;
  },

  async deleteForReader(client, readerCode) {
    await client.query('DELETE FROM tai_khoan WHERE ma_doc_gia = $1', [readerCode]);
  },

  async createForReader(client, readerCode, hash) {
    await client.query(
      `INSERT INTO tai_khoan (vai_tro, ma_doc_gia, mat_khau_hash, phai_doi_mat_khau)
       VALUES ('Độc giả', $1, $2, TRUE)`,
      [readerCode, hash]
    );
  },

  /** Đặt lại mật khẩu độc giả và bắt buộc đổi ở lần đăng nhập sau. */
  async resetReaderPassword(readerCode, hash) {
    const { rowCount } = await db.query(
      'UPDATE tai_khoan SET mat_khau_hash = $1, phai_doi_mat_khau = TRUE WHERE ma_doc_gia = $2',
      [hash, readerCode]
    );
    return rowCount > 0;
  },

  async updatePassword(id, hash, mustChange = false) {
    await db.query(
      'UPDATE tai_khoan SET mat_khau_hash = $1, phai_doi_mat_khau = $2 WHERE ma_tai_khoan = $3',
      [hash, mustChange, id]
    );
  },
};

module.exports = Account;
