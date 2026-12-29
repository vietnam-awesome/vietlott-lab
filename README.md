# Vietlott Lab

**Liệu sáu số xuất hiện nhiều nhất trong 100 kỳ gần đây có trùng nhiều hơn ở kỳ tiếp theo?** Vietlott Lab kiểm tra giả thuyết này với Power 6/55 và Mega 6/45. Bạn có thể xem tần suất, tải dữ liệu và chạy lại phép thử trên máy của mình.

Dự án nghiên cứu độc lập của cộng đồng, không đại diện cho Vietlott. Các kết quả dưới đây chỉ mô tả dữ liệu quá khứ.

## Khám phá trên dashboard

- **Ngày vắng mặt** tính từ lần xuất hiện gần nhất của từng số đến ngày quay mới nhất của sản phẩm. Một số xuất hiện trong kỳ đó có giá trị 0 ngày. Chọn một ô để xem ngày gần nhất, số ngày, số kỳ đã vắng và tần suất.
- **Tần suất** đếm số lần xuất hiện trong 10, 30, 100, 500 kỳ hoặc toàn bộ lịch sử. Màu thay đổi theo khoảng đang xem. Bộ lọc này không cắt ngắn lịch sử dùng để tính ngày vắng mặt.
- **Top 10** xếp theo chỉ số đang xem. Nếu bằng nhau, số nhỏ hơn đứng trước. Bạn có thể đổi thứ tự ma trận hoặc mở 10 kỳ gần nhất để kiểm tra kết quả.
- **Tính cả số đặc biệt** chỉ có ở Power 6/55. Mặc định ma trận và Top 10 tính 6 số chính. Khi bật, số đặc biệt cũng được tính cho cả ngày vắng mặt và tần suất. Ví dụ ở kỳ #01442, số 32 vắng 102 ngày nếu chỉ tính 6 số chính và 30 ngày nếu tính thêm số đặc biệt.
- **Kiểm chứng** tách riêng các giá trị trung bình và dải tham chiếu trong mục có thể mở rộng. Mọi phép kiểm chứng luôn dùng 6 số chính.

