---
name: Hệ thống quản lý thư viện thông minh
description: Công cụ làm việc cho thủ thư và độc giả, điềm tĩnh và chính xác, ngôn ngữ thân thiện.
colors:
  ink-blue: "#1d4e89"
  ink-blue-deep: "#163a68"
  graphite: "#1f2933"
  slate-muted: "#667085"
  mist: "#f4f6f8"
  paper: "#ffffff"
  hairline: "#d5dbe3"
  field-edge: "#7d8799"
  table-head: "#eef1f5"
  ledger-red: "#b42318"
  ledger-red-tint: "#fef3f2"
  overdue-row: "#fef6f5"
  ledger-green: "#067647"
  ledger-green-tint: "#ecfdf3"
  amber-ink: "#93370d"
  amber-tint: "#fffaeb"
  info-tint: "#eff4fb"
  alert-edge: "#f04438"
  amber-edge: "#f79009"
  accent-wash: "#e3edf9"
typography:
  headline:
    fontFamily: "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif"
    fontSize: "1.4rem"
    fontWeight: 700
    lineHeight: 1.5
  title:
    fontFamily: "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif"
    fontSize: "1.1rem"
    fontWeight: 700
    lineHeight: 1.5
  body:
    fontFamily: "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.5
  stat:
    fontFamily: "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif"
    fontSize: "1.6rem"
    fontWeight: 700
    lineHeight: 1.5
  stat-task:
    fontFamily: "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif"
    fontSize: "2rem"
    fontWeight: 700
    lineHeight: 1.15
  label:
    fontFamily: "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif"
    fontSize: "0.9rem"
    fontWeight: 400
    lineHeight: 1.5
  caption:
    fontFamily: "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif"
    fontSize: "0.8rem"
    fontWeight: 400
    lineHeight: 1.5
rounded:
  control: "6px"
  pill: "999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "24px"
components:
  button-primary:
    backgroundColor: "{colors.ink-blue}"
    textColor: "{colors.paper}"
    rounded: "{rounded.control}"
    padding: "8px 14px"
  button-primary-hover:
    backgroundColor: "{colors.ink-blue-deep}"
  button-secondary:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.graphite}"
    rounded: "{rounded.control}"
    padding: "8px 14px"
  button-danger:
    backgroundColor: "{colors.ledger-red}"
    textColor: "{colors.paper}"
    rounded: "{rounded.control}"
    padding: "8px 14px"
  button-danger-outline:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ledger-red}"
    rounded: "{rounded.control}"
    padding: "8px 14px"
  chip:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.graphite}"
    rounded: "{rounded.pill}"
    padding: "6px 14px"
    height: "40px"
  chip-active:
    backgroundColor: "{colors.ink-blue}"
    textColor: "{colors.paper}"
  badge-overdue:
    backgroundColor: "{colors.ledger-red}"
    textColor: "{colors.paper}"
    rounded: "{rounded.pill}"
    padding: "2px 8px"
  input:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.graphite}"
    rounded: "{rounded.control}"
    padding: "8px 10px"
  chip-small:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.graphite}"
    rounded: "{rounded.pill}"
    padding: "2px 12px"
    height: "32px"
  button-outline-primary:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink-blue}"
    rounded: "{rounded.control}"
    padding: "4px 10px"
  stat-tile:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.graphite}"
    rounded: "{rounded.control}"
    padding: "16px 18px"
  stat-tile-pending:
    backgroundColor: "{colors.amber-tint}"
    textColor: "{colors.amber-ink}"
  stat-tile-overdue:
    backgroundColor: "{colors.ledger-red-tint}"
    textColor: "{colors.ledger-red}"
  card:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.graphite}"
    rounded: "{rounded.control}"
    padding: "20px"
---

# Design System: Hệ thống quản lý thư viện thông minh

## Overview

**Creative North Star: "Quầy thủ thư"**

Giao diện là một quầy làm việc gọn gàng của thư viện: mọi thứ cần thiết trong tầm tay, trạng thái đọc được ngay, mỗi màn hình có một việc chính. Cấu trúc điềm tĩnh, chính xác, đáng tin, vì số lượng sách trong kho, hạn trả và tiền phạt là những con số người ta dựa vào để ra quyết định. Lời văn thì thân thiện, nhẹ nhàng: gọi đúng tên hành động ("Quay lại", "Phiếu kế tiếp cần xử lý"), nói rõ điều gì chưa đạt và cách khắc phục, không trách móc.

