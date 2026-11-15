// Tính tiền phạt và trạng thái quá hạn. Hàm thuần, không truy cập DB: mức phạt truyền vào từ bảng THAM_SO.
const { diffDays } = require('../utils/date');

// Phiếu đã giao sách cho độc giả nhưng chưa nhận lại: tính là "chưa trả".
const HELD_STATUSES = ['Đang mượn', 'Chờ xác nhận trả'];

const FineService = {
  HELD_STATUSES,

  /** Số ngày trễ = Ngày trả - Hạn trả (không âm). */
  daysLate(hanTra, ngayTra) {
    if (!hanTra || !ngayTra) return 0;
    return Math.max(0, diffDays(hanTra, ngayTra));
  },

  /** Tiền phạt = Số ngày trễ × Mức phạt mỗi ngày × Số cuốn trong phiếu. */
  calculateFine({ hanTra, ngayTra, soCuon, mucPhat }) {
    return FineService.daysLate(hanTra, ngayTra) * mucPhat * soCuon;
  },

  /** Phiếu quá hạn: chưa trả và ngày hiện tại > hạn trả (không lưu, tính khi cần). */
  isOverdue(status, hanTra, today) {
    return HELD_STATUSES.includes(status) && !!hanTra && today > hanTra;
  },

  /** Thông tin quá hạn và tiền phạt tạm tính cho phiếu chưa trả. */
  overdueInfo(loan, mucPhat, today) {
    const quaHan = FineService.isOverdue(loan.trang_thai, loan.han_tra, today);
    const soNgayTre = quaHan ? FineService.daysLate(loan.han_tra, today) : 0;
    const tienPhatTamTinh = quaHan
      ? FineService.calculateFine({ hanTra: loan.han_tra, ngayTra: today, soCuon: Number(loan.so_cuon), mucPhat })
      : 0;
    return { quaHan, soNgayTre, tienPhatTamTinh };
  },

  /** Gắn thông tin quá hạn / phạt tạm tính vào từng dòng phiếu (để hiển thị). */
  decorate(rows, mucPhat, today) {
    return rows.map((row) => ({ ...row, ...FineService.overdueInfo(row, mucPhat, today) }));
  },
};

module.exports = FineService;
