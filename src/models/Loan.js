const db = require('../config/db');
const { escapeLike } = require('../utils/errors');

const ACTIVE = ['Chờ duyệt', 'Chờ nhận sách', 'Đang mượn', 'Chờ xác nhận trả'];
const HELD = ['Đang mượn', 'Chờ xác nhận trả'];
const STATUSES = ['Chờ duyệt', 'Chờ nhận sách', 'Đang mượn', 'Chờ xác nhận trả', 'Đã trả', 'Từ chối', 'Đã hủy'];

const SORTABLE = {
  ma_phieu_muon: 'p.ma_phieu_muon',
  ma_doc_gia: 'p.ma_doc_gia',
  ngay_tao: 'p.ngay_tao',
  ngay_muon: 'p.ngay_muon',
  han_tra: 'p.han_tra',
  trang_thai: 'p.trang_thai',
};

const COUNT_SQL = '(SELECT COUNT(*) FROM chi_tiet_phieu_muon ct WHERE ct.ma_phieu_muon = p.ma_phieu_muon)';
const TITLES_SQL = `(SELECT string_agg(s.ten_sach, '; ' ORDER BY s.ma_sach)
  FROM chi_tiet_phieu_muon ct JOIN sach s ON s.ma_sach = ct.ma_sach WHERE ct.ma_phieu_muon = p.ma_phieu_muon)`;

/** Ghép điều kiện tìm kiếm phiếu mượn; today dùng cho bộ lọc "Quá hạn". */
function buildWhere(f, today) {
  const conds = [];
  const params = [];
  const add = (sql, value) => { params.push(value); conds.push(sql.replace('?', `$${params.length}`)); };

  if (f.ma_doc_gia_exact) add('p.ma_doc_gia = ?', f.ma_doc_gia_exact);
  if (f.ma_phieu) {
    if (/^\d{1,9}$/.test(f.ma_phieu)) add('p.ma_phieu_muon = ?', parseInt(f.ma_phieu, 10));
    else conds.push('FALSE');
  }
  if (f.doc_gia) {
    params.push(`%${escapeLike(f.doc_gia)}%`);
    conds.push(`(p.ma_doc_gia ILIKE $${params.length} OR d.ho_ten ILIKE $${params.length})`);
  }
  if (f.ma_sach) {
    if (/^\d{1,9}$/.test(f.ma_sach)) {
      add('EXISTS (SELECT 1 FROM chi_tiet_phieu_muon x WHERE x.ma_phieu_muon = p.ma_phieu_muon AND x.ma_sach = ?)', parseInt(f.ma_sach, 10));
    } else conds.push('FALSE');
  }
  if (f.trang_thai === 'Quá hạn') {
    params.push(HELD); params.push(today);
    conds.push(`(p.trang_thai = ANY($${params.length - 1}) AND p.han_tra < $${params.length})`);
  } else if (STATUSES.includes(f.trang_thai)) add('p.trang_thai = ?', f.trang_thai);
  if (f.tu_ngay) add('p.ngay_muon >= ?', f.tu_ngay);
  if (f.den_ngay) add('p.ngay_muon <= ?', f.den_ngay);
  return { where: conds.length ? `WHERE ${conds.join(' AND ')}` : '', params };
}