Màu trạng thái (quá hạn, thành công, cảnh báo, đang chọn) chỉ xuất hiện khi mang nghĩa. Bề mặt phẳng, viền mảnh, chữ hệ thống. Sự tự tin đến từ độ rõ ràng và độ nhất quán. Người dùng là thủ thư làm việc nhiều giờ trên máy tính và sinh viên, giảng viên tra cứu nhanh bằng điện thoại. **Khu thủ thư ưu tiên máy tính/laptop** (màn hình chuẩn 1920×1080, thường hiển thị ~1536×864 px CSS khi Windows đặt 125%; điện thoại chỉ cần không vỡ). **Khu độc giả làm song song cả máy tính và điện thoại.** Trên máy tính, trang không được kéo thành một cột hẹp dồn trái: biểu mẫu căn giữa, nội dung chính và panel phụ đứng cạnh nhau, bộ lọc là cột bên.

Để giao diện bớt khô cứng, hệ thống **chủ động cho phép ba lớp sinh động vừa phải**: chuyển động nhẹ phục vụ phản hồi, màu thương hiệu tươi hơn trên các bề mặt lớn không chứa chữ nhỏ, và biểu tượng vui mắt kèm lời văn thân thiện. Cả ba **đã được triển khai** ở mức tiết chế: chuyển động (mục Motion), gradient mềm cùng tông xanh mực ở thanh trên độc giả, ô thống kê và trạng thái rỗng, và bộ biểu tượng SVG ở điều hướng khu độc giả và ô trạng thái. Cả ba đều phục vụ thao tác, không bao giờ làm chậm, che khuất hay làm giảm độ đọc được.

**Key Characteristics:**
- Phẳng lúc nghỉ, tách lớp bằng nền và viền mảnh; chỉ lớp nổi mới có bóng mềm.
- Màu chủ đạo xanh mực; màu trạng thái chỉ mang nghĩa trạng thái; điểm nhấn sinh động chỉ ở bề mặt lớn không chứa chữ nhỏ.
- Chuyển động nhẹ, ngắn, giảm tốc, tôn trọng `prefers-reduced-motion`; chỉ dùng cho phản hồi, trạng thái và tính liên tục.
- Biểu tượng: bộ SVG thống nhất cho điều hướng và hành động; emoji chỉ làm điểm nhấn trong lời văn thân thiện (đã triển khai ở khu độc giả: partial `partials/icon.ejs`, nét 1.75, cỡ 20px).
- Chữ số căn thẳng cột (tabular) cho ngày, tiền, số cuốn.
- Vùng chạm ≥ 44px trên điện thoại; viền ô nhập ≥ 3:1 với nền; mọi trạng thái đều có chữ, không chỉ màu.
- Hành động có hậu quả đi qua hộp thoại xác nhận nêu rõ hậu quả (kho, tiền phạt).
- Hệ thống đã biết một hành động sẽ bị từ chối thì không mời bấm: nút tắt kèm lý do và đường tới nơi xử lý.
- Máy tính trước, điện thoại không vỡ (khu thủ thư); cả hai song song (khu độc giả).

## Colors

Một bảng màu hẹp: xanh mực làm điểm nhấn duy nhất, xám lạnh làm nền, và bộ màu trạng thái dùng đúng nghĩa.

### Primary
- **Xanh mực** (`#1d4e89`): nút chính, liên kết, chip đang chọn, vòng focus, thanh trên của khu độc giả, nhãn thông tin. Là màu duy nhất mang vai trò thương hiệu.
- **Xanh mực đậm** (`#163a68`): nền thanh bên của khu thủ thư và trạng thái hover của nút chính.

### Neutral
- **Than chì** (`#1f2933`): chữ chính, nút phụ.
- **Xám khói** (`#667085`): chữ phụ, ghi chú, nhãn trường; đạt 4,97:1 trên nền trắng và 4,67:1 trên nền dòng quá hạn.
- **Sương mù** (`#f4f6f8`): nền trang.
- **Giấy** (`#ffffff`): thẻ, bảng, ô nhập, hộp thoại.
- **Đường chỉ mảnh** (`#d5dbe3`): đường phân chia và viền thẻ/bảng (trang trí, không dùng để nhận diện điều khiển).
- **Mép ô nhập** (`#7d8799`): viền của ô nhập, ô chọn và vùng nhập; 3,06:1 với nền trắng.
- **Đầu bảng** (`#eef1f5`): nền tiêu đề cột và hover của nút phụ.

