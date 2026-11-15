const FineService = require('../src/services/FineService');

describe('FineService.daysLate', () => {
  test('trả đúng hạn hoặc sớm hơn: 0 ngày trễ', () => {
    expect(FineService.daysLate('2026-03-10', '2026-03-10')).toBe(0);
    expect(FineService.daysLate('2026-03-10', '2026-03-05')).toBe(0);
  });

  test('trễ 4 ngày', () => {
    expect(FineService.daysLate('2026-03-10', '2026-03-14')).toBe(4);
  });

  test('tính đúng khi qua tháng và năm nhuận', () => {
    expect(FineService.daysLate('2028-02-27', '2028-03-01')).toBe(3);
    expect(FineService.daysLate('2026-12-30', '2027-01-02')).toBe(3);
  });

  test('thiếu ngày thì không phạt', () => {
    expect(FineService.daysLate(null, '2026-03-14')).toBe(0);
  });
});

describe('FineService.calculateFine', () => {
  test('= số ngày trễ × mức phạt × số cuốn', () => {
    expect(FineService.calculateFine({ hanTra: '2026-03-10', ngayTra: '2026-03-14', soCuon: 2, mucPhat: 5000 })).toBe(40000);
  });

  test('đúng hạn thì tiền phạt bằng 0', () => {
    expect(FineService.calculateFine({ hanTra: '2026-03-10', ngayTra: '2026-03-10', soCuon: 5, mucPhat: 5000 })).toBe(0);
  });

  test('mức phạt lấy từ tham số, không cố định 5.000', () => {
    expect(FineService.calculateFine({ hanTra: '2026-03-10', ngayTra: '2026-03-11', soCuon: 3, mucPhat: 2000 })).toBe(6000);
  });
});

describe('FineService.isOverdue', () => {
  test('quá hạn khi ngày hiện tại > hạn trả (đúng ngày hạn thì chưa quá hạn)', () => {
    expect(FineService.isOverdue('Đang mượn', '2026-03-10', '2026-03-10')).toBe(false);
    expect(FineService.isOverdue('Đang mượn', '2026-03-10', '2026-03-11')).toBe(true);
  });

  test('phiếu chờ xác nhận trả vẫn tính quá hạn vì sách chưa về kho', () => {
    expect(FineService.isOverdue('Chờ xác nhận trả', '2026-03-10', '2026-03-11')).toBe(true);
  });

  test('phiếu đã trả, chờ duyệt, từ chối, đã hủy không bao giờ quá hạn', () => {
    for (const status of ['Đã trả', 'Chờ duyệt', 'Từ chối', 'Đã hủy']) {
      expect(FineService.isOverdue(status, '2026-03-10', '2026-04-10')).toBe(false);
    }
  });
});

describe('FineService.overdueInfo (phạt tạm tính)', () => {
  test('phiếu quá hạn 6 ngày, 3 cuốn', () => {
    const info = FineService.overdueInfo(
      { trang_thai: 'Đang mượn', han_tra: '2026-03-04', so_cuon: 3 }, 5000, '2026-03-10');
    expect(info).toEqual({ quaHan: true, soNgayTre: 6, tienPhatTamTinh: 90000 });
  });

  test('phiếu chưa quá hạn không có phạt tạm tính', () => {
    const info = FineService.overdueInfo(
      { trang_thai: 'Đang mượn', han_tra: '2026-03-12', so_cuon: 3 }, 5000, '2026-03-10');
    expect(info).toEqual({ quaHan: false, soNgayTre: 0, tienPhatTamTinh: 0 });
  });
});
