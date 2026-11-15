const PAGE_SIZE = 10;

/**
 * Ngữ cảnh danh sách: phân trang 10 dòng/trang + sắp xếp theo cột (whitelist).
 * sortable: { khoaSapXep: 'biểu thức SQL' }.
 */
function listContext(req, basePath, sortable, defaultSort, defaultDir = 'asc') {
  const sort = Object.prototype.hasOwnProperty.call(sortable, req.query.sort) ? req.query.sort : defaultSort;
  const dir = req.query.sort
    ? (req.query.dir === 'desc' ? 'desc' : 'asc')
    : defaultDir;
  const query = {};
  for (const [k, v] of Object.entries(req.query)) if (typeof v === 'string') query[k] = v;

  const ctx = {
    page: Math.max(1, parseInt(req.query.page, 10) || 1),
    pageSize: PAGE_SIZE,
    sort,
    dir,
    orderSql: `${sortable[sort]} ${dir === 'desc' ? 'DESC' : 'ASC'}`,
    filters: query,
    total: 0,
    totalPages: 1,
    offset: 0,
    /** Tạo URL giữ nguyên bộ lọc, ghi đè một số tham số. */
    url(overrides = {}) {
      const params = new URLSearchParams();
      const merged = { ...query, ...overrides };
      for (const [k, v] of Object.entries(merged)) {
        if (v !== undefined && v !== null && String(v) !== '') params.set(k, String(v));
      }
      const qs = params.toString();
      return qs ? `${basePath}?${qs}` : basePath;
    },
    /** Gọi sau khi biết tổng số dòng để chốt trang hiện tại. */
    setTotal(total) {
      ctx.total = total;
      ctx.totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
      ctx.page = Math.min(ctx.page, ctx.totalPages);
      ctx.offset = (ctx.page - 1) * PAGE_SIZE;
    },
  };
  return ctx;
}

module.exports = { listContext, PAGE_SIZE };
