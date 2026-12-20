# Shun Logger

[Mở Shun Logger trên GitHub Pages](https://shunkzm0622.github.io/ShunLogger/) để tổng hợp dữ liệu nhiệt độ và độ ẩm của nhiều logger thành một file Excel.

**Audit trail trên GitHub Pages được chia sẻ công khai.** Mọi người có thể xem tên file đầu ra, số logger, số bản ghi, thời điểm, thời lượng và kết quả. Hãy đặt tên file phù hợp trước khi xuất. Trình duyệt xử lý file gốc và giá trị đo trên thiết bị.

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

## GitHub Pages

GitHub Pages phục vụ `index.html` ở thư mục gốc và tải tài nguyên từ `dist/`. Sau khi sửa `dist/index.html`, chạy `node pages-index.mjs` để đồng bộ trang gốc. Chạy `node test-pages.mjs` để kiểm tra ứng dụng và API.

Nhật ký chung dùng Worker trong `pages-api/worker.mjs`, bảng D1 trong `pages-api/schema.sql`, binding cơ sở dữ liệu `DB` và giới hạn tần suất `LIMIT`. API chỉ thêm bản ghi mới và đọc lịch sử. Nhật ký do trình duyệt báo cáo, không xác minh danh tính người xuất. Không dùng nhật ký chung để chứng minh ai đã thực hiện thao tác.

## Bản riêng trên ChatGPT Sites

File nguồn và giá trị đo được xử lý trong trình duyệt. Audit trail lưu tên file đầu ra, mã tài khoản, số logger, số bản ghi, thời điểm, thời lượng, trạng thái và cờ dữ liệu mẫu. Repo không kèm cơ sở dữ liệu, file đo hay giá trị bí mật.

Bản triển khai dùng ChatGPT Sites ở chế độ riêng tư, D1 với binding `DB` và biến bí mật `AUDIT_OWNER_EMAIL`. Máy chủ dựa vào danh tính do cổng xác thực của Sites cung cấp. Khi triển khai ở nơi khác, cần cấu hình cổng xác thực tin cậy để loại bỏ các header danh tính do người dùng gửi vào và thiết lập lại chúng sau khi xác thực.
