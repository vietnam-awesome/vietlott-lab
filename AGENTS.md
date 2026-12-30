# Vietlott Lab

## Phạm vi

- Dùng JavaScript trên Node.js 24 cho crawler, xử lý dữ liệu, trang web và kiểm thử. Giữ giao diện tiếng Việt và các điều khiển beUI hiện có.
- Giữ Vietlott làm nguồn chính. Dùng vietvudanh/vietlott-data cho lịch sử, đối chiếu và dự phòng. Dừng đồng bộ khi hai nguồn xung đột. Giữ trạng thái xác nhận từng nguồn và các khoảng thiếu mã kỳ.
- Giữ mã kỳ và bộ ba Max 3D dưới dạng chuỗi có số 0 đầu. Dùng giờ Việt Nam. Tách số chính, số đặc biệt và các nhóm giải theo quy tắc trong src/analysis.js.
- Phân biệt dữ liệu trực tiếp trên trình duyệt với kho dùng cho thống kê. Chỉ hiển thị kết quả hoàn tất. Giữ bộ lọc khi cập nhật. Khi kỳ đã đến hạn, chỉ kết thúc chờ sau khi xác nhận mã kỳ đó hoặc kỳ mới hơn. Kiểm thử cả trường hợp nguồn dời giờ nhưng vẫn trả mã kỳ cũ. Không diễn giải tần suất quá khứ thành dự báo.
- Khi thay đổi ePlus, giữ phiên bản và bộ đã công bố. Xếp hạng Top 3 trước khi xem kết quả, chỉ chấm theo đúng mã kỳ. Mô phỏng chỉ dùng 30 kỳ liền trước mỗi kỳ đích, tách khỏi điểm công bố và không chọn hạng thắng sau khi quay. Kiểm thử cả 7 sản phẩm, giới hạn cỡ mẫu và trường hợp thiếu mã.

- Với cả 7 game, kiểm tra riêng số trùng kỳ trước và số khớp kỳ đích. So sánh cùng cửa sổ với v3, v4 và kỳ vọng ngẫu nhiên. Giữ các công thức cũ tái lập được. Không thưởng thêm cho kỳ mới nhất khi hòa điểm, không cấm trùng tuyệt đối. Kiểm tra bộ ba thưa, số 0 đầu, vị trí Pro, mặt lặp Bingo và số đặc biệt riêng. Chạy lại kiểm thử chống lặp và ghi rõ thay đổi trước khi đổi công thức.
- Giữ mã phiên bản trong dữ liệu và hồ sơ công bố. Không hiện phiên bản trong nội dung giao diện, kể cả HTML tĩnh, công thức, mô phỏng và đối chiếu.

## Web và dữ liệu cho công cụ tìm kiếm

- Cập nhật danh mục tại src/catalog.js. Giữ các liên kết #analysis, #history và #data hoạt động. Khai báo các mục tại src/routes.js. Dùng liên kết HTML có đường dẫn riêng cho mỗi trang, kể cả Dữ liệu. Chỉ dùng hash để nhận diện liên kết cũ. Kiểm tra HTML tạo sẵn, canonical, sitemap, nút quay lại và tải lại ở URL sâu.
- Sửa nguồn trong scripts/discovery.js và các mẫu liên quan. Tạo HTML, Markdown, JSON-LD và danh mục từ cùng bản thống kê. Mọi câu trả lời trong FAQPage phải xuất hiện trên trang và khớp dữ liệu nguồn.
- Tạo lại dist/ bằng lệnh build. Không commit dist/ hay dữ liệu thu thập ngoài phạm vi thay đổi. Tệp agents.md xuất bản cho người đọc dữ liệu được tạo riêng với tài liệu này.

## Kiểm tra

Chạy lần lượt trong thư mục gốc với Node.js 24 và Chrome có sẵn.

```sh
npm ci --ignore-scripts
npm test
npm run build
git diff --exit-code -- data/
npm run test:web
```

Có thể đặt CHROME_PATH trỏ đến Chromium. Kiểm tra các trang sản phẩm khi tắt JavaScript và luồng cập nhật trực tiếp khi bật JavaScript. Lệnh npm start gọi nguồn thật và cập nhật dữ liệu, chỉ chạy khi cần đồng bộ.