### Semantic
- **Đỏ sổ cái** (`#b42318`): quá hạn, tiền phạt, hành động phá hủy; kèm nền nhạt `#fef3f2` (thông báo lỗi, dòng nhấn mạnh trong hộp thoại) và `#fef6f5` (nền dòng/thẻ quá hạn). Nền nhạt chỉ là lớp phụ; ý nghĩa luôn có chữ.
- **Xanh lá sổ cái** (`#067647`): thành công, còn sách; nền `#ecfdf3`.
- **Mực hổ phách** (`#93370d`) trên `#fffaeb`: chờ duyệt, chờ xác nhận trả, hết sách, hạn trả sắp đến; viền ô việc đang chờ `#f79009`.
- **Viền cảnh báo** (`#f04438`): viền ô việc quá hạn khi số lượng lớn hơn 0 (khoảng 3,4:1 với nền trang).
- **Nền thông tin** (`#eff4fb`): thông báo thông tin và dòng nhấn mạnh trung tính.

### Named Rules
**The Status Color Rule.** Đỏ, xanh lá và hổ phách chỉ dùng khi nói một điều về trạng thái (quá hạn, thành công, cảnh báo); không mượn chúng để trang trí. Mức khẩn có thứ bậc: **đỏ chỉ cho quá hạn**, hổ phách cho việc chờ xử lý (chờ duyệt, chờ xác nhận trả, hạn sắp đến), trung tính cho việc thông tin (yêu cầu xóa tài khoản). Nếu mọi ô đều đỏ thì đỏ hết nghĩa. Điểm nhấn thương hiệu được phép sinh động hơn: gradient mềm cùng một tông xanh mực trên bề mặt lớn không chứa chữ nhỏ (thanh trên độc giả, ô thống kê, khối thương hiệu của trang đăng nhập, trạng thái rỗng), không bao giờ trên chữ, và mọi chữ đặt lên đó vẫn đạt ≥ 4,5:1.

**The Field Edge Rule.** Viền của điều khiển nhập liệu dùng `#7d8799` (≥ 3:1). `#d5dbe3` chỉ dùng cho đường phân chia và viền thẻ; không dùng nó làm ranh giới duy nhất của một ô nhập.

**The No Side Stripe Rule.** Tín hiệu quá hạn dùng nhãn đặc, số ngày trễ đậm và nền dòng nhạt; không dùng viền bên màu dày hơn 1px trên thẻ, dòng hay thông báo.

## Typography

**Display Font:** không có; giao diện không dùng chữ trang trí.
**Body Font:** chữ hệ thống (`system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`).

**Character:** chữ hệ thống chạy ngay, rõ dấu tiếng Việt, quen mắt người dùng công cụ làm việc. Thứ bậc đến từ cỡ chữ và độ đậm, không từ kiểu chữ.

### Hierarchy
- **Headline** (700, 1.4rem, 1.5): tiêu đề trang (`h1`).
- **Title** (700, 1.1rem, 1.5): tiêu đề mục (`h2`), tiêu đề hộp thoại (1.15rem).
- **Body** (400, 1rem, 1.5): nội dung, ô bảng, ô nhập.
- **Stat** (700, 1.6rem): con số thống kê trên trang chủ độc giả; ô việc của thủ thư dùng 2rem với đơn vị nhỏ 0.9rem cùng dòng; giá trị tóm tắt của phiếu dùng 600, 1.15rem; số ngày trễ khi quá hạn 700, 1.35rem.
- **Label** (400–500, 0.9rem): nhãn trường tóm tắt, ghi chú, gợi ý.
- **Caption** (400, 0.8–0.85rem): nhãn trạng thái (badge) và ghi chú trong ô bảng.

### Named Rules
**The Tabular Numerals Rule.** Mọi con số so sánh được (ngày, tiền, số cuốn, số đếm) dùng `font-variant-numeric: tabular-nums` để cột thẳng hàng.

**The Real Words Rule.** Nhãn nút và tiêu đề hộp thoại gọi đúng hành động và đối tượng ("Xóa độc giả Lê Hoàng Cường (DG003)?", "Xác nhận đã nhận đủ sách"), không dùng "Đồng ý" hay "OK" khi có thể nói cụ thể hơn. Khi form không khai nhãn, hộp thoại lấy chữ của nút vừa bấm.

## Layout