const Loan = {
  ACTIVE, HELD, STATUSES, SORTABLE,

  // ---- Truy vấn danh sách ----
  async count(filters, today) {
    const { where, params } = buildWhere(filters, today);
    const { rows } = await db.query(
      `SELECT COUNT(*) AS n FROM phieu_muon p JOIN doc_gia d ON d.ma_doc_gia = p.ma_doc_gia ${where}`, params);
    return rows[0].n;
  },

  async search(filters, today, orderSql, limit, offset) {
    const { where, params } = buildWhere(filters, today);
    const { rows } = await db.query(
      `SELECT p.*, d.ho_ten AS ten_doc_gia, ${COUNT_SQL} AS so_cuon, ${TITLES_SQL} AS ds_sach
       FROM phieu_muon p JOIN doc_gia d ON d.ma_doc_gia = p.ma_doc_gia
       ${where}
       ORDER BY ${orderSql},
         CASE WHEN p.trang_thai IN ('Đang mượn', 'Chờ xác nhận trả') THEN p.han_tra
              WHEN p.trang_thai IN ('Chờ duyệt', 'Chờ nhận sách') THEN p.ngay_tao END ASC NULLS LAST,
         p.ma_phieu_muon DESC
       LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      [...params, limit, offset]
    );
    return rows;
  },

  /** Số phiếu theo từng nhóm cần xử lý (cho chip lọc nhanh). */
  async queueCounts(today) {
    const { rows } = await db.query(
      `SELECT COUNT(*) AS tat_ca,
              COUNT(*) FILTER (WHERE trang_thai = ANY($1) AND han_tra < $2) AS qua_han,
              COUNT(*) FILTER (WHERE trang_thai = 'Chờ xác nhận trả') AS cho_xac_nhan_tra,
              COUNT(*) FILTER (WHERE trang_thai = 'Chờ duyệt') AS cho_duyet,
              COUNT(*) FILTER (WHERE trang_thai = 'Chờ nhận sách') AS cho_nhan
       FROM phieu_muon`, [HELD, today]);
    return rows[0];
  },

  /**
   * Thứ tự ưu tiên của thủ thư: quá hạn, chờ xác nhận trả, chờ duyệt, chờ nhận sách, đang mượn, còn lại.
   * today là chuỗi ngày do hệ thống sinh ra, được kiểm tra định dạng trước khi nhúng vào SQL.
   */
  priorityOrderSql(today) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(today)) throw new Error('Ngày không hợp lệ');
    return `(CASE WHEN p.trang_thai IN ('Đang mượn', 'Chờ xác nhận trả') AND p.han_tra < '${today}' THEN 0
      WHEN p.trang_thai = 'Chờ xác nhận trả' THEN 1 WHEN p.trang_thai = 'Chờ duyệt' THEN 2
      WHEN p.trang_thai = 'Chờ nhận sách' THEN 3 WHEN p.trang_thai = 'Đang mượn' THEN 4 ELSE 5 END)`;
  },

  /** Phiếu cần xử lý kế tiếp (quá hạn, chờ xác nhận trả, chờ duyệt) theo thứ tự ưu tiên, trừ phiếu hiện tại.
   *  Phiếu chờ nhận sách không vào hàng này vì đang đợi độc giả đến. */
  async nextInQueue(today, exceptId) {
    const priority = Loan.priorityOrderSql(today);
    const { rows } = await db.query(
      `SELECT p.ma_phieu_muon, p.trang_thai, d.ho_ten AS ten_doc_gia,
              (p.trang_thai = ANY($1) AND p.han_tra < $2) AS qua_han
       FROM phieu_muon p JOIN doc_gia d ON d.ma_doc_gia = p.ma_doc_gia
       WHERE p.ma_phieu_muon <> $3 AND ${priority} < 3
       ORDER BY ${priority},
         CASE WHEN p.trang_thai = ANY($1) THEN p.han_tra WHEN p.trang_thai = 'Chờ duyệt' THEN p.ngay_tao END ASC NULLS LAST,
         p.ma_phieu_muon
       LIMIT 1`,
      [HELD, today, exceptId]
    );
    return rows[0] || null;
  },

  async findDetail(id) {
    const { rows } = await db.query(
      `SELECT p.*, d.ho_ten AS ten_doc_gia, d.so_dien_thoai, th.ho_ten AS ten_thu_thu, ${COUNT_SQL} AS so_cuon
       FROM phieu_muon p JOIN doc_gia d ON d.ma_doc_gia = p.ma_doc_gia
       LEFT JOIN thu_thu th ON th.ma_thu_thu = p.ma_thu_thu
       WHERE p.ma_phieu_muon = $1`, [id]);
    return rows[0] || null;
  },

  async detailBooks(id) {
    const { rows } = await db.query(
      `SELECT s.ma_sach, s.ten_sach, s.isbn, s.so_luong_con, s.trang_thai AS trang_thai_sach, t.ho_ten AS ten_tac_gia
       FROM chi_tiet_phieu_muon ct JOIN sach s ON s.ma_sach = ct.ma_sach
       LEFT JOIN tac_gia t ON t.ma_tac_gia = s.ma_tac_gia
       WHERE ct.ma_phieu_muon = $1 ORDER BY s.ma_sach`, [id]);
    return rows;
  },

  // ---- Thao tác trong transaction (nhận client) ----
  async lockById(client, id) {
    if (!id) return null;
    const { rows } = await client.query('SELECT * FROM phieu_muon WHERE ma_phieu_muon = $1 FOR UPDATE', [id]);
    return rows[0] || null;
  },

  async bookIds(client, id) {
    const { rows } = await client.query(
      'SELECT ma_sach FROM chi_tiet_phieu_muon WHERE ma_phieu_muon = $1 ORDER BY ma_sach', [id]);
    return rows.map((r) => r.ma_sach);
  },

  /** Tóm tắt phiếu của một độc giả: số phiếu theo trạng thái, số phiếu quá hạn, số cuốn theo trạng thái. */
  async readerSummary(readerCode, today) {
    const { rows } = await db.query(
      `SELECT p.trang_thai, COUNT(*) AS so_phieu,
              COUNT(*) FILTER (WHERE p.trang_thai = ANY($2) AND p.han_tra < $3) AS qua_han,
              COALESCE(SUM(${COUNT_SQL}), 0) AS so_cuon
       FROM phieu_muon p WHERE p.ma_doc_gia = $1 GROUP BY p.trang_thai`, [readerCode, HELD, today]);
    const byStatus = {};
    let total = 0, overdue = 0;
    for (const r of rows) {
      byStatus[r.trang_thai] = { phieu: Number(r.so_phieu), cuon: Number(r.so_cuon) };
      total += Number(r.so_phieu);
      overdue += Number(r.qua_han);
    }
    return { byStatus, tat_ca: total, qua_han: overdue };
  },

  /** Mã các đầu sách độc giả đang giữ hoặc đang chờ (phiếu chưa kết thúc), trừ phiếu `exceptId`. */
  async activeBookIds(client, readerCode, exceptId = null) {
    const { rows } = await client.query(
      `SELECT DISTINCT ct.ma_sach FROM chi_tiet_phieu_muon ct JOIN phieu_muon p ON p.ma_phieu_muon = ct.ma_phieu_muon
       WHERE p.ma_doc_gia = $1 AND p.trang_thai = ANY($2) AND p.ma_phieu_muon <> COALESCE($3, -1)`,
      [readerCode, ACTIVE, exceptId]
    );
    return rows.map((r) => r.ma_sach);
  },

  async deleteDetails(client, id) {
    await client.query('DELETE FROM chi_tiet_phieu_muon WHERE ma_phieu_muon = $1', [id]);
  },

  /** Số cuốn độc giả đang giữ hoặc đang xin mượn (phiếu chưa trả), trừ phiếu `exceptId`. */
  async countActiveBooks(client, readerCode, exceptId = null) {
    const { rows } = await client.query(
      `SELECT COUNT(*) AS n FROM chi_tiet_phieu_muon ct JOIN phieu_muon p ON p.ma_phieu_muon = ct.ma_phieu_muon
       WHERE p.ma_doc_gia = $1 AND p.trang_thai = ANY($2) AND p.ma_phieu_muon <> COALESCE($3, -1)`,
      [readerCode, ACTIVE, exceptId]
    );
    return rows[0].n;
  },

  async hasOverdue(client, readerCode, today) {
    const { rows } = await client.query(
      'SELECT 1 FROM phieu_muon WHERE ma_doc_gia = $1 AND trang_thai = ANY($2) AND han_tra < $3 LIMIT 1',
      [readerCode, HELD, today]
    );
    return rows.length > 0;
  },

  async insert(client, d) {
    const { rows } = await client.query(
      `INSERT INTO phieu_muon (ma_doc_gia, ma_thu_thu, trang_thai, ngay_tao, ngay_muon, han_tra)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING ma_phieu_muon`,
      [d.ma_doc_gia, d.ma_thu_thu || null, d.trang_thai, d.ngay_tao, d.ngay_muon || null, d.han_tra || null]
    );
    return rows[0].ma_phieu_muon;
  },

  async insertDetails(client, id, bookIds) {
    for (const bookId of bookIds) {
      await client.query('INSERT INTO chi_tiet_phieu_muon (ma_phieu_muon, ma_sach) VALUES ($1, $2)', [id, bookId]);
    }
  },

  async setApproved(client, id, { ma_thu_thu }) {
    await client.query(
      `UPDATE phieu_muon SET trang_thai = 'Chờ nhận sách', ma_thu_thu = $2 WHERE ma_phieu_muon = $1`, [id, ma_thu_thu]);
  },

  async setHandedOver(client, id, { ma_thu_thu, ngay_muon, han_tra }) {
    await client.query(
      `UPDATE phieu_muon SET trang_thai = 'Đang mượn', ma_thu_thu = $2, ngay_muon = $3, han_tra = $4
       WHERE ma_phieu_muon = $1`, [id, ma_thu_thu, ngay_muon, han_tra]);
  },

  async setRejected(client, id, maThuThu, reason) {
    await client.query(
      `UPDATE phieu_muon SET trang_thai = 'Từ chối', ma_thu_thu = $2, ly_do_tu_choi = $3 WHERE ma_phieu_muon = $1`,
      [id, maThuThu, reason]);
  },

  async setStatus(client, id, status) {
    await client.query('UPDATE phieu_muon SET trang_thai = $2 WHERE ma_phieu_muon = $1', [id, status]);
  },

  async setReturned(client, id, { ngay_tra, tien_phat }) {
    await client.query(
      `UPDATE phieu_muon SET trang_thai = 'Đã trả', ngay_tra_thuc_te = $2, tien_phat = $3 WHERE ma_phieu_muon = $1`,
      [id, ngay_tra, tien_phat]);
  },

  // ---- Thống kê, nhắc hạn (trang chủ thủ thư) ----
  async libraryStats() {
    const { rows } = await db.query(
      `SELECT (SELECT COUNT(*) FROM sach WHERE trang_thai = 'Đang lưu hành') AS dau_sach,
              (SELECT COALESCE(SUM(tong_so_luong), 0) FROM sach WHERE trang_thai = 'Đang lưu hành') AS tong_sach,
              (SELECT COALESCE(SUM(so_luong_con), 0) FROM sach WHERE trang_thai = 'Đang lưu hành') AS sach_con,
              (SELECT COUNT(*) FROM doc_gia WHERE trang_thai = 'Hoạt động') AS doc_gia,
              (SELECT COUNT(*) FROM phieu_muon WHERE trang_thai = 'Chờ duyệt') AS cho_duyet,
              (SELECT COUNT(*) FROM phieu_muon WHERE trang_thai = 'Chờ xác nhận trả') AS cho_tra,
              (SELECT COUNT(*) FROM doc_gia WHERE yeu_cau_xoa AND trang_thai = 'Hoạt động') AS yeu_cau_xoa`);
    return rows[0];
  },

  /** Phiếu chưa trả quá hạn, hoặc sắp đến hạn trong vòng `days` ngày (kèm độc giả, sách). */
  async overdue(today) {
    const { rows } = await db.query(
      `SELECT p.*, d.ho_ten AS ten_doc_gia, ${COUNT_SQL} AS so_cuon, ${TITLES_SQL} AS ds_sach
       FROM phieu_muon p JOIN doc_gia d ON d.ma_doc_gia = p.ma_doc_gia
       WHERE p.trang_thai = ANY($1) AND p.han_tra < $2 ORDER BY p.han_tra, p.ma_phieu_muon`, [HELD, today]);
    return rows;
  },

  async dueSoon(today, toDate, readerCode = null) {
    const { rows } = await db.query(
      `SELECT p.*, d.ho_ten AS ten_doc_gia, ${COUNT_SQL} AS so_cuon, ${TITLES_SQL} AS ds_sach
       FROM phieu_muon p JOIN doc_gia d ON d.ma_doc_gia = p.ma_doc_gia
       WHERE p.trang_thai = 'Đang mượn' AND p.han_tra BETWEEN $1 AND $2
         AND p.ma_doc_gia = COALESCE($3, p.ma_doc_gia)
       ORDER BY p.han_tra, p.ma_phieu_muon`, [today, toDate, readerCode]);
    return rows;
  },

  /** Số lượt mượn (số phiếu đã được giao sách) theo ngày hoặc tháng trong khoảng. */
  async borrowCounts(unit, fromDate, toDate) {
    const { rows } = await db.query(
      `SELECT date_trunc($1, ngay_muon)::date AS ky, COUNT(*) AS so_luot
       FROM phieu_muon WHERE ngay_muon BETWEEN $2 AND $3
       GROUP BY 1 ORDER BY 1`, [unit, fromDate, toDate]);
    return rows;
  },
};

module.exports = Loan;
