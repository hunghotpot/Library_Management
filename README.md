# Hệ thống quản lý thư viện thông minh

Ứng dụng web quản lý thư viện cho **thủ thư** và **độc giả**: danh mục sách, mượn – trả có duyệt, tự tính tiền phạt khi trả trễ, nhắc hạn trả và thống kê. Đồ án môn Kiến trúc phần mềm; giao diện hoàn toàn bằng tiếng Việt.

## Tính năng

**Thủ thư**
- Quản lý tác giả, thể loại, sách (xóa mềm) và độc giả (tự cấp tài khoản, đặt lại mật khẩu).
- Duyệt hoặc từ chối yêu cầu mượn, lập phiếu mượn trực tiếp, xác nhận trả sách.
- Tự tính tiền phạt theo số ngày trễ và số cuốn; hàng đợi phiếu quá hạn, chờ duyệt, chờ xác nhận trả.
- Trang chủ nhắc phiếu sắp đến hạn và thống kê số lượt mượn theo ngày hoặc tháng.

**Độc giả**
- Tra cứu sách, tác giả, thể loại; bỏ sách vào giỏ và gửi yêu cầu mượn.
- Xem phiếu mượn của mình, hủy yêu cầu đang chờ, gửi yêu cầu trả, sửa thông tin liên hệ, yêu cầu xóa tài khoản.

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

## Tài khoản mẫu

| Vai trò | Mã đăng nhập | Mật khẩu |
|---|---|---|
| Thủ thư | `TT001`, `TT002` | trùng mã |
| Độc giả | `DG001` … `DG014` | trùng mã, **phải đổi ở lần đăng nhập đầu** |

`DG015` là tài khoản đã ngừng hoạt động (để thử trường hợp bị khóa). Dữ liệu mẫu có phiếu ở đủ 6 trạng thái: quá hạn (#3, #4), sắp đến hạn (#5, #6), chờ duyệt (#8, #9), chờ xác nhận trả (#10)…

## Cách dùng

1. Độc giả đăng nhập, thêm sách vào giỏ rồi **gửi yêu cầu mượn**; phiếu ở trạng thái *Chờ duyệt*, kho chưa bị trừ.
2. Thủ thư **duyệt** (kho bị trừ, hạn trả tính từ ngày duyệt) hoặc từ chối kèm lý do. Thủ thư cũng có thể lập phiếu mượn trực tiếp cho độc giả tại quầy.
3. Khi trả, độc giả **gửi yêu cầu trả**; thủ thư đối chiếu sách thực tế rồi **xác nhận trả**: kho được cộng lại, tiền phạt được chốt nếu trả trễ (hệ thống chỉ ghi nhận, không thu tiền).
4. Độc giả có phiếu quá hạn chưa trả sẽ không mượn thêm được.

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

## Cấu trúc thư mục

```
db/              schema.sql, migrate.js, seed.js
src/config       đọc biến môi trường, kết nối PostgreSQL (+ giao dịch)
src/routes       đăng nhập/phân quyền, khu thủ thư, khu độc giả
src/middleware   phiên và vai trò, CSRF, giới hạn đăng nhập
src/controllers  mỏng: nhận yêu cầu, gọi service, chọn view
src/services     nghiệp vụ (mượn/trả, phạt, tài khoản, sách, độc giả, danh mục)
src/models       truy vấn SQL tham số hóa
src/views        mẫu EJS (partials dùng chung; librarian/, reader/)
src/public       css/style.css, js/app.js
tests/           kiểm thử Jest
scripts/         sao lưu CSDL (backup.sh, backup.ps1)
docs/            tài liệu phát triển và vận hành
```

## Kiểm thử

```bash
npm test
```

Chạy 52 kiểm thử Jest cho hai phần nghiệp vụ cốt lõi: `BorrowService` (duyệt, từ chối, hủy, trả, giới hạn số cuốn, quá hạn; dùng bản giả của CSDL nên không cần Docker) và `FineService` (tính ngày trễ và tiền phạt).

## Tài liệu

- [`docs/QUY_UOC_GIAO_DIEN.md`](docs/QUY_UOC_GIAO_DIEN.md): quy ước CSS/EJS, tên lớp và thuộc tính `data-*` khi sửa giao diện.
- [`docs/VAN_HANH.md`](docs/VAN_HANH.md): sao lưu và khôi phục CSDL, số đo hiệu năng.
- [`DESIGN.md`](DESIGN.md) và [`PRODUCT.md`](PRODUCT.md): hệ thống thiết kế và bối cảnh sản phẩm.

## Giấy phép

Đồ án môn học. Chưa có tệp `LICENSE` (trường `license` trong `package.json` ghi `ISC`); thêm tệp `LICENSE` trước khi công bố rộng rãi.