Hai khung. Khu thủ thư có thanh bên trái rộng 240px (200px dưới 1100px, dính khi cuộn để luôn thấy tên người dùng và "Đăng xuất") và vùng nội dung chiếm phần còn lại, tối đa 1440px căn giữa từ 1700px. Khu độc giả có thanh trên (hàng 1: tên thư viện bên trái, người dùng bên phải; hàng 2: điều hướng, cao khoảng 90px) thẳng hàng với vùng nội dung tối đa 1200px, căn giữa. Trang đăng nhập và trang lỗi là một thẻ căn giữa tối đa 420px.

Nhịp khoảng cách theo bậc 4 / 8 / 12 / 16 / 24px: khoảng cách giữa các phần tử cùng nhóm 8–12px, giữa các nhóm 16–24px, đệm thẻ 20px, đệm vùng nội dung 24px (16px trên điện thoại). Danh sách phân trang 10 dòng, sắp xếp được theo cột.

**Mẫu trang trên máy tính** (từ 769px; điện thoại luôn một cột):
- **Danh sách:** nhãn trang + hành động chính ở đầu, hàng chip lọc nhanh (có số đếm) hoặc lưới lọc 6 ô một hàng, bảng đủ rộng; lọc phụ thu vào "Bộ lọc khác". Bảng dữ liệu nhỏ (tác giả, thể loại) giới hạn ~980px và đặt nút thao tác sát tên.
- **Biểu mẫu một việc** (đổi mật khẩu, thêm/sửa sách và độc giả, lập phiếu): căn giữa, rộng 760px (520px cho mật khẩu), chia 2 cột, ô dài chiếm cả hàng.
- **Hai cột** từ 1024px: nội dung chính + panel phụ 340px dính khi cuộn (giỏ sách, chi tiết sách, thông tin cá nhân, trang chủ độc giả).
- **Cột lọc** từ 1180px: Tra cứu sách có cột lọc 250px bên trái, kết quả bên phải; dưới đó bộ lọc thu gọn ở trên.
- **Chi tiết:** thẻ thông tin 2 cặp nhãn – giá trị mỗi hàng từ 1024px; dưới đó một cột.
- **Trang chủ thủ thư:** "Việc cần xử lý" (4 ô) → dải kho sách (2 nhóm) → hàng đợi quá hạn → nhắc hạn cạnh thống kê lượt mượn (tỉ lệ 1,35 : 1 từ 1100px).

Điểm gãy: **768px** (thanh bên thành thanh ngang gọn; bảng thành thẻ xếp chồng với `data-label`; thanh hành động dính đáy), **1024px** (bố cục 2 cột), **1100px** (nhắc hạn cạnh thống kê, sidebar 240px), **1180px** (cột lọc), **1700px** (giới hạn nội dung thủ thư). Dưới 1024px bố cục 2 cột về một cột và thanh hành động dính đáy vẫn dính. Trên điện thoại mọi vùng chạm ≥ 44px; ở mọi khổ, liên kết độc lập ≥ 24px. Kiểm ở 1536×864, 1920×1080 và 375px.

Trang chi tiết đọc theo thứ tự: tóm tắt (trạng thái, hạn trả, tiền phạt, hoặc số phiếu chưa trả) → thông tin → danh sách cần đối chiếu → thanh hành động → thao tác phụ kín đáo.

## Elevation & Depth

Hệ thống lai theo nguyên tắc: **phẳng lúc nghỉ, bóng mềm chỉ cho lớp nổi**. Thẻ, bảng và ô nhập nằm phẳng trên nền sương mù, tách bằng nền trắng và viền mảnh `#d5dbe3`. Chỉ những lớp thật sự phủ lên nội dung mới được nổi lên.

### Shadow Vocabulary
- **Lớp dính** (`box-shadow: 0 -2px 8px rgba(31, 41, 51, 0.12)`): thanh hành động dính đáy màn hình trên điện thoại.
- **Lớp phủ** (`::backdrop` nền `rgba(0, 0, 0, 0.4)`): hộp thoại xác nhận và modal; hộp thoại có viền mảnh, chưa dùng bóng riêng.
- **Phản hồi khi trỏ** (`box-shadow: 0 2px 8px rgba(31, 41, 51, 0.12)`): ô việc của thủ thư khi rê chuột, báo hiệu ô là liên kết.

### Named Rules
**The Flat-At-Rest Rule.** Bề mặt không có bóng khi nghỉ. Bóng chỉ xuất hiện trên thứ phủ lên nội dung đang cuộn hoặc đang xem, và luôn mềm, có độ lệch rõ ràng (không bóng cứng, không quầng sáng không lệch).

