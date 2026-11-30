const { createBorrowService } = require('../src/services/BorrowService');
const { ValidationError, BusinessError } = require('../src/utils/errors');

const ACTIVE = ['Chờ duyệt', 'Chờ nhận sách', 'Đang mượn', 'Chờ xác nhận trả'];
const HELD = ['Đang mượn', 'Chờ xác nhận trả'];

/** Thế giới giả trong bộ nhớ; withTransaction khôi phục trạng thái nếu có lỗi (giống ROLLBACK). */
function makeWorld({ today = '2026-03-10' } = {}) {
  const state = {
    settings: { so_ngay_muon: 14, so_cuon_toi_da: 5, muc_phat_moi_ngay: 5000, so_ngay_nhac_han: 3 },
    books: {},
    readers: { DG001: { ma_doc_gia: 'DG001', trang_thai: 'Hoạt động' }, DG002: { ma_doc_gia: 'DG002', trang_thai: 'Hoạt động' } },
    loans: [],
    details: [],
    nextId: 1,
  };
  for (let i = 1; i <= 10; i++) {
    state.books[i] = { ma_sach: i, ten_sach: `Sách ${i}`, trang_thai: 'Đang lưu hành', tong_so_luong: 3, so_luong_con: 3 };
  }
  const ctx = { today };

  const Loan = {
    lockById: async (c, id) => state.loans.find((l) => l.ma_phieu_muon === id) || null,
    bookIds: async (c, id) => state.details.filter((d) => d.id === id).map((d) => d.book).sort((a, b) => a - b),
    countActiveBooks: async (c, code, except) => state.details.filter((d) => {
      const l = state.loans.find((x) => x.ma_phieu_muon === d.id);
      return l.ma_doc_gia === code && ACTIVE.includes(l.trang_thai) && l.ma_phieu_muon !== except;
    }).length,
    hasOverdue: async (c, code, t) => state.loans.some((l) => l.ma_doc_gia === code && HELD.includes(l.trang_thai) && l.han_tra < t),
    insert: async (c, d) => {
      const id = state.nextId++;
      state.loans.push({ ma_phieu_muon: id, ma_thu_thu: null, ngay_muon: null, han_tra: null, tien_phat: 0, ...d });
      return id;
    },
    insertDetails: async (c, id, ids) => ids.forEach((book) => state.details.push({ id, book })),
    deleteDetails: async (c, id) => { state.details = state.details.filter((d) => d.id !== id); },
    activeBookIds: async (c, code, except) => state.details.filter((d) => {
      const l = state.loans.find((x) => x.ma_phieu_muon === d.id);
      return l.ma_doc_gia === code && ACTIVE.includes(l.trang_thai) && l.ma_phieu_muon !== except;
    }).map((d) => d.book),
    setApproved: async (c, id, d) => Object.assign(state.loans.find((l) => l.ma_phieu_muon === id), d, { trang_thai: 'Chờ nhận sách' }),
    setHandedOver: async (c, id, d) => Object.assign(state.loans.find((l) => l.ma_phieu_muon === id), d, { trang_thai: 'Đang mượn' }),
    setRejected: async (c, id, thuThu, reason) => Object.assign(state.loans.find((l) => l.ma_phieu_muon === id),
      { trang_thai: 'Từ chối', ma_thu_thu: thuThu, ly_do_tu_choi: reason }),
    setStatus: async (c, id, status) => { state.loans.find((l) => l.ma_phieu_muon === id).trang_thai = status; },
    setReturned: async (c, id, d) => Object.assign(state.loans.find((l) => l.ma_phieu_muon === id),
      { trang_thai: 'Đã trả', ngay_tra_thuc_te: d.ngay_tra, tien_phat: d.tien_phat }),
  };
  const Book = {
    lockMany: async (c, ids) => ids.filter((i) => state.books[i]).sort((a, b) => a - b).map((i) => state.books[i]),
    adjustStock: async (c, ids, delta) => ids.forEach((i) => { state.books[i].so_luong_con += delta; }),
  };
  const Reader = { lockById: async (c, code) => state.readers[code] || null };
  const Setting = { getAll: async () => ({ ...state.settings }) };
  const withTransaction = async (fn) => {
    const snapshot = JSON.stringify({ books: state.books, loans: state.loans, details: state.details, nextId: state.nextId });
    try {
      return await fn({});
    } catch (err) {
      Object.assign(state, JSON.parse(snapshot));
      throw err;
    }
  };
  const service = createBorrowService({ withTransaction, Loan, Book, Reader, Setting, today: () => ctx.today });

  /** Thêm nhanh một phiếu có sẵn vào thế giới giả. */
  const seedLoan = (reader, status, bookIds, extra = {}) => {
    const id = state.nextId++;
    state.loans.push({ ma_phieu_muon: id, ma_doc_gia: reader, trang_thai: status, ma_thu_thu: null, han_tra: null, tien_phat: 0, ...extra });
    bookIds.forEach((book) => state.details.push({ id, book }));
    if (['Chờ nhận sách', 'Đang mượn', 'Chờ xác nhận trả'].includes(status)) bookIds.forEach((b) => { state.books[b].so_luong_con -= 1; });
    return id;
  };
  return { state, ctx, service, seedLoan };
}

