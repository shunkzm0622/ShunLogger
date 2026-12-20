# Shun Logger

[Shun Logger](https://shun-logger-summary.wisefjord32.chatgpt.site) tổng hợp dữ liệu nhiệt độ và độ ẩm của nhiều logger thành một file Excel. Trang trực tuyến dành riêng cho chủ sở hữu.

## Sử dụng

- Chọn nhiều file LogTag `.csv`, Testo `.xls`, `.xlsx` hoặc chọn cả thư mục.
- Mỗi tên file nguồn tương ứng với một cột logger. Chọn thư mục A làm đầu vào và B làm nơi lưu sẽ tạo `B/A.xlsx`.
- Kiểm tra số bản ghi, cảnh báo và tên file trước khi xuất. Sheet `Temp` chứa nhiệt độ. Sheet `Humid` chỉ xuất hiện khi có độ ẩm.
- Ứng dụng đưa giây về 00 và giữ giá trị hợp lệ cuối cùng trong cùng phút cho từng kênh. Ô thiếu dữ liệu được để trống. Với ngày dạng chữ không phân biệt được ngày và tháng, ứng dụng ưu tiên ngày/tháng.

## Chạy thử trên máy

Dùng Node.js 24 và npm. Từ thư mục dự án, chạy các lệnh sau.

```sh
npm ci
npm run dev
```

Mở [trang chạy thử](http://127.0.0.1:3000). Chế độ này dùng tài khoản mô phỏng và SQLite trong bộ nhớ, mất lịch sử khi tắt tiến trình. Chỉ dùng `preview.mjs` để thử trên máy.

## Kiểm thử và đóng gói

```sh
node test.cjs
node test-folders.cjs
node test-audit.mjs
npm run build
```

Mã giao diện và bộ đọc dữ liệu nằm trong `dist/`. Lệnh build đóng gói giao diện cùng `server.mjs` vào `dist/server/index.js`. Thư mục `drizzle/` chứa các migration tạo bảng. Sao chép mã lên GitHub không tự cập nhật bản web đang chạy.

## Quyền riêng tư

File nguồn và giá trị đo được xử lý trong trình duyệt. Audit trail lưu tên file đầu ra, mã tài khoản, số logger, số bản ghi, thời điểm, thời lượng, trạng thái và cờ dữ liệu mẫu. Repo không kèm cơ sở dữ liệu, file đo hay giá trị bí mật.

Bản triển khai dùng ChatGPT Sites ở chế độ riêng tư, D1 với binding `DB` và biến bí mật `AUDIT_OWNER_EMAIL`. Máy chủ dựa vào danh tính do cổng xác thực của Sites cung cấp. Khi triển khai ở nơi khác, cần cấu hình cổng xác thực tin cậy để loại bỏ các header danh tính do người dùng gửi vào và thiết lập lại chúng sau khi xác thực.