## Shapes

Ngôn ngữ hình khối hiền và nhất quán: điều khiển, thẻ, bảng, hộp thoại và thông báo đều bo **6px**; chip và nhãn trạng thái là **viên thuốc** (`999px`). Viền 1px, nét liền; trạng thái rỗng dùng viền 1px nét đứt. Không có hình học trang trí, không cắt góc, không viền bên màu dày.

## Components

Nhóm thành phần có tính cách chắc chắn, rõ ràng, đáng bấm: nhìn là biết bấm được, và khu vực nào cũng chỉ có một hành động chính.

### Buttons
- **Shape:** bo 6px, đệm 8px 14px, chữ kế thừa cỡ chữ thân; kích thước nhỏ đệm 4px 10px (≥ 44px cao trên điện thoại).
- **Primary:** nền xanh mực, chữ trắng (8,39:1); hover đổi sang xanh mực đậm. Một nút chính mỗi khu vực.
- **Secondary:** nền trắng, viền mảnh, chữ than chì; hover nền `#eef1f5`.
- **Danger:** nền đỏ sổ cái, chữ trắng (6,57:1) cho xác nhận phá hủy trong hộp thoại; **danger-outline** (viền và chữ đỏ, nền trắng) cho nút phá hủy ngoài hộp thoại.
- **Link-danger:** chữ đỏ dạng liên kết cho thao tác phụ ít dùng ("Hủy phiếu này").
- **Outline-primary:** nền trắng, viền và chữ xanh mực, hover đặc xanh mực; dùng cho hành động lặp nhiều trên danh sách ("Thêm vào giỏ") để mười nút không át cả trang.
- **Focus / Disabled:** vòng focus 2px xanh mực, lệch 2px (trắng trên thanh xanh); vô hiệu hóa giảm độ đục còn 55% và con trỏ `not-allowed`.
- **Tắt có lý do (signature):** hành động mà hệ thống đã biết sẽ bị từ chối dùng `aria-disabled="true"` (vẫn focus được, nền xám nhạt, chữ xám, con trỏ `not-allowed`) kèm lý do cụ thể gắn bằng `aria-describedby` và một liên kết tới nơi xử lý ("Còn 3 sách", "Còn 1 phiếu chưa trả: #3 quá hạn 6 ngày"). Với nút gửi bị chặn (giỏ sách), bấm vào đưa focus tới khối lý do thay vì gửi; máy chủ vẫn kiểm tra lại.

### Chips
- **Style:** viên thuốc cao 40px (44px trên điện thoại; loại nhỏ 32px cho mốc nhanh trên máy tính), nền trắng, viền `#7d8799`; chip đang chọn nền xanh mực chữ trắng và có `aria-current`.
- **Count:** số đếm tròn bên trong; chip cảnh báo (quá hạn, chờ duyệt, chờ xác nhận trả) tô đỏ nhạt số đếm khi lớn hơn 0.
- **Use:** lọc nhanh theo hàng đợi (phiếu mượn, độc giả kèm "Có yêu cầu xóa (n)"), mốc thời gian nhanh (7 ngày, 30 ngày, tháng này) và sắp xếp trên điện thoại; chip ẩn khi chỉ có một phiếu để lọc.

### Status badges
- **Style:** viên thuốc nhỏ 0.8rem, nền nhạt theo trạng thái: đang mượn (xanh mực), chờ duyệt / chờ xác nhận trả (hổ phách), đã trả / còn sách (xanh lá), đã hủy / từ chối / ngừng (xám), thiếu hàng (đỏ nhạt).
- **Overdue:** nhãn **đặc** nền đỏ sổ cái chữ trắng "Quá hạn N ngày", luôn đứng cạnh nhãn trạng thái thật; kèm số ngày trễ đậm đỏ và nền dòng `#fef6f5`. Hạn hôm nay hoặc sắp đến dùng nhãn hổ phách ("Hạn là hôm nay", "Còn 2 ngày").
- **Stock:** tồn kho nói bằng chữ ("Còn 3 cuốn", hổ phách đậm "Chỉ còn 2 cuốn" khi ≤ 2), chỉ gắn nhãn cho ngoại lệ (Hết sách, Ngừng lưu hành); không lặp nhãn "Còn sách" ở mọi dòng. Nhãn "Đã trong giỏ" là nhãn lớn kèm dấu tích SVG.