const errorsOf = async (promise) => {
  try { await promise; } catch (err) { if (err instanceof ValidationError) return err.errors; throw err; }
  return null;
};

describe('BorrowService.createRequest', () => {
  test('tạo phiếu Chờ duyệt và CHƯA trừ kho', async () => {
    const { service, state } = makeWorld();
    const id = await service.createRequest('DG001', ['1', '2']);
    const loan = state.loans.find((l) => l.ma_phieu_muon === id);
    expect(loan).toMatchObject({ trang_thai: 'Chờ duyệt', ma_doc_gia: 'DG001', ngay_tao: '2026-03-10', ngay_muon: null });
    expect(state.books[1].so_luong_con).toBe(3);
    expect(state.details).toHaveLength(2);
  });

  test('không chọn sách nào bị từ chối', async () => {
    const { service } = makeWorld();
    expect(await errorsOf(service.createRequest('DG001', []))).toEqual(['Vui lòng chọn ít nhất một cuốn sách.']);
  });

  test('mỗi đầu sách chỉ 1 cuốn: trùng mã bị từ chối', async () => {
    const { service } = makeWorld();
    expect((await errorsOf(service.createRequest('DG001', [1, '1']))).join()).toMatch(/chỉ được mượn 1 cuốn/);
  });

  test('sách hết trong kho bị từ chối', async () => {
    const { service, state } = makeWorld();
    state.books[1].so_luong_con = 0;
    expect((await errorsOf(service.createRequest('DG001', [1]))).join()).toMatch(/Sách 1.*hết trong kho/);
  });

  test('sách ngừng lưu hành bị từ chối', async () => {
    const { service, state } = makeWorld();
    state.books[2].trang_thai = 'Ngừng lưu hành';
    expect((await errorsOf(service.createRequest('DG001', [2]))).join()).toMatch(/ngừng lưu hành/);
  });

  test('sách không tồn tại bị từ chối', async () => {
    const { service } = makeWorld();
    expect((await errorsOf(service.createRequest('DG001', [999]))).join()).toMatch(/không tồn tại/);
  });

  test('độc giả có phiếu quá hạn chưa trả không được mượn', async () => {
    const { service, seedLoan } = makeWorld();
    seedLoan('DG001', 'Đang mượn', [5], { han_tra: '2026-03-09' });
    expect((await errorsOf(service.createRequest('DG001', [1]))).join()).toMatch(/quá hạn/);
  });

  test('phiếu đúng ngày hạn trả thì chưa bị coi là quá hạn', async () => {
    const { service, seedLoan } = makeWorld();
    seedLoan('DG001', 'Đang mượn', [5], { han_tra: '2026-03-10' });
    await expect(service.createRequest('DG001', [1])).resolves.toBeGreaterThan(0);
  });

  test('phiếu Chờ xác nhận trả đã quá hạn vẫn chặn mượn mới', async () => {
    const { service, seedLoan } = makeWorld();
    seedLoan('DG001', 'Chờ xác nhận trả', [5], { han_tra: '2026-03-01' });
    expect((await errorsOf(service.createRequest('DG001', [1]))).join()).toMatch(/quá hạn/);
  });

  test('quá hạn của độc giả khác không ảnh hưởng', async () => {
    const { service, seedLoan } = makeWorld();
    seedLoan('DG002', 'Đang mượn', [5], { han_tra: '2026-03-01' });
    await expect(service.createRequest('DG001', [1])).resolves.toBeGreaterThan(0);
  });

  test('giới hạn 5 cuốn tính cả phiếu đang mượn và yêu cầu đang chờ duyệt', async () => {
    const { service, seedLoan } = makeWorld();
    seedLoan('DG001', 'Đang mượn', [5, 6], { han_tra: '2026-03-20' });
    seedLoan('DG001', 'Chờ duyệt', [7]);
    expect((await errorsOf(service.createRequest('DG001', [1, 2, 3]))).join()).toMatch(/vượt quá tối đa 5/);
    await expect(service.createRequest('DG001', [1, 2])).resolves.toBeGreaterThan(0);
  });

  test('phiếu đã trả/hủy/từ chối không tính vào giới hạn', async () => {
    const { service, seedLoan } = makeWorld();
    seedLoan('DG001', 'Đã trả', [5, 6, 7]);
    seedLoan('DG001', 'Đã hủy', [8]);
    seedLoan('DG001', 'Từ chối', [9]);
    await expect(service.createRequest('DG001', [1, 2, 3, 4, 10])).resolves.toBeGreaterThan(0);
  });

  test('giới hạn số cuốn đọc từ tham số, không cố định 5', async () => {
    const { service, state } = makeWorld();
    state.settings.so_cuon_toi_da = 2;
    expect((await errorsOf(service.createRequest('DG001', [1, 2, 3]))).join()).toMatch(/vượt quá tối đa 2/);
  });

  test('độc giả ngừng hoạt động không được mượn', async () => {
    const { service, state } = makeWorld();
    state.readers.DG001.trang_thai = 'Ngừng hoạt động';
    expect((await errorsOf(service.createRequest('DG001', [1]))).join()).toMatch(/ngừng hoạt động/);
  });

  test('quá hạn thì dừng ngay, không báo thêm lỗi hạn mức hay kho', async () => {
    const { service, state, seedLoan } = makeWorld();
    state.books[1].so_luong_con = 0;
    seedLoan('DG001', 'Đang mượn', [5, 6, 7, 8, 9], { han_tra: '2026-03-01' });
    expect(await errorsOf(service.createRequest('DG001', [1]))).toEqual(['Độc giả đang có phiếu mượn quá hạn chưa trả.']);
  });

  test('tài khoản ngừng hoạt động thì dừng trước cả kiểm tra quá hạn', async () => {
    const { service, state, seedLoan } = makeWorld();
    state.readers.DG001.trang_thai = 'Ngừng hoạt động';
    seedLoan('DG001', 'Đang mượn', [5], { han_tra: '2026-03-01' });
    expect(await errorsOf(service.createRequest('DG001', [1]))).toEqual(['Tài khoản độc giả đã ngừng hoạt động.']);
  });

  test('vượt hạn mức thì dừng, không báo lỗi kho', async () => {
    const { service, state } = makeWorld();
    state.settings.so_cuon_toi_da = 1;
    state.books[1].so_luong_con = 0;
    const errors = await errorsOf(service.createRequest('DG001', [1, 2]));
    expect(errors).toHaveLength(1);
    expect(errors[0]).toMatch(/vượt quá tối đa 1/);
  });

  test('báo đủ mọi lỗi về sách cùng lúc', async () => {
    const { service, state } = makeWorld();
    state.books[1].so_luong_con = 0;
    state.books[2].trang_thai = 'Ngừng lưu hành';
    expect(await errorsOf(service.createRequest('DG001', [1, 2]))).toHaveLength(2);
  });

  test.each(['Chờ duyệt', 'Chờ nhận sách', 'Đang mượn', 'Chờ xác nhận trả'])(
    'không mượn trùng đầu sách đang nằm trong phiếu %s', async (status) => {
      const { service, seedLoan } = makeWorld();
      seedLoan('DG001', status, [1], { han_tra: '2026-03-20' });
      expect((await errorsOf(service.createRequest('DG001', [1]))).join()).toMatch(/Sách 1.*đang mượn hoặc chờ/);
    });

  test('đầu sách đã trả thì mượn lại được', async () => {
    const { service, seedLoan } = makeWorld();
    seedLoan('DG001', 'Đã trả', [1]);
    await expect(service.createRequest('DG001', [1])).resolves.toBeGreaterThan(0);
  });

  test('phiếu Chờ nhận sách tính vào hạn mức', async () => {
    const { service, seedLoan } = makeWorld();
    seedLoan('DG001', 'Chờ nhận sách', [5, 6, 7, 8, 9]);
    expect((await errorsOf(service.createRequest('DG001', [1]))).join()).toMatch(/vượt quá tối đa 5/);
  });
});