Phần thống kê tương tác chạy bằng JavaScript thuần trong [statistics.mjs](statistics.mjs) và [app.js](app.js). Cách tính ngày theo mốc kỳ cuối và cách sắp thứ tự tham khảo [Vietlott Data](https://vietvudanh.github.io/vietlott-data/) và [DaysSince trong mã Go](https://github.com/vietvudanh/vietlott-data/blob/main/crawler/internal/render/stats.go). Phần thu thập, đối chiếu và tạo báo cáo ngoại tuyến vẫn chạy bằng Python.

## Kết quả nghiên cứu

Mỗi giá trị là số lượng số chính trùng trung bình trên một kỳ kiểm tra. Bảng dưới dùng lịch sử từ kỳ 00001 cho cả hai sản phẩm. Dashboard và [báo cáo JSON](data/report.json) cập nhật theo dữ liệu mới.

| Sản phẩm | Kỳ cuối | Kỳ kiểm tra | 6 số hay ra | 6 số ít ra | Kỳ vọng ngẫu nhiên | Dải tham chiếu 95% |
|---|---|---:|---:|---:|---:|---:|
| [Power 6/55](data/power655.csv) | 26/12/2026 | 1.342 | 0,648 | 0,651 | 0,655 | 0,616–0,693 |
| [Mega 6/45](data/mega645.csv) | 27/12/2026 | 1.507 | 0,806 | 0,793 | 0,800 | 0,760–0,840 |

Cả hai cách chọn đều nằm trong dải biến động dự kiến ở từng sản phẩm. Dữ liệu này chưa cho thấy lợi thế rõ ràng của việc chọn theo tần suất. Phép thử không đo lợi nhuận, xác suất trúng Jackpot hay tính công bằng của toàn bộ quy trình quay số.

## Chạy trên máy

Dùng Python 3.10 trở lên với cơ sở múi giờ IANA. Trên Windows có thể cần cài thêm `tzdata`. Dùng Node.js 24 để kiểm thử JavaScript. Không cần cài gói npm. Với dữ liệu đã lưu, các lệnh sau chạy ngoại tuyến từ thư mục gốc.

```sh
node --test tests/statistics.test.mjs
python3 -m unittest discover -s tests -v
python3 research.py
python3 -m http.server 8000 --bind 127.0.0.1
```

Mở [dashboard](http://127.0.0.1:8000/). Dùng máy chủ HTTP để trình duyệt tải mô-đun JavaScript và dữ liệu cùng nguồn.

## Phương pháp

1. Ở kỳ thứ 101, xếp các số theo số lần xuất hiện trong 100 kỳ đầu. Chọn riêng 6 số nhiều nhất và 6 số ít nhất. Nếu bằng nhau, ưu tiên số nhỏ hơn.
2. Đếm số trùng với 6 số chính của kỳ 101. Sau khi chấm điểm, thêm kỳ 101 và loại kỳ đầu. Lặp đến cuối dữ liệu. Không dùng số đặc biệt.
3. Với mỗi cách chọn, lưu số kỳ đạt 0 đến 6 số trùng trong `test.hits`. Trung bình bằng tổng tích giữa số trùng và số kỳ tương ứng, chia cho `test.trials`.
4. Giả sử các kỳ độc lập và mọi tổ hợp đều có xác suất bằng nhau. Với N số, số trùng của một bộ 6 số chọn trước tuân theo phân phối siêu bội. Kỳ vọng chính xác là 36/N. Phương sai là `6 × (6/N) × (1 − 6/N) × (N − 6)/(N − 1)`. Dải tham chiếu cho trung bình là kỳ vọng ± 1,96 lần căn bậc hai của phương sai chia cho số kỳ kiểm tra (phép chia nằm trong căn).

Dải 95% dùng xấp xỉ chuẩn cho từng phương pháp riêng lẻ. Các kết quả có thể tương quan với nhau. Nếu thử nhiều cửa sổ hoặc nhiều mô hình, cần điều chỉnh cho việc so sánh nhiều lần và đánh giá lại trên các kỳ chưa dùng để chọn mô hình.

## Dữ liệu

### Nguồn chính và phạm vi

Vietlott Lab tự đọc bảng kết quả công khai trên **vietlott.vn**. Lần thu thập toàn bộ dưới đây bổ sung 197 kỳ Mega trước ngày 25/10/2017, nên chỉ số Mega thay đổi so với báo cáo ban đầu.

| Sản phẩm | Lịch sử chính thức | Phạm vi đã tải lần đầu từ Vietlott | Nguồn đối chiếu |
|---|---|---|---|
| Power 6/55 | [Bảng kết quả](https://vietlott.vn/vi/san-pham/power-6-55/ket-qua.html) | #00001–#01442, từ 01/08/2017 | [power655.jsonl](https://github.com/vietvudanh/vietlott-data/blob/main/data/power655.jsonl) từ #00001 |
| Mega 6/45 | [Bảng kết quả](https://vietlott.vn/vi/san-pham/mega-6-45/ket-qua.html) | #00001–#01607, từ 20/07/2016 | [power645.jsonl](https://github.com/vietvudanh/vietlott-data/blob/main/data/power645.jsonl) từ #00198 |

Nguồn thứ hai là [vietvudanh/vietlott-data](https://github.com/vietvudanh/vietlott-data) theo [giấy phép đi kèm](data/LICENSE). Repo này cũng thu thập dữ liệu Vietlott, nên việc khớp hai bản ghi chủ yếu giúp phát hiện lỗi thu thập, lưu trữ hoặc xử lý.

**Ngoại lệ Power #00944.** Bản dự phòng ban đầu ghi trùng kỳ Mega 23/09/2022. Chỉ khi mã, ngày và toàn bộ bộ số sai trùng khớp, bộ đọc JSONL mới dùng kết quả [14/10/2023](https://vietnambiz.vn/ket-qua-vietlott-power-655-ngay-14102023-jackpot-2-hon-5-ty-dong-tim-thay-chu-nhan-moi-2023101419117252.htm) đã xác minh. Ngoại lệ không áp dụng cho CSV hay kết quả chính thức.

### Cách đồng bộ và đối chiếu

- `python3 research.py --refresh` đọc trang kết quả mới nhất, lùi từng trang đến kỳ đã xác nhận trước đó nếu cần, rồi lấy kết quả kỳ gần nhất từ [Power](https://media.vietlott.vn/vlp-results/draws/results/power655.json) hoặc [Mega](https://media.vietlott.vn/vlp-results/draws/results/mega645.json). Chỉ chấp nhận JSON đã hoàn tất quay. Sau đó tải JSONL để so sánh các kỳ chung theo mã, ngày, sáu số chính và số đặc biệt.
- Nếu Vietlott bị lỗi hoặc chậm cập nhật, chương trình dùng các kỳ mới hợp lệ từ JSONL và đánh dấu chờ xác nhận. Khi Vietlott trở lại, các kỳ này được kiểm tra lại. Nếu JSONL lỗi, kết quả chính thức vẫn được lưu. Hai nguồn cùng lỗi, thiếu mã kỳ hoặc kết quả hợp lệ mâu thuẫn sẽ dừng cả đợt trước khi ghi. Xem lỗi trong Actions và đối chiếu bản gốc trước khi sửa.
- `python3 research.py --audit` đọc lại tất cả trang lịch sử với khoảng nghỉ một giây giữa hai trang của mỗi sản phẩm. Lệnh này cần truy cập được kho lịch sử chính thức. Chạy thủ công khi cần kiểm tra lại dữ liệu cũ.
- `python3 research.py --source-dir /path/to/jsonl` nhập hai tệp đối chiếu đã tải sẵn vào bản sao hiện có, giữ nguyên 197 kỳ đầu Mega. `python3 research.py` chỉ tạo lại báo cáo từ dữ liệu trong repo.
- GitHub Actions kiểm tra PR và các lần push lên main. Lịch đồng bộ chạy lúc 20:37 giờ Việt Nam mỗi ngày hoặc chạy thủ công trên main. Nhánh cần cho phép GitHub Actions ghi các tệp dữ liệu đã qua kiểm tra. Lịch chạy không bảo đảm nguồn đã có kết quả ngay.

### Định dạng và giới hạn

CSV lưu mã kỳ, ngày tại Việt Nam, 6 số chính tăng dần và cột bonus (trống với Mega). Dashboard tải [report.json](data/report.json) và CSV của sản phẩm đang chọn. Mỗi CSV được giữ trong bộ nhớ đến khi tải lại trang. Nếu kỳ cuối trong CSV khác báo cáo, ứng dụng báo lỗi để tránh trộn hai bản dữ liệu. Thuộc tính `source` cho biết kỳ mới nhất đã được Vietlott xác nhận hay chưa, có khớp nguồn phụ hay không và số kỳ còn chờ.

[sources.json](data/sources.json) ghi mốc liên tục cuối cùng từ Vietlott (`official_through`), các kỳ chính thức sau khoảng trống (`official_extra`) và mốc của nguồn phụ (`reference_through`, tính từ kỳ đầu của nguồn đó). Mốc đã ghi nhận được giữ qua các lần nguồn gián đoạn.

Trường `prizes` chỉ lưu những kỳ có thông tin thưởng hợp lệ từ JSON chính thức trong lúc đồng bộ. Hai mảng `amounts` (đồng) và `counts` (lượt trúng) theo thứ tự Jackpot 1, Jackpot 2 (hoặc một Jackpot cho Mega), Nhất, Nhì, Ba. `gross_vnd` là tổng thưởng ước tính trước thuế, cộng một lần mỗi quỹ Jackpot có người trúng và nhân tiền từng giải cố định với số lượt trúng. Không dùng giá trị Jackpot dự kiến của kỳ kế tiếp. Bảng lịch sử không chứa chi tiết trả thưởng hay địa phương trúng giải, nên không suy diễn các trường thiếu hoặc xem chúng là số 0.

## Hướng nghiên cứu tiếp theo

- So sánh tần suất cực đại và khoảng chờ với mô phỏng rút số không hoàn lại.
- Đo mức ổn định qua các giai đoạn và so sánh mô hình trên cùng các kỳ chưa quan sát.
- Mở rộng lịch sử tiền thưởng khi có thêm nguồn chính thức. Chỉ từ kết quả quay không thể kết luận người chơi thường mua bộ số nào.
