// Nạp dữ liệu mẫu. CẢNH BÁO: xóa toàn bộ dữ liệu hiện có trong 9 bảng.
const bcrypt = require('bcrypt');
const { pool, withTransaction } = require('../src/config/db');

const BCRYPT_ROUNDS = 10;

/** Chuỗi ngày YYYY-MM-DD lệch n ngày so với hôm nay (giờ Việt Nam). */
function day(offset) {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }).format(d);
}

const authors = [
  'Nguyễn Nhật Ánh', 'Tô Hoài', 'Nam Cao', 'Nguyễn Du', 'Dale Carnegie',
  'Yuval Noah Harari', 'Robert C. Martin', 'Thomas H. Cormen', 'Paulo Coelho', 'Stephen Hawking',
];

const categories = [
  ['Văn học', 'Tiểu thuyết, truyện ngắn, thơ'],
  ['Kỹ năng sống', 'Sách phát triển bản thân và kỹ năng mềm'],
  ['Lịch sử', 'Sách lịch sử và văn minh nhân loại'],
  ['Công nghệ thông tin', 'Lập trình, thuật toán, kiến trúc phần mềm'],
  ['Khoa học', 'Khoa học tự nhiên và vũ trụ'],
  ['Thiếu nhi', 'Truyện và sách dành cho thiếu nhi'],
];

// [tên sách, chỉ số tác giả (1-10), chỉ số thể loại (1-6), tổng số lượng]
const books = [
  ['Cho tôi xin một vé đi tuổi thơ', 1, 6, 5], ['Mắt biếc', 1, 1, 4], ['Tôi thấy hoa vàng trên cỏ xanh', 1, 1, 5],
  ['Kính vạn hoa', 1, 6, 3], ['Dế Mèn phiêu lưu ký', 2, 6, 5], ['Chuyện Dế Mèn và bạn', 2, 6, 3],
  ['Chí Phèo', 3, 1, 4], ['Lão Hạc', 3, 1, 4], ['Đôi mắt', 3, 1, 3],
  ['Truyện Kiều', 4, 1, 5], ['Đắc nhân tâm', 5, 2, 5], ['Quẳng gánh lo đi và vui sống', 5, 2, 4],
  ['Sapiens: Lược sử loài người', 6, 3, 4], ['Homo Deus', 6, 3, 3], ['21 bài học cho thế kỷ 21', 6, 3, 3],
  ['Clean Code', 7, 4, 4], ['Clean Architecture', 7, 4, 3], ['The Clean Coder', 7, 4, 3],
  ['Introduction to Algorithms', 8, 4, 5], ['Nhập môn thuật toán', 8, 4, 3], ['Nhà giả kim', 9, 1, 5],
  ['Veronika quyết định chết', 9, 1, 3], ['Bên bờ sông Piedra', 9, 1, 2], ['Lược sử thời gian', 10, 5, 4],
  ['Vũ trụ trong vỏ hạt dẻ', 10, 5, 3], ['Những vấn đề lớn', 10, 5, 3], ['Xin chào, tôi là lập trình viên', 7, 4, 2],
  ['Lịch sử tư tưởng nhân loại', 6, 3, 2], ['Nghệ thuật thuyết phục', 5, 2, 3], ['Tuổi thơ dữ dội', 2, 1, 4],
];

const readers = [
  ['DG001', 'Nguyễn Văn An'], ['DG002', 'Trần Thị Bình'], ['DG003', 'Lê Hoàng Cường'],
  ['DG004', 'Phạm Minh Dũng'], ['DG005', 'Võ Thị Em'], ['DG006', 'Đặng Quốc Phong'],
  ['DG007', 'Bùi Thanh Giang'], ['DG008', 'Hoàng Gia Huy'], ['DG009', 'Ngô Thị Kim'],
  ['DG010', 'Đỗ Anh Khoa'], ['DG011', 'Lý Mỹ Linh'], ['DG012', 'Phan Văn Minh'],
  ['DG013', 'Trương Thị Nga'], ['DG014', 'Dương Quang Phúc'], ['DG015', 'Vũ Thị Quỳnh'],
];

// [mã độc giả, mã thủ thư, ngày tạo, ngày mượn, hạn trả, ngày trả, trạng thái, tiền phạt, lý do từ chối, [mã sách]]
const loans = [
  ['DG001', 'TT001', -30, -30, -16, -18, 'Đã trả', 0, null, [1, 2]],
  ['DG002', 'TT001', -40, -40, -26, -22, 'Đã trả', 40000, null, [3, 4]], // trễ 4 ngày x 5.000 x 2 cuốn
  ['DG003', 'TT001', -20, -20, -6, null, 'Đang mượn', 0, null, [5, 6, 7]], // quá hạn 6 ngày
  ['DG004', 'TT002', -17, -17, -3, null, 'Đang mượn', 0, null, [8]], // quá hạn 3 ngày
  ['DG005', 'TT001', -12, -12, 2, null, 'Đang mượn', 0, null, [9, 10]], // sắp đến hạn
  ['DG006', 'TT002', -14, -14, 0, null, 'Đang mượn', 0, null, [11]], // hạn trả là hôm nay
  ['DG007', 'TT001', -3, -3, 11, null, 'Đang mượn', 0, null, [12, 13]],
  ['DG008', null, -1, null, null, null, 'Chờ duyệt', 0, null, [14, 15]],
  ['DG009', null, 0, null, null, null, 'Chờ duyệt', 0, null, [16]],
  ['DG010', 'TT002', -10, -10, 4, null, 'Chờ xác nhận trả', 0, null, [17, 18]],
  ['DG011', 'TT001', -5, null, null, null, 'Từ chối', 0, 'Độc giả đang có phiếu quá hạn chưa trả', [19]],
  ['DG012', null, -4, null, null, null, 'Đã hủy', 0, null, [20]],
  ['DG001', 'TT002', -2, -2, 12, null, 'Đang mượn', 0, null, [21]],
  ['DG013', 'TT001', -1, null, null, null, 'Chờ nhận sách', 0, null, [22]],
];