describe('BorrowService.approve', () => {
  test('giữ sách: trừ kho, Chờ nhận sách, chưa có ngày mượn và hạn trả, ghi thủ thư', async () => {
    const { service, state } = makeWorld();
    const id = await service.createRequest('DG001', [1, 2]);
    await service.approve(id, 'TT001');
    expect(state.loans[0]).toMatchObject({ trang_thai: 'Chờ nhận sách', ma_thu_thu: 'TT001', ngay_muon: null, han_tra: null });
    expect(state.books[1].so_luong_con).toBe(2);
    expect(state.books[2].so_luong_con).toBe(2);
  });

  test('kiểm tra lại điều kiện: sách hết khi duyệt thì không duyệt và không đổi gì (rollback)', async () => {
    const { service, state } = makeWorld();
    const id = await service.createRequest('DG001', [1, 2]);
    state.books[2].so_luong_con = 0;
    expect((await errorsOf(service.approve(id, 'TT001'))).join()).toMatch(/Sách 2.*hết/);
    expect(state.loans[0].trang_thai).toBe('Chờ duyệt');
    expect(state.books[1].so_luong_con).toBe(3);
  });

  test('độc giả đã quá hạn giữa lúc chờ duyệt thì không duyệt được', async () => {
    const { service, seedLoan } = makeWorld();
    const id = await service.createRequest('DG001', [1]);
    seedLoan('DG001', 'Đang mượn', [5], { han_tra: '2026-03-01' });
    expect((await errorsOf(service.approve(id, 'TT001'))).join()).toMatch(/quá hạn/);
  });

  test('chỉ duyệt phiếu Chờ duyệt (không duyệt hai lần)', async () => {
    const { service } = makeWorld();
    const id = await service.createRequest('DG001', [1]);
    await service.approve(id, 'TT001');
    await expect(service.approve(id, 'TT001')).rejects.toBeInstanceOf(BusinessError);
  });

  test('phiếu không tồn tại', async () => {
    const { service } = makeWorld();
    await expect(service.approve(99, 'TT001')).rejects.toBeInstanceOf(BusinessError);
  });
});

