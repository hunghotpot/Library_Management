// Thao tác trên tài khoản độc giả: ngừng hoạt động, kích hoạt lại, xóa tài khoản, cấp lại, xóa vĩnh viễn. Model và CSDL được giả lập.
jest.mock('../src/config/db', () => ({ withTransaction: (fn) => fn({}) }));
jest.mock('../src/models/Reader', () => ({
  lockById: jest.fn(), hasUnreturnedLoans: jest.fn(), hasAnyLoan: jest.fn(),
  deactivate: jest.fn(), reactivate: jest.fn(), remove: jest.fn(),
}));
jest.mock('../src/models/Account', () => ({ deleteForReader: jest.fn(), existsForReader: jest.fn(), createForReader: jest.fn() }));

const Reader = require('../src/models/Reader');
const Account = require('../src/models/Account');
const ReaderService = require('../src/services/ReaderService');

const active = { ma_doc_gia: 'DG001', trang_thai: 'Hoạt động' };
const inactive = { ma_doc_gia: 'DG001', trang_thai: 'Ngừng hoạt động' };

beforeEach(() => jest.resetAllMocks());

describe('ReaderService.deactivate', () => {
  test('chuyển sang ngừng hoạt động khi không còn phiếu chưa kết thúc', async () => {
    Reader.lockById.mockResolvedValue(active);
    Reader.hasUnreturnedLoans.mockResolvedValue(false);
    await ReaderService.deactivate('DG001');
    expect(Reader.deactivate).toHaveBeenCalled();
    expect(Reader.remove).not.toHaveBeenCalled();
  });

  test('còn phiếu chưa kết thúc thì từ chối', async () => {
    Reader.lockById.mockResolvedValue(active);
    Reader.hasUnreturnedLoans.mockResolvedValue(true);
    await expect(ReaderService.deactivate('DG001')).rejects.toThrow(/chưa kết thúc/);
    expect(Reader.deactivate).not.toHaveBeenCalled();
  });
});

describe('ReaderService.reactivate', () => {
  test('mở lại tài khoản đã ngừng hoạt động', async () => {
    Reader.lockById.mockResolvedValue(inactive);
    Account.existsForReader.mockResolvedValue(true);
    await ReaderService.reactivate('DG001');
    expect(Reader.reactivate).toHaveBeenCalled();
  });

  test('tài khoản đã bị xóa thì phải cấp lại, không kích hoạt được', async () => {
    Reader.lockById.mockResolvedValue(inactive);
    Account.existsForReader.mockResolvedValue(false);
    await expect(ReaderService.reactivate('DG001')).rejects.toThrow(/Cấp lại tài khoản/);
    expect(Reader.reactivate).not.toHaveBeenCalled();
  });

  test('tài khoản đang hoạt động thì từ chối', async () => {
    Reader.lockById.mockResolvedValue(active);
    await expect(ReaderService.reactivate('DG001')).rejects.toThrow(/đang hoạt động/);
    expect(Reader.reactivate).not.toHaveBeenCalled();
  });

  test('độc giả không tồn tại', async () => {
    Reader.lockById.mockResolvedValue(null);
    await expect(ReaderService.reactivate('X')).rejects.toThrow(/không tồn tại/);
  });
});

describe('ReaderService.purge', () => {
  test.each([active, inactive])('chưa từng có phiếu: xóa tài khoản rồi xóa độc giả ($trang_thai)', async (reader) => {
    const order = [];
    Reader.lockById.mockResolvedValue(reader);
    Reader.hasAnyLoan.mockResolvedValue(false);
    Account.deleteForReader.mockImplementation(async () => order.push('tai_khoan'));
    Reader.remove.mockImplementation(async () => order.push('doc_gia'));
    await ReaderService.purge('DG001');
    expect(order).toEqual(['tai_khoan', 'doc_gia']); // khóa ngoại: tài khoản trỏ tới độc giả
  });

  test('đã từng có phiếu (kể cả bị từ chối, đã hủy) thì không xóa', async () => {
    Reader.lockById.mockResolvedValue(inactive);
    Reader.hasAnyLoan.mockResolvedValue(true);
    await expect(ReaderService.purge('DG001')).rejects.toThrow(/đã có phiếu mượn/);
    expect(Account.deleteForReader).not.toHaveBeenCalled();
    expect(Reader.remove).not.toHaveBeenCalled();
  });

  test('độc giả không tồn tại', async () => {
    Reader.lockById.mockResolvedValue(null);
    await expect(ReaderService.purge('X')).rejects.toThrow(/không tồn tại/);
    expect(Reader.remove).not.toHaveBeenCalled();
  });
});

describe('ReaderService.deleteAccount', () => {
  test.each([active, inactive])('xóa hẳn tài khoản, giữ hồ sơ và chuyển sang ngừng hoạt động ($trang_thai)', async (reader) => {
    Reader.lockById.mockResolvedValue(reader);
    Reader.hasUnreturnedLoans.mockResolvedValue(false);
    Account.existsForReader.mockResolvedValue(true);
    await ReaderService.deleteAccount('DG001');
    expect(Account.deleteForReader).toHaveBeenCalled();
    expect(Reader.deactivate).toHaveBeenCalled();
    expect(Reader.remove).not.toHaveBeenCalled(); // lịch sử mượn - trả còn nguyên
  });

  test('còn phiếu chưa kết thúc thì từ chối', async () => {
    Reader.lockById.mockResolvedValue(active);
    Account.existsForReader.mockResolvedValue(true);
    Reader.hasUnreturnedLoans.mockResolvedValue(true);
    await expect(ReaderService.deleteAccount('DG001')).rejects.toThrow(/chưa kết thúc/);
    expect(Account.deleteForReader).not.toHaveBeenCalled();
  });

  test('không còn tài khoản để xóa', async () => {
    Reader.lockById.mockResolvedValue(inactive);
    Account.existsForReader.mockResolvedValue(false);
    await expect(ReaderService.deleteAccount('DG001')).rejects.toThrow(/không có tài khoản/);
  });
});

describe('ReaderService.restoreAccount', () => {
  test('cấp tài khoản mới (mật khẩu là mã số) và cho hoạt động lại', async () => {
    Reader.lockById.mockResolvedValue(inactive);
    Account.existsForReader.mockResolvedValue(false);
    await ReaderService.restoreAccount('DG001');
    const [, code, hash] = Account.createForReader.mock.calls[0];
    expect(code).toBe('DG001');
    expect(require('bcrypt').compareSync('DG001', hash)).toBe(true);
    expect(Reader.reactivate).toHaveBeenCalled();
  });

  test('vẫn còn tài khoản thì từ chối', async () => {
    Reader.lockById.mockResolvedValue(inactive);
    Account.existsForReader.mockResolvedValue(true);
    await expect(ReaderService.restoreAccount('DG001')).rejects.toThrow(/đã có tài khoản/);
    expect(Account.createForReader).not.toHaveBeenCalled();
  });

  test('độc giả không tồn tại', async () => {
    Reader.lockById.mockResolvedValue(null);
    await expect(ReaderService.restoreAccount('X')).rejects.toThrow(/không tồn tại/);
  });
});