async function main() {
  const hash = {};
  const accounts = [
    ['TT001', 'Thủ thư'], ['TT002', 'Thủ thư'], ...readers.map((r) => [r[0], 'Độc giả']),
  ];
  for (const [ma] of accounts) hash[ma] = await bcrypt.hash(ma, BCRYPT_ROUNDS);

  await withTransaction(async (c) => {
    await c.query(`TRUNCATE chi_tiet_phieu_muon, phieu_muon, tai_khoan, doc_gia, thu_thu,
                   sach, the_loai, tac_gia, tham_so RESTART IDENTITY CASCADE`);

    await c.query(
      `INSERT INTO tham_so (ten_tham_so, gia_tri, mo_ta) VALUES
       ('so_ngay_muon', 14, 'Số ngày được mượn tính từ ngày giao sách'),
       ('so_cuon_toi_da', 5, 'Số cuốn tối đa mỗi độc giả được mượn cùng lúc'),
       ('muc_phat_moi_ngay', 5000, 'Mức phạt (VNĐ) mỗi ngày trễ cho mỗi cuốn'),
       ('so_ngay_nhac_han', 3, 'Nhắc hạn khi còn không quá số ngày này')`
    );

    for (const name of authors) await c.query('INSERT INTO tac_gia (ho_ten) VALUES ($1)', [name]);
    for (const [name, desc] of categories) {
      await c.query('INSERT INTO the_loai (ten_the_loai, mo_ta) VALUES ($1, $2)', [name, desc]);
    }
    for (let i = 0; i < books.length; i++) {
      const [title, author, category, total] = books[i];
      const isbn = `978604${String(100000 + i * 37).padStart(7, '0')}`;
      await c.query(
        `INSERT INTO sach (ten_sach, ma_tac_gia, ma_the_loai, isbn, tong_so_luong, so_luong_con)
         VALUES ($1, $2, $3, $4, $5, $5)`,
        [title, author, category, isbn, total]
      );
    }

    await c.query(`INSERT INTO thu_thu (ma_thu_thu, ho_ten) VALUES ('TT001','Nguyễn Thị Thư'), ('TT002','Trần Văn Quản')`);
    for (const [ma, name] of readers) {
      const inactive = ma === 'DG015';
      await c.query(
        `INSERT INTO doc_gia (ma_doc_gia, ho_ten, dia_chi, email, so_dien_thoai, yeu_cau_xoa, trang_thai)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [ma, name, `${10 + Number(ma.slice(2))} Đường Số ${ma.slice(2)}, TP.HCM`,
          `${ma.toLowerCase()}@student.example.edu.vn`, `0900000${ma.slice(2)}`,
          ma === 'DG014', inactive ? 'Ngừng hoạt động' : 'Hoạt động']
      );
    }

    for (const [ma, role] of accounts) {
      const isLibrarian = role === 'Thủ thư';
      await c.query(
        `INSERT INTO tai_khoan (vai_tro, ma_doc_gia, ma_thu_thu, mat_khau_hash, phai_doi_mat_khau)
         VALUES ($1, $2, $3, $4, $5)`,
        [role, isLibrarian ? null : ma, isLibrarian ? ma : null, hash[ma], !isLibrarian]
      );
    }

    for (const [reader, librarian, created, borrowed, due, returned, status, fine, reason, bookIds] of loans) {
      const off = (n) => (n === null ? null : day(n));
      const { rows } = await c.query(
        `INSERT INTO phieu_muon (ma_doc_gia, ma_thu_thu, ngay_tao, ngay_muon, han_tra, ngay_tra_thuc_te,
                                 trang_thai, tien_phat, ly_do_tu_choi)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING ma_phieu_muon`,
        [reader, librarian, off(created), off(borrowed), off(due), off(returned), status, fine, reason]
      );
      for (const bookId of bookIds) {
        await c.query('INSERT INTO chi_tiet_phieu_muon (ma_phieu_muon, ma_sach) VALUES ($1, $2)',
          [rows[0].ma_phieu_muon, bookId]);
      }
    }

    // Kho phải khớp: trừ các cuốn đang nằm trong phiếu Đang mượn / Chờ xác nhận trả
    await c.query(
      `UPDATE sach s SET so_luong_con = s.tong_so_luong - COALESCE((
         SELECT COUNT(*) FROM chi_tiet_phieu_muon ct
         JOIN phieu_muon p ON p.ma_phieu_muon = ct.ma_phieu_muon
         WHERE ct.ma_sach = s.ma_sach AND p.trang_thai IN ('Chờ nhận sách', 'Đang mượn', 'Chờ xác nhận trả')), 0)`
    );
  });

  console.log('Seed xong: 2 thủ thư, 15 độc giả, 10 tác giả, 6 thể loại, 30 sách, 14 phiếu mượn.');
  console.log('Đăng nhập thử: TT001/TT001 (thủ thư), DG001/DG001 (độc giả, phải đổi mật khẩu lần đầu).');
}

main()
  .catch((err) => {
    console.error('Seed thất bại:', err.message);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