### Cards / Containers
- **Corner Style:** 6px.
- **Background:** giấy trắng trên nền sương mù.
- **Border:** 1px đường chỉ mảnh; thẻ quá hạn dùng viền đỏ nhạt (`#fda29b`) và nền `#fef6f5` trên điện thoại.
- **Internal Padding:** 20px (14–16px cho thẻ thống kê và thanh tóm tắt).
- **Summary strip:** lưới ô (nhãn xám nhỏ trên giá trị 1.15rem đậm) cho trạng thái, hạn trả, tiền phạt; trang độc giả dùng cho phiếu chưa trả, quá hạn, phạt tạm tính, trạng thái tài khoản.
- **Ô việc / thống kê (signature của trang chủ):** ô liên kết cao ~90px, đệm 16px 18px; nhãn đứng trước trong DOM nhưng số lớn hiện trước (2rem, đơn vị nhỏ cùng dòng), mũi tên "›" bằng CSS. Trung tính (gradient trắng → xanh nhạt `#eef4fb`), hổ phách cho hàng đợi chờ xử lý, đỏ cho quá hạn. Ô chỉ để đọc (không bấm) không bao giờ giống ô liên kết: kho sách là dải chữ ngang gồm hai nhóm có tiêu đề, không có viền ô.
- **Panel phụ:** khối 340px bên phải trong bố cục 2 cột (tóm tắt giỏ, mượn sách, tài khoản), dính khi cuộn; chứa hành động chính của trang.

### Inputs / Fields
- **Style:** nền trắng, viền 1px `#7d8799`, bo 6px, đệm 8px 10px, nhãn luôn hiện phía trên (không dùng placeholder làm nhãn).
- **Focus:** vòng 2px xanh mực, lệch 1–2px.
- **Error:** viền đỏ sổ cái và `aria-invalid`; thông báo cụ thể đặt ngay dưới ô (`.field-error`, nối bằng `aria-describedby`), chữ đỏ 6,57:1, kèm lối thoát khi có thể (liên kết tới phiếu quá hạn); khối lỗi đầu form tóm tắt "Vui lòng sửa n mục" và nhận focus khi trang tải lại.
- **Bắt buộc / gợi ý:** ô bắt buộc có dấu `*` đỏ (kèm chú thích "Trường bắt buộc"); gợi ý nối vào ô bằng `aria-describedby`.
- **Mật khẩu:** ô "Hiện mật khẩu" bên dưới; `autocomplete` đúng (`username`, `current-password`, `new-password`).
- **Chọn vai trò:** hai nút cạnh nhau cao 44px dựng bằng radio thật (`role-switch`), không dùng hộp chọn.
- **Disabled:** giảm độ đục còn 55%.

### Tables
- Bảng trắng trong khung bo 6px có viền mảnh; đầu cột nền `#eef1f5` chữ đậm, tiêu đề cột sắp xếp được có `aria-sort` (mũi tên là trang trí, `aria-hidden`); đệm ô 10px 12px; đường kẻ ngang mảnh; mọi bảng có `caption` ẩn và `scope`. Cột số căn phải (`.num`), dòng tổng ở `tfoot` ("Tổng phạt tạm tính", "Tổng").
- **Hàng đợi** (quá hạn, nhắc hạn): cả dòng là vùng bấm tới phiếu (liên kết kéo giãn) và liên kết độc giả vẫn bấm riêng; dòng quá hạn nền `#fef6f5`, hover `#fdeceb`. Bảng thống kê dài nằm trong hộp cuộn cao tối đa ~340px, tiêu đề dính, có `aria-label` và `tabindex="0"`.
- Dưới 768px dòng thành thẻ có nhãn từng trường (`.table--cards`), cả thẻ là vùng bấm; nút thao tác nằm hàng riêng, nằm trên lớp bấm.

### Dialogs
- Hộp thoại gốc `<dialog>` rộng tối đa 520px (máy tính; vừa khung trên điện thoại), bo 6px, nền lớp phủ 40% đen. Cấu trúc: tiêu đề nêu việc và đối tượng ("Xóa sách "…"?") → thông điệp → danh sách đối chiếu (nếu có) → dòng nhấn mạnh (tông xanh nhạt cho thông tin, đỏ nhạt cho khoản tiền) → hai nút.
- Nút xác nhận gọi đúng tên hành động ("Xóa sách", "Đặt lại mật khẩu", "Gửi yêu cầu"); nút đóng luôn là "Quay lại". Hành động phá hủy hoặc có tiền phạt thì focus sẵn vào "Quay lại". Đóng hộp thoại trả focus về nút đã mở. Modal thêm/sửa chọn sẵn chữ trong ô đầu khi sửa; dùng chung một hộp thoại cho thêm và sửa, và có thể quay về chính trang chi tiết sau khi lưu.