describe('BorrowService.reject', () => {
  test('bắt buộc có lý do', async () => {
    const { service } = makeWorld();
    const id = await service.createRequest('DG001', [1]);
    expect((await errorsOf(service.reject(id, 'TT001', '   '))).join()).toMatch(/lý do/);
  });

  test('từ chối: ghi lý do và không trừ kho', async () => {
    const { service, state } = makeWorld();
    const id = await service.createRequest('DG001', [1]);
    await service.reject(id, 'TT001', 'Sách dành cho đọc tại chỗ');
    expect(state.loans[0]).toMatchObject({ trang_thai: 'Từ chối', ly_do_tu_choi: 'Sách dành cho đọc tại chỗ', ma_thu_thu: 'TT001' });
    expect(state.books[1].so_luong_con).toBe(3);
  });

  test('không từ chối phiếu đã duyệt', async () => {
    const { service } = makeWorld();
    const id = await service.createRequest('DG001', [1]);
    await service.approve(id, 'TT001');
    await expect(service.reject(id, 'TT001', 'x')).rejects.toBeInstanceOf(BusinessError);
  });
});

describe('BorrowService.createDirect', () => {
  test('lập phiếu trực tiếp: Đang mượn ngay, trừ kho, hạn +14 ngày', async () => {
    const { service, state } = makeWorld();
    const id = await service.createDirect('DG001', [3, 4], 'TT002');
    expect(state.loans.find((l) => l.ma_phieu_muon === id)).toMatchObject({
      trang_thai: 'Đang mượn', ma_thu_thu: 'TT002', ngay_muon: '2026-03-10', han_tra: '2026-03-24',
    });
    expect(state.books[3].so_luong_con).toBe(2);
    expect(state.books[4].so_luong_con).toBe(2);
  });

  test('áp dụng cùng điều kiện mượn', async () => {
    const { service, state } = makeWorld();
    state.books[3].so_luong_con = 0;
    expect((await errorsOf(service.createDirect('DG001', [3], 'TT001'))).join()).toMatch(/hết trong kho/);
    expect(state.loans).toHaveLength(0);
  });
});

