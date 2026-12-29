# Vietlott Lab

**Liệu sáu số xuất hiện nhiều nhất trong 100 kỳ gần đây có trùng nhiều hơn ở kỳ tiếp theo?** Vietlott Lab kiểm tra giả thuyết này với Power 6/55 và Mega 6/45. Bạn có thể xem tần suất, tải dữ liệu và chạy lại phép thử trên máy của mình.

Dự án nghiên cứu độc lập của cộng đồng, không đại diện cho Vietlott. Các kết quả dưới đây chỉ mô tả dữ liệu quá khứ.

## Kết quả đầu tiên

Mỗi giá trị là số lượng số chính trùng trung bình trên một kỳ kiểm tra. Các mốc dưới đây giữ nguyên theo lần phân tích đầu tiên. Dashboard và [báo cáo JSON](data/report.json) cập nhật theo dữ liệu mới.

| Sản phẩm | Kỳ cuối | Kỳ kiểm tra | 6 số hay ra | 6 số ít ra | Kỳ vọng ngẫu nhiên | Dải tham chiếu 95% |
|---|---|---:|---:|---:|---:|---:|
| [Power 6/55](data/power655.csv) | 26/12/2026 | 1.342 | 0,648 | 0,651 | 0,655 | 0,616–0,693 |
| [Mega 6/45](data/mega645.csv) | 27/12/2026 | 1.310 | 0,811 | 0,783 | 0,800 | 0,758–0,842 |

Cả hai cách chọn đều nằm trong dải biến động dự kiến ở từng sản phẩm. Dữ liệu này chưa cho thấy lợi thế rõ ràng của việc chọn theo tần suất. Phép thử không đo lợi nhuận, xác suất trúng Jackpot hay tính công bằng của toàn bộ quy trình quay số.

## Chạy trên máy

Dùng Python 3.10 trở lên với cơ sở múi giờ IANA. Trên Windows có thể cần cài thêm `tzdata`. Với dữ liệu đã lưu, các lệnh sau chạy ngoại tuyến từ thư mục gốc.

```sh
python3 -m unittest discover -s tests -v
python3 research.py
python3 -m http.server 8000 --bind 127.0.0.1
```

Mở [dashboard](http://127.0.0.1:8000/). Chuyển sản phẩm hoặc xem 10, 30, 100, 500 kỳ và toàn bộ lịch sử. Màu thể hiện tần suất tương đối trong khoảng đã chọn. Mỗi ô cũng ghi số lần xuất hiện. Bộ lọc chỉ thay đổi bảng tần suất. Phép kiểm chứng luôn dùng toàn bộ lịch sử với cửa sổ 100 kỳ.

## Phương pháp

1. Ở kỳ thứ 101, xếp các số theo số lần xuất hiện trong 100 kỳ đầu. Chọn riêng 6 số nhiều nhất và 6 số ít nhất. Nếu bằng nhau, ưu tiên số nhỏ hơn.
2. Đếm số trùng với 6 số chính của kỳ 101. Sau khi chấm điểm, thêm kỳ 101 và loại kỳ đầu. Lặp đến cuối dữ liệu. Không dùng số đặc biệt.
3. Với mỗi cách chọn, lưu số kỳ đạt 0 đến 6 số trùng trong `test.hits`. Trung bình bằng tổng tích giữa số trùng và số kỳ tương ứng, chia cho `test.trials`.
4. Giả sử các kỳ độc lập và mọi tổ hợp đều có xác suất bằng nhau. Với N số, số trùng của một bộ 6 số chọn trước tuân theo phân phối siêu bội. Kỳ vọng chính xác là 36/N. Phương sai là `6 × (6/N) × (1 − 6/N) × (N − 6)/(N − 1)`. Dải tham chiếu cho trung bình là kỳ vọng ± 1,96 lần căn bậc hai của phương sai chia cho số kỳ kiểm tra (phép chia nằm trong căn).

Dải 95% dùng xấp xỉ chuẩn cho từng phương pháp riêng lẻ. Các kết quả có thể tương quan với nhau. Nếu thử nhiều cửa sổ hoặc nhiều mô hình, cần điều chỉnh cho việc so sánh nhiều lần và đánh giá lại trên các kỳ chưa dùng để chọn mô hình.

## Dữ liệu

Nguồn là [vietvudanh/vietlott-data](https://github.com/vietvudanh/vietlott-data/tree/main/data) theo [giấy phép đi kèm](data/LICENSE). Bản đầu sử dụng hai tệp sau.

| Nguồn | Git blob | Phạm vi ban đầu |
|---|---|---|
| power655.jsonl | `a890f72295dfb1660c9fd1b39b2b9ed1015ca1da` | #00001–#01442 |
| power645.jsonl | `a676846197f7a411803761b25a8db171af4b312b` | #00198–#01607 |

Mega bắt đầu từ kỳ 198 do giới hạn của nguồn. CSV lưu mã kỳ, ngày tại Việt Nam, 6 số chính tăng dần và cột bonus (trống với Mega). Tệp JSON lưu tần suất theo thứ tự 01 đến N. Ứng dụng chỉ tải tệp JSON khi mở trang.

**Hiệu chỉnh Power #00944.** Bản nguồn ban đầu ghi trùng dữ liệu Mega ngày 23/09/2022. [Kết quả Power ngày 14/10/2023](https://vietnambiz.vn/ket-qua-vietlott-power-655-ngay-14102023-jackpot-2-hon-5-ty-dong-tim-thay-chu-nhan-moi-2023101419117252.htm) là 08, 23, 30, 34, 38, 47 và số đặc biệt 10. Chỉ thay khi mã kỳ, ngày và toàn bộ dãy số sai đều trùng khớp. Giữ nguyên bản ghi Mega.

### Đồng bộ

- Chạy `python3 research.py --refresh` để lấy hai tệp từ GitHub hoặc dùng `python3 research.py --source-dir /path/to/jsonl` với bản tải sẵn.
- Chương trình kiểm tra mã kỳ liên tục, ngày tăng dần, lịch quay, phạm vi số, số trùng và số đặc biệt. Nếu dữ liệu cũ bị sửa hoặc bị cắt ngắn, chương trình dừng trước khi ghi. Cần đối chiếu nguồn và thêm kiểm thử trước khi chấp nhận thay đổi lịch sử.
- GitHub Actions kiểm tra PR và các lần push lên main. Lịch đồng bộ chạy lúc 20:37 giờ Việt Nam mỗi ngày hoặc chạy thủ công trên main. Chỉ các tệp CSV và JSON đã qua kiểm tra được ghi vào main. Nhánh cần cho phép GitHub Actions ghi dữ liệu. Kỳ mới có thể xuất hiện trễ nếu nguồn chưa cập nhật.

## Hướng nghiên cứu tiếp theo

- So sánh tần suất cực đại và khoảng chờ với mô phỏng rút số không hoàn lại.
- Đo mức ổn định qua các giai đoạn và so sánh mô hình trên cùng các kỳ chưa quan sát.
- Thu thập thêm giá trị giải và số lượt trúng từng hạng để nghiên cứu Jackpot. Chỉ từ kết quả quay không thể kết luận người chơi thường mua bộ số nào.