### Navigation
- **Thủ thư:** thanh bên xanh mực đậm, mục chữ trắng, mục đang chọn nền trắng 15%, dính khi cuộn; dưới cùng là tên người dùng, "Đổi mật khẩu", "Đăng xuất". Có liên kết "Bỏ qua đến nội dung chính" (hiện khi focus).
- **Độc giả:** thanh trên gradient mềm xanh mực, hai hàng (tên thư viện + người dùng; bảy mục điều hướng có icon SVG nét 1.75); số sách trong giỏ hiện bằng số đếm đỏ nhỏ.
- **Mobile:** thanh bên thủ thư thành hàng ngang gọn; thanh trên độc giả chỉ còn 5 mục dạng icon trên nhãn (Tác giả, Thể loại vào qua dòng "Duyệt theo" ở Tra cứu sách), đăng xuất và đổi mật khẩu thu thành icon; các mục ≥ 44px.

### Action bar (signature)
Thanh hành động của một phiếu nằm ngay sau danh sách sách cần đối chiếu: nút chính ở bên trái, liên kết "Phiếu kế tiếp cần xử lý" ở bên phải. Trên điện thoại thanh dính đáy màn hình (nút rộng đầy, 44px) để nằm trong tầm ngón cái. Thao tác phụ ít dùng ("Hủy phiếu này") nằm riêng bên dưới, dạng liên kết kín đáo.

### Motion
Chuyển động phục vụ phản hồi, trạng thái và tính liên tục; không có trang trí. Giá trị chung: giảm tốc `cubic-bezier(0.16, 1, 0.3, 1)`, nhanh 120ms (phản hồi), thường 200ms (trạng thái), thông báo 220ms; chỉ `opacity`, `transform` và màu.
- **Điều khiển:** nút, chip, liên kết điều hướng, ô nhập đổi màu 120ms; nhấn nút hoặc chip lún 1px. Dòng bảng sáng lên khi trỏ vào (báo hiệu bấm được); thẻ phiếu trên điện thoại đổi nền khi chạm.
- **Hộp thoại:** nhô lên 8px và hiện dần trong 200ms, nền lớp phủ mờ dần; đóng ngay lập tức (nhanh hơn lúc mở).
- **Thông báo thành công (khoảnh khắc chính):** hiện xuống 220ms kèm vệt nền xanh lá nhạt tan trong 1,1 giây, dẫn mắt thủ thư tới xác nhận về một thay đổi không hoàn tác (kho, phạt). Thông báo lỗi và thông tin chỉ hiện xuống, không có vệt màu.
- **Liên tục:** chuyển trang bằng mờ chéo ngắn (120ms/160ms), thanh điều hướng đứng yên (View Transitions; trình duyệt không hỗ trợ thì chuyển trang như thường); khối bộ lọc, kết quả tìm sách, sách đã chọn và dòng tra độc giả hiện dần 160–200ms.
- **Đang xử lý:** nút gửi biểu mẫu POST chuyển sang trạng thái bận (vòng xoay nhỏ 700ms) và chặn bấm đúp; đây là chuyển động duy nhất lặp lại, và chỉ tồn tại trong lúc chờ máy chủ.
- **Giảm chuyển động (`prefers-reduced-motion`):** bỏ dịch chuyển, thu phóng, xoay và chuyển trang; giữ đổi màu, độ mờ và vệt nền; vòng xoay đổi thành dấu "…".

### Empty states
- Khung nét đứt 1px nền trắng chuyển sang xanh rất nhạt, nêu **ngữ cảnh** thay vì "Không có dữ liệu": đang lọc thì nói từ khóa và có "Xóa bộ lọc"; chưa có dữ liệu thì có nút "Thêm …" hoặc đường tới trang tạo. Emoji nhỏ chỉ ở lời văn thân thiện và đặt `aria-hidden`.

### Alerts
- Thông báo 6px bo, viền và chữ cùng tông: lỗi (đỏ nhạt, `role="alert"`), thành công (xanh lá nhạt, `role="status"`), thông tin (xanh mực nhạt). Chữ đạt ≥ 4,5:1 trên nền nhạt.

## Do's and Don'ts

