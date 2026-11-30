# Hệ thống quản lý thư viện thông minh

Ứng dụng web quản lý thư viện cho **thủ thư** và **độc giả**, kèm trang tra cứu công khai: danh mục sách, mượn – trả có duyệt và giao sách, tự tính tiền phạt khi trả trễ, nhắc hạn trả và thống kê. Đồ án môn Kiến trúc phần mềm; giao diện hoàn toàn bằng tiếng Việt.

## Ảnh chụp màn hình

Chụp bằng dữ liệu mẫu.

| Trang chủ thủ thư | Danh sách phiếu mượn |
|---|---|
| ![Trang chủ thủ thư](docs/anh/trang-chu-thu-thu.png) | ![Danh sách phiếu mượn của thủ thư](docs/anh/phieu-muon-thu-thu.png) |

| Tra cứu sách (khách) | Chi tiết phiếu mượn (độc giả) |
|---|---|
| ![Tra cứu sách khi chưa đăng nhập](docs/anh/tra-cuu-sach-khach.png) | ![Chi tiết phiếu mượn của độc giả](docs/anh/chi-tiet-phieu-doc-gia.png) |

## Tính năng

**Khách (chưa đăng nhập)**
- Tra cứu và xem sách đang lưu hành, tác giả, thể loại.
- Bấm "Đăng nhập để mượn": đăng nhập xong quay lại đúng cuốn sách đang xem.

**Thủ thư**
- Quản lý tác giả, thể loại, sách (xóa mềm) và độc giả (tự cấp tài khoản, đặt lại mật khẩu).
- Quản lý tài khoản độc giả: ngừng hoạt động và kích hoạt lại; xóa tài khoản đăng nhập (giữ hồ sơ và lịch sử) rồi cấp lại khi cần; xóa vĩnh viễn khi độc giả chưa từng có phiếu.
- Duyệt hoặc từ chối yêu cầu mượn, giao sách, lập phiếu mượn trực tiếp, sửa sách trong phiếu lập nhầm, hủy phiếu.
- Xác nhận trả sách, hoặc ghi nhận trả thiếu sách để phiếu về lại đang mượn.
- Tự tính tiền phạt theo số ngày trễ và số cuốn; hàng đợi phiếu quá hạn, chờ xác nhận trả, chờ duyệt, chờ nhận sách.
- Trang chủ nhắc phiếu sắp đến hạn và thống kê số lượt mượn theo ngày hoặc tháng.

**Độc giả**
- Tra cứu sách, tác giả, thể loại; bỏ sách vào giỏ và gửi yêu cầu mượn.
- Xem danh sách và chi tiết phiếu mượn của mình, hủy yêu cầu khi chưa nhận sách, gửi yêu cầu trả.
- Sửa thông tin liên hệ, yêu cầu xóa tài khoản.

**Kỹ thuật**
- Mọi thay đổi trạng thái phiếu và số lượng sách nằm trong một giao dịch có khóa dòng, nên không bán quá số sách còn lại khi nhiều người thao tác cùng lúc.
- Bảo mật: mật khẩu băm bcrypt, phiên lưu trong PostgreSQL, token CSRF, khóa tạm khi đăng nhập sai nhiều lần, Content-Security-Policy nghiêm ngặt.
- Quy định nghiệp vụ (số ngày mượn, số cuốn tối đa, mức phạt, số ngày nhắc hạn) đọc từ bảng `tham_so`, không viết cứng trong mã.

## Công nghệ

Node.js, Express 4, EJS (kiến trúc MVC + lớp Service) · PostgreSQL 16 chạy bằng Docker · Jest cho kiểm thử · CSS thuần, không dùng framework giao diện.

## Yêu cầu

- Node.js 20 trở lên (đã chạy trên Node 24)
- Docker và Docker Compose (để chạy PostgreSQL)
- Cổng `3000` (ứng dụng) và `5433` (PostgreSQL) còn trống

## Cài đặt và chạy

```bash
git clone <địa-chỉ-kho-mã>
cd Library_Management
```

Mở Docker Desktop (hoặc khởi động dịch vụ Docker) trước khi chạy các lệnh dưới đây.

```bash
cp .env.example .env     # chỉnh nếu cần; đổi SESSION_SECRET khi triển khai thật
docker compose up -d     # PostgreSQL, cổng 5433
npm install
```

```bash
npm run db:migrate       # tạo 9 bảng và chỉ mục
npm run db:seed          # nạp dữ liệu mẫu (XÓA dữ liệu cũ trong 9 bảng)
npm start                # mở http://localhost:3000
```

## Cấu hình

Biến môi trường đặt trong `.env` (mẫu ở `.env.example`):

| Biến | Mặc định | Ý nghĩa |
|---|---|---|
| `PORT` | `3000` | Cổng ứng dụng |
| `NODE_ENV` | `development` | Môi trường chạy |
| `TZ` | `Asia/Ho_Chi_Minh` | Múi giờ (ảnh hưởng ngày quá hạn) |
| `DB_HOST`, `DB_PORT` | `localhost`, `5433` | Địa chỉ PostgreSQL |
| `DB_USER`, `DB_PASSWORD`, `DB_NAME` | `library`, `library_pass`, `library` | Thông tin kết nối; Docker Compose cũng đọc các biến này |
| `SESSION_SECRET` | (đổi trước khi triển khai) | Khóa ký phiên đăng nhập, **bắt buộc đặt chuỗi bí mật riêng** |
| `LOGIN_MAX_ATTEMPTS` | `5` | Số lần đăng nhập sai trước khi khóa tạm |
| `LOGIN_LOCK_MINUTES` | `15` | Thời gian khóa tạm (phút) |

