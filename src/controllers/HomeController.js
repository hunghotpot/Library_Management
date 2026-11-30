// T01 trang chủ thủ thư (thống kê, nhắc hạn, yêu cầu chờ) và D01 trang chủ độc giả.
const Loan = require('../models/Loan');
const Setting = require('../models/Setting');
const FineService = require('../services/FineService');
const { todayVN, addDays, isValidDate, diffDays } = require('../utils/date');

const MAX_RANGE_DAYS = 800;

const HomeController = {
  async librarianHome(req, res) {
    const today = todayVN();
    const settings = await Setting.getAll();
    const rate = settings.muc_phat_moi_ngay;

    // Thống kê số lượt mượn theo ngày/tháng trong khoảng do thủ thư chọn (mặc định 30 ngày gần nhất)
    const unit = req.query.nhom === 'month' ? 'month' : 'day';
    let from = String(req.query.tu || '');
    let to = String(req.query.den || '');
    const asked = !!(req.query.tu || req.query.den);
    let rangeReset = false;
    if (!isValidDate(from)) { from = addDays(today, -29); rangeReset = asked; }
    if (!isValidDate(to)) { to = today; rangeReset = asked; }
    if (from > to || diffDays(from, to) > MAX_RANGE_DAYS) { from = addDays(today, -29); to = today; rangeReset = true; }

    const [stats, overdueRows, dueSoonRows, counts] = await Promise.all([
      Loan.libraryStats(),
      Loan.overdue(today),
      Loan.dueSoon(today, addDays(today, settings.so_ngay_nhac_han)),
      Loan.borrowCounts(unit, from, to),
    ]);
    const overdue = FineService.decorate(overdueRows, rate, today);
    const dueSoon = FineService.decorate(dueSoonRows, rate, today).map((l) => ({ ...l, conLai: diffDays(today, l.han_tra) }));

    res.render('librarian/home', {
      title: 'Trang chủ thủ thư',
      passwordChanged: req.query.doiMatKhau === '1',
      stats: { ...stats, dang_muon: stats.tong_sach - stats.sach_con },
      overdue,
      overdueBooks: overdue.reduce((sum, l) => sum + Number(l.so_cuon), 0),
      dueSoon,
      nhacHan: settings.so_ngay_nhac_han,
      counts, range: { from, to, unit },
      rangeReset,
      asOf: today,
      overdueFine: overdue.reduce((sum, l) => sum + Number(l.tienPhatTamTinh), 0),
      // Mốc nhanh cho thống kê lượt mượn
      presets: [
        { label: '7 ngày', tu: addDays(today, -6), den: today },
        { label: '30 ngày', tu: addDays(today, -29), den: today },
        { label: 'Tháng này', tu: today.slice(0, 8) + '01', den: today },
      ],
    });
  },

  async readerHome(req, res) {
    const today = todayVN();
    const settings = await Setting.getAll();
    const code = req.user.code;
    const [summary, heldRows, soonRows] = await Promise.all([
      Loan.readerSummary(code, today),
      Loan.search({ ma_doc_gia_exact: code, trang_thai: 'Quá hạn' }, today, 'p.han_tra', 50, 0),
      Loan.dueSoon(today, addDays(today, settings.so_ngay_nhac_han), code),
    ]);
    res.render('reader/home', {
      title: 'Trang chủ',
      passwordChanged: req.query.doiMatKhau === '1',
      overdue: FineService.decorate(heldRows, settings.muc_phat_moi_ngay, today),
      dueSoon: soonRows.map((l) => ({ ...l, conLai: diffDays(today, l.han_tra) })),
      nhacHan: settings.so_ngay_nhac_han,
      status: {
        dangMuon: summary.byStatus['Đang mượn'] ? summary.byStatus['Đang mượn'].cuon : 0,
        choDuyet: summary.byStatus['Chờ duyệt'] ? summary.byStatus['Chờ duyệt'].phieu : 0,
        choNhan: summary.byStatus['Chờ nhận sách'] ? summary.byStatus['Chờ nhận sách'].phieu : 0,
        quaHan: summary.qua_han,
      },
    });
  },
};

module.exports = HomeController;