describe('BorrowService.cancel', () => {
  test('độc giả hủy yêu cầu Chờ duyệt của mình (không đụng kho)', async () => {
    const { service, state } = makeWorld();
    const id = await service.createRequest('DG001', [1]);
    await service.cancel(id, { role: 'Độc giả', code: 'DG001' });
    expect(state.loans[0].trang_thai).toBe('Đã hủy');
    expect(state.books[1].so_luong_con).toBe(3);
  });

  test('độc giả hủy được phiếu Chờ nhận sách và sách trở về kho', async () => {
    const { service, state } = makeWorld();
    const id = await service.createRequest('DG001', [1]);
    await service.approve(id, 'TT001');
    await service.cancel(id, { role: 'Độc giả', code: 'DG001' });
    expect(state.loans[0].trang_thai).toBe('Đã hủy');
    expect(state.books[1].so_luong_con).toBe(3);
  });

  test('thủ thư hủy phiếu Chờ nhận sách thì hoàn kho', async () => {
    const { service, state } = makeWorld();
    const id = await service.createRequest('DG001', [1]);
    await service.approve(id, 'TT001');
    await service.cancel(id, { role: 'Thủ thư', code: 'TT001' });
    expect(state.books[1].so_luong_con).toBe(3);
  });

  test('không hủy phiếu đã quá hạn (giữ tiền phạt và kho)', async () => {
    const { service, state, ctx } = makeWorld();
    const id = await service.createDirect('DG001', [1], 'TT001');
    ctx.today = '2026-03-25';
    await expect(service.cancel(id, { role: 'Thủ thư', code: 'TT001' })).rejects.toThrow(/quá hạn/);
    expect(state.loans[0].trang_thai).toBe('Đang mượn');
    expect(state.books[1].so_luong_con).toBe(2);
  });

  test('độc giả không hủy được phiếu đã nhận sách', async () => {
    const { service } = makeWorld();
    const id = await service.createDirect('DG001', [1], 'TT001');
    await expect(service.cancel(id, { role: 'Độc giả', code: 'DG001' })).rejects.toBeInstanceOf(BusinessError);
  });

  test('độc giả không hủy được phiếu của người khác', async () => {
    const { service } = makeWorld();
    const id = await service.createRequest('DG001', [1]);
    await expect(service.cancel(id, { role: 'Độc giả', code: 'DG002' })).rejects.toBeInstanceOf(BusinessError);
  });

  test('thủ thư hủy phiếu Đang mượn thì hoàn kho', async () => {
    const { service, state } = makeWorld();
    const id = await service.createDirect('DG001', [1, 2], 'TT001');
    expect(state.books[1].so_luong_con).toBe(2);
    await service.cancel(id, { role: 'Thủ thư', code: 'TT001' });
    expect(state.loans[0].trang_thai).toBe('Đã hủy');
    expect(state.books[1].so_luong_con).toBe(3);
    expect(state.books[2].so_luong_con).toBe(3);
  });

  test('không hủy phiếu đã trả', async () => {
    const { service } = makeWorld();
    const id = await service.createDirect('DG001', [1], 'TT001');
    await service.confirmReturn(id);
    await expect(service.cancel(id, { role: 'Thủ thư', code: 'TT001' })).rejects.toBeInstanceOf(BusinessError);
  });
});