### Do:
- **Do** dùng xanh mực (`#1d4e89`) làm màu thương hiệu; đỏ, xanh lá, hổ phách chỉ mang nghĩa trạng thái. Có thể làm tươi điểm nhấn thương hiệu bằng gradient mềm cùng tông trên bề mặt lớn không chứa chữ nhỏ, miễn chữ đặt lên vẫn ≥ 4,5:1.
- **Do** dùng `#7d8799` cho viền ô nhập và điều khiển nhập liệu (≥ 3:1); `#d5dbe3` chỉ cho đường phân chia.
- **Do** giữ một nút chính cho mỗi khu vực; hành động phụ và phá hủy hạ xuống nhẹ hơn.
- **Do** để hành động có hậu quả đi qua hộp thoại nêu rõ hậu quả (kho, tiền phạt), kèm danh sách đối chiếu khi cần.
- **Do** truyền đạt trạng thái bằng chữ kèm màu; số ngày trễ và tiền phạt luôn viết ra.
- **Do** giữ vùng chạm ≥ 44px trên điện thoại và ≥ 24px cho mọi liên kết độc lập.
- **Do** dùng chữ số căn thẳng cột cho ngày, tiền, số cuốn.
- **Do** làm khu thủ thư cho máy tính trước (căn giữa biểu mẫu, hai cột, cột lọc, bảng đủ rộng) và kiểm ở 1536×864 và 1920×1080; khu độc giả kiểm song song 1536×864 và 375px.
- **Do** phân mức khẩn bằng màu có thứ bậc: đỏ chỉ cho quá hạn, hổ phách cho việc chờ xử lý, trung tính cho việc thông tin.
- **Do** tắt hành động mà hệ thống đã biết sẽ bị từ chối, kèm lý do cụ thể và liên kết tới nơi xử lý; máy chủ vẫn kiểm tra lại.
- **Do** viết trạng thái rỗng nêu ngữ cảnh và đường đi tiếp.
- **Do** giữ lớp phẳng lúc nghỉ; chỉ lớp phủ lên nội dung (thanh dính, hộp thoại) mới có bóng hoặc lớp phủ nền.
- **Do** thêm chuyển động nhẹ để giao diện bớt khô cứng: 150–250ms, ease-out, cho hover, focus, nhấn nút, mở hộp thoại, hiện thông báo, đổi số đếm; chỉ chuyển `opacity`, `transform` và màu. Tôn trọng `prefers-reduced-motion`. (Đã triển khai theo mục Motion.)
- **Do** dùng một bộ biểu tượng SVG thống nhất (cùng nét, cùng cỡ) cho điều hướng và hành động; có thể thêm emoji nhỏ làm điểm nhấn trong lời văn thân thiện (trạng thái rỗng, thông báo thành công) và đặt `aria-hidden="true"`. (Đã triển khai: emoji chỉ ở lời chào và trạng thái rỗng, đặt `aria-hidden`.)

### Don't:
- **Don't** để chuyển động làm chậm, chặn hay che khuất thao tác: không lặp vô hạn, không chuyển động dài hơn 250ms trên đường thao tác chính, không bắt người dùng chờ hiệu ứng xong mới bấm được.
- **Don't** dùng gradient trên chữ, hoặc để màu tươi làm chữ đặt lên tụt dưới ngưỡng tương phản AA; màu trạng thái không bị mượn làm trang trí.
- **Don't** dùng emoji hay ký tự Unicode thay cho icon điều hướng và hành động (người dùng trình đọc màn hình sẽ nghe lẫn lộn); icon ở những chỗ đó phải là SVG có nhãn.
- **Don't** dùng viền bên màu dày hơn 1px trên thẻ, dòng, thông báo để báo trạng thái.
- **Don't** dùng nhãn "Đồng ý" hoặc "OK" khi có thể gọi đúng tên hành động; tiêu đề hộp thoại phải nêu việc và đối tượng.
- **Don't** mời bấm nút phá hủy rồi mới từ chối sau khi người dùng đã xác nhận.
- **Don't** dồn trang biểu mẫu thành một cột hẹp lệch trái trên máy tính, hay để nút bị bẻ chữ xuống hai dòng.
- **Don't** để mọi ô thống kê cùng một màu cảnh báo; ô chỉ để đọc không được giống ô là liên kết.
- **Don't** để placeholder thay nhãn trường.
- **Don't** thêm style hay script nội tuyến; mọi giao diện nằm trong tệp CSS/JS riêng (chính sách nội dung của trang chặn nội tuyến).
