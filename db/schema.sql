-- Schema 9 bảng. Chạy lặp lại an toàn (IF NOT EXISTS).
CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE TABLE IF NOT EXISTS tac_gia (
  ma_tac_gia SERIAL PRIMARY KEY,
  ho_ten VARCHAR(100) NOT NULL
);

CREATE TABLE IF NOT EXISTS the_loai (
  ma_the_loai SERIAL PRIMARY KEY,
  ten_the_loai VARCHAR(100) NOT NULL UNIQUE,
  mo_ta TEXT
);

CREATE TABLE IF NOT EXISTS sach (
  ma_sach SERIAL PRIMARY KEY,
  ten_sach VARCHAR(255) NOT NULL,
  ma_tac_gia INT REFERENCES tac_gia(ma_tac_gia),
  ma_the_loai INT REFERENCES the_loai(ma_the_loai),
  isbn VARCHAR(20),
  tong_so_luong INT NOT NULL CHECK (tong_so_luong >= 0),
  so_luong_con INT NOT NULL,
  trang_thai VARCHAR(20) NOT NULL DEFAULT 'Đang lưu hành'
    CHECK (trang_thai IN ('Đang lưu hành', 'Ngừng lưu hành')),
  CONSTRAINT sach_so_luong_hop_le CHECK (so_luong_con >= 0 AND so_luong_con <= tong_so_luong)
);

CREATE TABLE IF NOT EXISTS doc_gia (
  ma_doc_gia VARCHAR(20) PRIMARY KEY,
  ho_ten VARCHAR(100) NOT NULL,
  dia_chi VARCHAR(255),
  email VARCHAR(100),
  so_dien_thoai VARCHAR(10) NOT NULL CHECK (so_dien_thoai ~ '^[0-9]{10}$'),
  yeu_cau_xoa BOOLEAN NOT NULL DEFAULT FALSE,
  trang_thai VARCHAR(20) NOT NULL DEFAULT 'Hoạt động'
    CHECK (trang_thai IN ('Hoạt động', 'Ngừng hoạt động'))
);

CREATE TABLE IF NOT EXISTS thu_thu (
  ma_thu_thu VARCHAR(20) PRIMARY KEY,
  ho_ten VARCHAR(100) NOT NULL
);

CREATE TABLE IF NOT EXISTS tai_khoan (
  ma_tai_khoan SERIAL PRIMARY KEY,
  vai_tro VARCHAR(20) NOT NULL CHECK (vai_tro IN ('Thủ thư', 'Độc giả')),
  ma_doc_gia VARCHAR(20) UNIQUE REFERENCES doc_gia(ma_doc_gia),
  ma_thu_thu VARCHAR(20) UNIQUE REFERENCES thu_thu(ma_thu_thu),
  mat_khau_hash VARCHAR(255) NOT NULL,
  phai_doi_mat_khau BOOLEAN NOT NULL DEFAULT TRUE,
  CONSTRAINT tai_khoan_mot_trong_hai CHECK (
    (ma_doc_gia IS NOT NULL AND ma_thu_thu IS NULL) OR
    (ma_doc_gia IS NULL AND ma_thu_thu IS NOT NULL)
  )
);

CREATE TABLE IF NOT EXISTS phieu_muon (
  ma_phieu_muon SERIAL PRIMARY KEY,
  ma_doc_gia VARCHAR(20) NOT NULL REFERENCES doc_gia(ma_doc_gia),
  ma_thu_thu VARCHAR(20) REFERENCES thu_thu(ma_thu_thu),
  ngay_tao DATE NOT NULL DEFAULT CURRENT_DATE,
  ngay_muon DATE,
  han_tra DATE,
  ngay_tra_thuc_te DATE,
  trang_thai VARCHAR(20) NOT NULL DEFAULT 'Chờ duyệt',
  tien_phat NUMERIC(10,0) NOT NULL DEFAULT 0,
  ly_do_tu_choi VARCHAR(255),
  CONSTRAINT phieu_han_tra_hop_le CHECK (han_tra >= ngay_muon)
);

-- Ràng buộc trạng thái đặt riêng để CSDL cũ cũng được cập nhật khi chạy lại migrate
ALTER TABLE phieu_muon DROP CONSTRAINT IF EXISTS phieu_muon_trang_thai_check;
ALTER TABLE phieu_muon ADD CONSTRAINT phieu_muon_trang_thai_check
  CHECK (trang_thai IN ('Chờ duyệt', 'Chờ nhận sách', 'Đang mượn', 'Chờ xác nhận trả', 'Đã trả', 'Từ chối', 'Đã hủy'));

CREATE TABLE IF NOT EXISTS chi_tiet_phieu_muon (
  ma_phieu_muon INT NOT NULL REFERENCES phieu_muon(ma_phieu_muon),
  ma_sach INT NOT NULL REFERENCES sach(ma_sach),
  PRIMARY KEY (ma_phieu_muon, ma_sach)
);

CREATE TABLE IF NOT EXISTS tham_so (
  ten_tham_so VARCHAR(50) PRIMARY KEY,
  gia_tri INT NOT NULL,
  mo_ta VARCHAR(255)
);

UPDATE tham_so SET mo_ta = 'Số ngày được mượn tính từ ngày giao sách' WHERE ten_tham_so = 'so_ngay_muon';

-- Index phục vụ tìm kiếm (~10.000 sách) và các truy vấn phiếu mượn
CREATE INDEX IF NOT EXISTS idx_sach_ten_trgm ON sach USING gin (ten_sach gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_sach_isbn ON sach (isbn);
CREATE INDEX IF NOT EXISTS idx_sach_tac_gia ON sach (ma_tac_gia);
CREATE INDEX IF NOT EXISTS idx_sach_the_loai ON sach (ma_the_loai);
CREATE INDEX IF NOT EXISTS idx_tac_gia_ten_trgm ON tac_gia USING gin (ho_ten gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_doc_gia_ten_trgm ON doc_gia USING gin (ho_ten gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_phieu_doc_gia ON phieu_muon (ma_doc_gia);
CREATE INDEX IF NOT EXISTS idx_phieu_trang_thai ON phieu_muon (trang_thai);
CREATE INDEX IF NOT EXISTS idx_phieu_han_tra ON phieu_muon (han_tra) WHERE trang_thai = 'Đang mượn';
CREATE INDEX IF NOT EXISTS idx_phieu_ngay_muon ON phieu_muon (ngay_muon);
CREATE INDEX IF NOT EXISTS idx_ctpm_sach ON chi_tiet_phieu_muon (ma_sach);