describe('BorrowService.requestReturn / confirmReturn', () => {
  test('yêu cầu trả: Chờ xác nhận trả, chưa cộng kho', async () => {
    const { service, state } = makeWorld();
    const id = await service.createDirect('DG001', [1], 'TT001');
    await service.requestReturn(id, 'DG001');
    expect(state.loans[0].trang_thai).toBe('Chờ xác nhận trả');
    expect(state.books[1].so_luong_con).toBe(2);
  });

  test('chỉ chủ phiếu mới gửi yêu cầu trả, và chỉ khi Đang mượn', async () => {
    const { service } = makeWorld();
    const id = await service.createDirect('DG001', [1], 'TT001');
    await expect(service.requestReturn(id, 'DG002')).rejects.toBeInstanceOf(BusinessError);
    await service.requestReturn(id, 'DG001');
    await expect(service.requestReturn(id, 'DG001')).rejects.toBeInstanceOf(BusinessError);
  });

  test('trả đúng hạn: cộng kho, ghi ngày trả, phạt 0', async () => {
    const { service, state, ctx } = makeWorld();
    const id = await service.createDirect('DG001', [1, 2], 'TT001');
    ctx.today = '2026-03-24'; // đúng hạn
    const result = await service.confirmReturn(id);
    expect(result).toEqual({ tienPhat: 0, soNgayTre: 0, soCuon: 2 });
    expect(state.loans[0]).toMatchObject({ trang_thai: 'Đã trả', ngay_tra_thuc_te: '2026-03-24', tien_phat: 0 });
    expect(state.books[1].so_luong_con).toBe(3);
    expect(state.books[2].so_luong_con).toBe(3);
  });

  test('trả trễ 4 ngày, 2 cuốn: phạt 4 × 5.000 × 2 = 40.000', async () => {
    const { service, state, ctx } = makeWorld();
    const id = await service.createDirect('DG001', [1, 2], 'TT001');
    ctx.today = '2026-03-28'; // hạn 24/3, trễ 4 ngày
    const result = await service.confirmReturn(id);
    expect(result).toEqual({ tienPhat: 40000, soNgayTre: 4, soCuon: 2 });
    expect(state.loans[0].tien_phat).toBe(40000);
  });

  test('mức phạt đọc từ tham số', async () => {
    const { service, state, ctx } = makeWorld();
    state.settings.muc_phat_moi_ngay = 1000;
    const id = await service.createDirect('DG001', [1], 'TT001');
    ctx.today = '2026-03-27';
    expect((await service.confirmReturn(id)).tienPhat).toBe(3000);
  });

  test('xác nhận trả được cả khi độc giả đã gửi yêu cầu trả', async () => {
    const { service, state } = makeWorld();
    const id = await service.createDirect('DG001', [1], 'TT001');
    await service.requestReturn(id, 'DG001');
    await service.confirmReturn(id);
    expect(state.loans[0].trang_thai).toBe('Đã trả');
  });

  test('không xác nhận trả hai lần, không xác nhận phiếu Chờ duyệt', async () => {
    const { service } = makeWorld();
    const id = await service.createDirect('DG001', [1], 'TT001');
    await service.confirmReturn(id);
    await expect(service.confirmReturn(id)).rejects.toBeInstanceOf(BusinessError);
    const pending = await service.createRequest('DG001', [2]);
    await expect(service.confirmReturn(pending)).rejects.toBeInstanceOf(BusinessError);
  });

  test('sau khi trả, độc giả mượn lại được và kho khớp', async () => {
    const { service, state, ctx } = makeWorld();
    const id = await service.createDirect('DG001', [1], 'TT001');
    ctx.today = '2026-03-30'; // trễ 6 ngày
    await service.confirmReturn(id);
    await expect(service.createRequest('DG001', [1])).resolves.toBeGreaterThan(0);
    expect(state.books[1].so_luong_con).toBe(3);
  });
});

