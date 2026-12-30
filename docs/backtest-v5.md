# So sánh ePlus trên 3.500 kỳ đích

Dữ liệu tại commit `c6bc6e17`. Gọi `benchmark(game, draws, 500)` với dữ liệu theo thứ tự thời gian như trong `scripts/build-web.js`. Mỗi bộ Top 1 được chọn trước khi chấm, dùng đúng 30 kỳ liền trước. Bỏ qua cửa sổ thiếu mã. Đây là mô phỏng lịch sử, không phải kết quả công bố trực tiếp.

## Khớp kỳ đích

Tỷ lệ phần trăm số chính, mặt hoặc bộ ba khớp trên tổng số dự đoán chính (`hits / count`). Max 3D Pro yêu cầu đúng vị trí. Keno dò 10 số trên 20 số. Cột ngẫu nhiên là kỳ vọng theo luật trò chơi. Các tỷ lệ này không phải xác suất trúng giải.

| Game | Từ kỳ | Đến kỳ | v3 (%) | v4 (%) | v5 (%) | Ngẫu nhiên (%) |
|---|---|---|---:|---:|---:|---:|
| power655 | 00943 | 01442 | 10.57 | 10.93 | 11.33 | 10.91 |
| mega645 | 01108 | 01607 | 12.47 | 13.03 | 12.60 | 13.33 |
| lotto535 | 00598 | 01097 | 15.40 | 14.68 | 14.28 | 14.29 |
| keno | 0307814 | 0308313 | 24.84 | 24.50 | 24.96 | 25.00 |
| bingo18 | 0202822 | 0203321 | 39.80 | 37.87 | 38.13 | 36.66 |
| max3d | 00678 | 01177 | 0.00 | 0.10 | 0.10 | 0.20 |
| max3dpro | 00324 | 00823 | 0.10 | 0.20 | 0.20 | 0.10 |

## Trùng kỳ trước

Ba cột đầu đếm số lần trùng toàn bộ phần chính trong 500 kỳ. Hai cột cuối là số giá trị chính trùng trung bình mỗi kỳ.

| Game | v3 | v4 | v5 | TB v4 | TB v5 |
|---|---:|---:|---:|---:|---:|
| power655 | 0 | 1 | 0 | 2.79 | 0.986 |
| mega645 | 0 | 3 | 0 | 2.932 | 1.034 |
| lotto535 | 0 | 0 | 0 | 2.458 | 0.922 |
| keno | 0 | 4 | 0 | 6.612 | 3.07 |
| bingo18 | 118 | 283 | 31 | 2.178 | 1.282 |
| max3d | 204 | 448 | 0 | 1.896 | 0.004 |
| max3dpro | 296 | 463 | 0 | 1.922 | 0.014 |

Số đặc biệt trùng kỳ trước ở Power giảm từ 314 xuống 26 lần, Lotto từ 237 xuống 59 lần. Tỷ lệ khớp kỳ đích so với v4 tăng ở Power, Keno và Bingo, giảm ở Mega và Lotto, giữ nguyên ở hai trò Max. Không có căn cứ kết luận tăng xác suất trúng. Không dùng kết quả kỳ đích để thay đổi thứ hạng đã chọn.
