# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Hai nhóm người dùng, đều dùng cả máy tính/laptop và điện thoại (mobile web, vẫn là `web`):

- **Thủ thư**: nhân viên thư viện trường học, người vận hành hệ thống. Làm việc lặp lại cả ngày: duyệt/từ chối yêu cầu mượn, kiểm tra sách thực tế rồi xác nhận trả, lập phiếu trực tiếp khi độc giả đến quầy, theo dõi phiếu quá hạn và sắp đến hạn, quản lý danh mục (tác giả, thể loại, sách, độc giả). Cần nhanh, dễ quét mắt, ít thao tác thừa.
- **Độc giả**: sinh viên và giảng viên của trường. Dùng ít và theo đợt: tra cứu sách, bỏ vào giỏ rồi gửi yêu cầu mượn, theo dõi phiếu của mình, gửi yêu cầu trả, sửa thông tin liên hệ. Không tự đăng ký; tài khoản do thủ thư cấp.

Cả hai không nhất thiết rành công nghệ.

## Product Purpose

Hệ thống quản lý thư viện trường học quy mô nhỏ bằng phần mềm thay cho quản lý thủ công: quản lý sách, tác giả, thể loại, độc giả; xử lý mượn/trả theo phiếu; tính tiền phạt khi trả trễ; theo dõi sách quá hạn và nhắc hạn; tìm kiếm và thống kê.

Thành công là số liệu kho và trạng thái từng phiếu luôn chính xác, thủ thư xử lý một yêu cầu mượn/trả trong vài thao tác, và độc giả tự tra cứu, gửi yêu cầu mà không cần hỏi thủ thư.

## Operating Context

- Sản phẩm là đồ án môn Kiến trúc phần mềm: được giảng viên chấm điểm và demo, và thiết kế để có thể dùng thật ở thư viện trường (cả hai mục đích đều đúng).
- Quy mô thiết kế: khoảng 10.000 đầu sách, khoảng 50 người dùng đồng thời, tìm kiếm trong 2 giây.
- Quy trình cốt lõi: độc giả gửi yêu cầu (giỏ sách) → thủ thư duyệt (phiếu chờ nhận sách) hoặc từ chối kèm lý do → độc giả đến nhận, thủ thư xác nhận giao sách và hạn trả tính từ ngày giao → độc giả gửi yêu cầu trả → thủ thư kiểm tra sách thực tế rồi xác nhận, thiếu sách thì đưa phiếu về đang mượn. Thủ thư cũng lập phiếu trực tiếp tại quầy và ghi nhận trả trực tiếp.
- Tiền phạt chỉ được ghi nhận trong hệ thống; việc thu tiền do thủ thư thực hiện ngoài hệ thống.
- Hai khu vực tách riêng: thủ thư (menu bên trái) và độc giả (menu trên).
- Đăng nhập một trang, chọn tư cách Độc giả hoặc Thủ thư.

## Capabilities and Constraints

- Giao diện tiếng Việt. Tên file/biến/class bằng tiếng Anh; tên bảng và cột DB bằng tiếng Việt không dấu.
- Ngăn xếp đã chốt: Node.js + Express + EJS render phía máy chủ, PostgreSQL, CSS thuần (không framework CSS), JavaScript thuần phía trình duyệt.
- CSP chặn style và script nội tuyến: mọi CSS/JS nằm trong `src/public/`. Các view EJS và `public/js/app.js` phụ thuộc tên class và thuộc tính `data-*` hiện có (`data-confirm`, `data-modal-open`, `data-book-picker`).
- Danh sách phân trang 10 dòng/trang, sắp xếp được theo cột. Xóa, từ chối, xác nhận trả dùng hộp thoại xác nhận. Thêm/sửa tác giả và thể loại dạng modal.
- Quy định nghiệp vụ (số ngày mượn, số cuốn tối đa, mức phạt, số ngày nhắc hạn) đọc từ bảng tham số, không hard-code trong giao diện.
- Không có và không được thêm: gia hạn, đặt trước, gửi email, thu tiền phạt trực tuyến, xử lý sách mất/hỏng. Độc giả chỉ sửa địa chỉ, email, số điện thoại.
- "Quá hạn" không lưu mà tính từ ngày hiện tại so với hạn trả; phiếu "Chờ xác nhận trả" quá hạn vẫn tính là quá hạn.
- Phải xem được và dùng được trên Chrome, Edge, Firefox, từ điện thoại đến máy tính để bàn.
- Còn bỏ ngỏ: chưa quyết định triển khai thật hay chỉ demo; chưa có logo hoặc tên thương hiệu riêng ngoài "Thư viện thông minh".

## Brand Commitments

Chỉ có tên hệ thống "Hệ thống quản lý thư viện thông minh" (hiển thị "Thư viện thông minh"). Chưa có logo, bảng màu hay giọng điệu thương hiệu được người dùng chốt. Không có ràng buộc thị giác nào được xác nhận.

## Evidence on Hand

- Dữ liệu mẫu (db/seed.js): 2 thủ thư, 15 độc giả, 10 tác giả, 6 thể loại, 30 sách, 14 phiếu mượn ở đủ 7 trạng thái, gồm phiếu quá hạn và sắp đến hạn.
- Báo cáo đồ án (tệp Word, không đưa lên kho mã).
- Số liệu hiệu năng đo được (10.030 sách, 50 người dùng đồng thời) và bộ kiểm thử Jest cho nghiệp vụ mượn/trả, tính phạt và tài khoản độc giả.
- Không có: logo, ảnh, lời chứng thực, khách hàng thật hay số liệu sử dụng thực tế. Không được bịa các thứ này.

## Product Principles

1. **Số liệu đáng tin hơn vẻ ngoài.** Số lượng sách, trạng thái phiếu và tiền phạt phải đọc được ngay và không gây hiểu nhầm.
2. **Thủ thư làm nhanh, độc giả không phải hỏi.** Mỗi màn hình có một việc chính rõ ràng; trạng thái, hạn trả và hành động tiếp theo hiện ngay trên màn hình.
3. **Hành động không thể hoàn tác phải được xác nhận.** Xóa, từ chối, xác nhận trả, hủy dùng hộp thoại nêu rõ hậu quả (kho, tiền phạt).
4. **Báo lỗi nghiệp vụ bằng lời cụ thể.** Nói đúng điều kiện nào chưa đạt (hết sách, quá hạn, vượt số cuốn tối đa) và cách khắc phục, không nói chung chung.
5. **Dùng được trên mọi màn hình.** Cùng một chức năng chạy tốt từ điện thoại đến máy tính để bàn, không có chức năng nào chỉ dành cho một khổ màn hình.

## Accessibility & Inclusion

Phải đạt WCAG AA (yêu cầu chính thức của người dùng): độ tương phản chữ và thành phần giao diện, thao tác đầy đủ bằng bàn phím, nhãn cho mọi ô nhập, trạng thái không chỉ truyền đạt bằng màu, vùng chạm đủ lớn trên điện thoại, hộp thoại và thông báo có thể truy cập bằng trình đọc màn hình.