describe('BorrowService.handOver', () => {
  const approved = async (world, ids = [1]) => {
    const id = await world.service.createRequest('DG001', ids);
    await world.service.approve(id, 'TT001');
    return id;
  };

  test('ngày mượn = ngày giao sách, hạn trả = +14 ngày, không trừ kho lần nữa', async () => {
    const world = makeWorld();
    const id = await approved(world);
    world.ctx.today = '2026-03-13';
    await world.service.handOver(id, 'TT002');
    expect(world.state.loans[0]).toMatchObject({
      trang_thai: 'Đang mượn', ma_thu_thu: 'TT002', ngay_muon: '2026-03-13', han_tra: '2026-03-27',
    });
    expect(world.state.books[1].so_luong_con).toBe(2);
  });

  test('số ngày mượn đọc từ tham số', async () => {
    const world = makeWorld();
    world.state.settings.so_ngay_muon = 7;
    const id = await approved(world);
    await world.service.handOver(id, 'TT001');
    expect(world.state.loans[0].han_tra).toBe('2026-03-17');
  });

  test('độc giả phát sinh quá hạn trong lúc chờ nhận thì không giao sách', async () => {
    const world = makeWorld();
    const id = await approved(world);
    world.seedLoan('DG001', 'Đang mượn', [5], { han_tra: '2026-03-01' });
    expect((await errorsOf(world.service.handOver(id, 'TT001'))).join()).toMatch(/quá hạn/);
    expect(world.state.loans[0].trang_thai).toBe('Chờ nhận sách');
  });

  test('độc giả đã ngừng hoạt động thì không giao sách', async () => {
    const world = makeWorld();
    const id = await approved(world);
    world.state.readers.DG001.trang_thai = 'Ngừng hoạt động';
    expect((await errorsOf(world.service.handOver(id, 'TT001'))).join()).toMatch(/ngừng hoạt động/);
  });

  test('chỉ giao sách cho phiếu Chờ nhận sách', async () => {
    const world = makeWorld();
    const id = await world.service.createRequest('DG001', [1]);
    await expect(world.service.handOver(id, 'TT001')).rejects.toBeInstanceOf(BusinessError);
  });

  test('phiếu Chờ nhận sách chưa xác nhận trả được', async () => {
    const world = makeWorld();
    const id = await approved(world);
    await expect(world.service.confirmReturn(id)).rejects.toBeInstanceOf(BusinessError);
  });
});