Quy định nghiệp vụ nằm trong bảng `tham_so` của CSDL (mặc định: mượn 14 ngày, tối đa 5 cuốn, phạt 5.000 đ mỗi cuốn mỗi ngày trễ, nhắc hạn trước 3 ngày).

## Tài khoản mẫu

| Vai trò | Mã đăng nhập | Mật khẩu |
|---|---|---|
| Thủ thư | `TT001`, `TT002` | trùng mã |
| Độc giả | `DG001` … `DG014` | trùng mã, **phải đổi ở lần đăng nhập đầu** |

`DG015` là tài khoản đã ngừng hoạt động (để thử trường hợp bị khóa), `DG014` đang có yêu cầu xóa tài khoản. Dữ liệu mẫu gồm 14 phiếu ở đủ 7 trạng thái, ví dụ: quá hạn (#3, #4), sắp đến hạn (#5, #6), chờ duyệt (#8, #9), chờ xác nhận trả (#10), chờ nhận sách (#14).

## Cách dùng

1. Độc giả đăng nhập, thêm sách vào giỏ rồi **gửi yêu cầu mượn**; phiếu ở trạng thái *Chờ duyệt*, kho chưa bị trừ.
2. Thủ thư **duyệt** (kho bị trừ để giữ sách, phiếu thành *Chờ nhận sách*) hoặc từ chối kèm lý do.
3. Độc giả đến nhận, thủ thư **xác nhận giao sách**: phiếu thành *Đang mượn*, hạn trả tính từ ngày giao. Thủ thư cũng có thể lập phiếu mượn trực tiếp tại quầy (*Đang mượn* ngay).
4. Khi trả, độc giả **gửi yêu cầu trả** cho cả phiếu; thủ thư đối chiếu sách thực tế rồi **xác nhận trả**: kho được cộng lại, tiền phạt được chốt nếu trả trễ (hệ thống chỉ ghi nhận, không thu tiền). Nếu thiếu sách, chọn **Trả thiếu sách** để phiếu về *Đang mượn*; thủ thư cũng xác nhận trả trực tiếp được khi độc giả đến quầy.

**Quy tắc mượn**
- Kiểm tra theo thứ tự, dừng ở bước đầu tiên không đạt: tài khoản hoạt động và không có phiếu quá hạn → số cuốn đang mượn hoặc đang chờ không vượt hạn mức → từng sách còn lưu hành, còn trong kho và độc giả không đang mượn hoặc chờ đầu sách đó.
- Một phiếu gồm nhiều đầu sách, mỗi đầu 1 cuốn; trả theo cả phiếu.
- Hủy được phiếu khi độc giả chưa nhận sách; thủ thư hủy thêm được phiếu đang mượn chưa quá hạn. Sách đã giữ được cộng lại kho.

## Kiểm thử

```bash
npm test
```

Chạy 95 kiểm thử Jest cho lớp Service, dùng bản giả của CSDL nên không cần Docker:

- `BorrowService`: gửi yêu cầu, duyệt, từ chối, giao sách, lập phiếu trực tiếp, sửa sách, hủy, yêu cầu trả, xác nhận trả, trả thiếu, điều kiện mượn.
- `FineService`: tính ngày trễ và tiền phạt.
- `ReaderService`: ngừng hoạt động, kích hoạt lại, xóa tài khoản, cấp lại, xóa vĩnh viễn.

## Cấu trúc thư mục

```
db/              schema.sql, migrate.js, seed.js
src/config       đọc biến môi trường, kết nối PostgreSQL (+ giao dịch)
src/routes       đăng nhập/phân quyền, tra cứu công khai, khu thủ thư, khu độc giả
src/middleware   phiên và vai trò, CSRF, giới hạn đăng nhập
src/controllers  mỏng: nhận yêu cầu, gọi service, chọn view
src/services     nghiệp vụ (mượn/trả, phạt, tài khoản, sách, độc giả, danh mục)
src/models       truy vấn SQL tham số hóa
src/views        mẫu EJS (partials dùng chung; librarian/, reader/)
src/public       css/style.css, js/app.js
tests/           kiểm thử Jest
scripts/         sao lưu CSDL (backup.sh, backup.ps1)
docs/            tài liệu phát triển và vận hành, ảnh minh họa (anh/)
```

## Tài liệu

- [`docs/QUY_UOC_GIAO_DIEN.md`](docs/QUY_UOC_GIAO_DIEN.md): quy ước CSS/EJS, tên lớp và thuộc tính `data-*` khi sửa giao diện.
- [`docs/VAN_HANH.md`](docs/VAN_HANH.md): sao lưu và khôi phục CSDL, số đo hiệu năng.
- [`DESIGN.md`](DESIGN.md) và [`PRODUCT.md`](PRODUCT.md): hệ thống thiết kế và bối cảnh sản phẩm.

## Thành viên nhóm

| Họ tên | Vai trò |
|---|---|
| Trần Đặng Phi Hùng | Trưởng nhóm |
| Trần Bá Long | Thành viên |
| Trương Gia Bảo | Thành viên |