describe('BorrowService.revertReturn', () => {
  test('trả thiếu sách: đưa phiếu về Đang mượn, kho và hạn trả không đổi', async () => {
    const { service, state } = makeWorld();
    const id = await service.createDirect('DG001', [1], 'TT001');
    await service.requestReturn(id, 'DG001');
    await service.revertReturn(id);
    expect(state.loans[0]).toMatchObject({ trang_thai: 'Đang mượn', han_tra: '2026-03-24' });
    expect(state.books[1].so_luong_con).toBe(2);
  });

  test('chỉ áp dụng cho phiếu Chờ xác nhận trả', async () => {
    const { service } = makeWorld();
    const id = await service.createDirect('DG001', [1], 'TT001');
    await expect(service.revertReturn(id)).rejects.toBeInstanceOf(BusinessError);
  });
});

describe('BorrowService.updateBooks', () => {
  test('đổi sách chọn nhầm: hoàn kho cuốn cũ, trừ cuốn mới, giữ ngày mượn và hạn trả', async () => {
    const { service, state, ctx } = makeWorld();
    const id = await service.createDirect('DG001', [1, 2], 'TT001');
    ctx.today = '2026-03-15';
    await service.updateBooks(id, [2, 3]);
    expect(state.details.map((d) => d.book).sort()).toEqual([2, 3]);
    expect([1, 2, 3].map((i) => state.books[i].so_luong_con)).toEqual([3, 2, 2]);
    expect(state.loans[0]).toMatchObject({ ngay_muon: '2026-03-10', han_tra: '2026-03-24', trang_thai: 'Đang mượn' });
  });

  test('sách thêm vào đã hết: không đổi gì', async () => {
    const { service, state } = makeWorld();
    const id = await service.createDirect('DG001', [1], 'TT001');
    state.books[3].so_luong_con = 0;
    expect((await errorsOf(service.updateBooks(id, [3]))).join()).toMatch(/hết trong kho/);
    expect(state.books[1].so_luong_con).toBe(2);
    expect(state.details.map((d) => d.book)).toEqual([1]);
  });

  test('cuốn đang giữ trong phiếu không bị coi là hết kho', async () => {
    const { service, state } = makeWorld();
    const id = await service.createDirect('DG001', [1], 'TT001');
    state.books[1].so_luong_con = 0;
    await expect(service.updateBooks(id, [1, 2])).resolves.toBeUndefined();
  });

  test('không thêm đầu sách độc giả đang giữ ở phiếu khác', async () => {
    const { service, seedLoan } = makeWorld();
    const id = await service.createDirect('DG001', [1], 'TT001');
    seedLoan('DG001', 'Chờ duyệt', [2]);
    expect((await errorsOf(service.updateBooks(id, [1, 2]))).join()).toMatch(/đang mượn hoặc chờ/);
  });

  test('không vượt hạn mức', async () => {
    const { service, seedLoan } = makeWorld();
    const id = await service.createDirect('DG001', [1], 'TT001');
    seedLoan('DG001', 'Đang mượn', [5, 6, 7], { han_tra: '2026-03-20' });
    expect((await errorsOf(service.updateBooks(id, [1, 2, 3]))).join()).toMatch(/vượt quá tối đa 5/);
  });

  test('phiếu quá hạn không sửa được', async () => {
    const { service, ctx } = makeWorld();
    const id = await service.createDirect('DG001', [1, 2], 'TT001');
    ctx.today = '2026-03-25';
    await expect(service.updateBooks(id, [1])).rejects.toThrow(/quá hạn/);
  });

  test('chỉ sửa phiếu Đang mượn', async () => {
    const { service } = makeWorld();
    const id = await service.createRequest('DG001', [1]);
    await expect(service.updateBooks(id, [2])).rejects.toBeInstanceOf(BusinessError);
  });

  test('không đổi sách nào thì báo lỗi; danh sách rỗng bị từ chối', async () => {
    const { service } = makeWorld();
    const id = await service.createDirect('DG001', [1], 'TT001');
    expect((await errorsOf(service.updateBooks(id, [1]))).join()).toMatch(/chưa thay đổi/i);
    expect((await errorsOf(service.updateBooks(id, []))).join()).toMatch(/ít nhất một/);
  });
});
