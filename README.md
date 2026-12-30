# Vietlott Lab

Tra cứu và phân tích kết quả **7 sản phẩm Vietlott** trên máy tính hoặc điện thoại. Web gồm ba mục Phân tích, Lịch sử và Dữ liệu. Mỗi mục có URL riêng để chia sẻ, chẳng hạn [phân tích Lotto 5/35](https://vietlott.eplus.dev/lotto-5-35/phan-tich/), [lịch sử Max 3D Pro](https://vietlott.eplus.dev/max-3d-pro/lich-su/) và [dữ liệu Keno](https://vietlott.eplus.dev/keno/du-lieu/).

[![Giao diện phân tích trên máy tính](docs/desktop.webp)](docs/desktop.webp)

[Xem giao diện trên điện thoại](docs/mobile.webp)

| Sản phẩm | Cách đọc kết quả và thống kê |
|---|---|
| Power 6/55 | 6 số chính, tùy chọn tính thêm số đặc biệt |
| Mega 6/45 | 6 số chính từ 01 đến 45 |
| [Lotto 5/35](https://vietlott.vn/vi/san-pham/lotto-5-35/ket-qua.html) | 5 số chính và ma trận riêng cho số đặc biệt 01–12 |
| [Keno](https://vietlott.vn/vi/san-pham/keno/ket-qua.html) | 20 số khác nhau trong 01–80 |
| [Bingo18](https://vietlott.vn/vi/san-pham/bingo-18/ket-qua.html) | Tổng 03–18 hoặc từng mặt 1–6, đếm cả lần lặp |
| [Max 3D](https://vietlott.vn/vi/san-pham/max-3d/ket-qua.html) và [Max 3D Pro](https://vietlott.vn/vi/san-pham/max-3d-pro/ket-qua.html) | Thống kê riêng từng sản phẩm, chọn cặp đặc biệt hoặc cả 20 bộ ba. Ma trận phân trang từ 000 đến 999 |

**Liệu sáu số xuất hiện nhiều nhất trong 100 kỳ gần đây có trùng nhiều hơn ở kỳ tiếp theo?** Vietlott Lab kiểm tra giả thuyết này với Power 6/55 và Mega 6/45. Bạn có thể xem tần suất, tải dữ liệu và chạy lại phép thử trên máy của mình.

Dự án nghiên cứu độc lập của cộng đồng, không đại diện cho Vietlott. Các kết quả dưới đây chỉ mô tả dữ liệu quá khứ.

## Tra cứu qua công cụ tìm kiếm và trợ lý AI

[Trang chủ](https://vietlott.eplus.dev/) liên kết đến 7 trang kết quả đọc được khi tắt JavaScript, chẳng hạn [Power 6/55](https://vietlott.eplus.dev/power-6-55.html). Mỗi trang có 10 kỳ gần nhất trong kho, thống kê tần suất 100 kỳ, câu hỏi thường gặp, tình trạng đối chiếu và liên kết tải dữ liệu. Bấm **Lịch sử kết quả** để xem tối đa 30 kỳ và kiểm tra kết quả trực tiếp trên trình duyệt.

Sitemap gồm 50 URL. Ngoài trang chủ và 7 trang kết quả, mỗi sản phẩm có 6 trang tra cứu. Ví dụ với Power 6/55, các đường dẫn đều nằm dưới `/power-6-55/`.

| Trang | Đường dẫn | Nội dung |
|---|---|---|
| Ma trận | [phan-tich/](https://vietlott.eplus.dev/power-6-55/phan-tich/) | Tần suất, ngày và kỳ vắng |
| Xu hướng | [xu-huong/](https://vietlott.eplus.dev/power-6-55/xu-huong/) | So sánh hai giai đoạn |
| Cặp số | [cap-so/](https://vietlott.eplus.dev/power-6-55/cap-so/) | Cặp xuất hiện và số lặp giữa hai kỳ |
| Phân bố | [phan-bo/](https://vietlott.eplus.dev/power-6-55/phan-bo/) | Nhóm tổng, chẵn và lẻ |
| Lịch sử | [lich-su/](https://vietlott.eplus.dev/power-6-55/lich-su/) | Kết quả từng kỳ |
| Dữ liệu | [du-lieu/](https://vietlott.eplus.dev/power-6-55/du-lieu/) | Nguồn, phạm vi và tệp CSV, JSON |

Mỗi đường dẫn có tệp HTML chứa nội dung được React tạo lúc build. Khi bật JavaScript, điều hướng giữa các mục dùng History API. Các liên kết cũ như `#data/keno` được chuyển sang URL tương ứng bằng `replaceState`. Các tệp dữ liệu tại `/data/` vẫn giữ nguyên địa chỉ. Trường `pages` trong danh mục JSON liệt kê cả 6 trang của mỗi sản phẩm.

| Mục đích | Tài nguyên |
|---|---|
| Khám phá các trang HTML | [robots.txt](https://vietlott.eplus.dev/robots.txt) và [sitemap.xml](https://vietlott.eplus.dev/sitemap.xml) |
| Đọc nội dung bằng Markdown | [Chỉ mục llms.txt](https://vietlott.eplus.dev/llms.txt), [bản tổng hợp llms-full.txt](https://vietlott.eplus.dev/llms-full.txt) và [từng sản phẩm](https://vietlott.eplus.dev/index.md) |
| Tra cứu bằng chương trình | [Danh mục JSON](https://vietlott.eplus.dev/data/catalog.json) có mã kỳ, ngày, nguồn, số mã thiếu và đường dẫn đến CSV, thống kê, phân tích |
| Trích dẫn đúng kỳ và nguồn | [Hướng dẫn cho trợ lý AI](https://vietlott.eplus.dev/agents.md) |
| Chỉnh sửa mã nguồn | [AGENTS.md](AGENTS.md) |

Lệnh `npm run build` tạo các tài nguyên trên từ cùng kho với CSV. Các trang có URL chuẩn, ảnh chia sẻ và JSON-LD mô tả website, danh mục, bộ dữ liệu và phần hỏi đáp. Khi trích dẫn, ghi rõ mã kỳ và ngày cuối trong kho. Kết quả trực tiếp có thể mới hơn.

Mặc định các liên kết tuyệt đối dùng `https://vietlott.eplus.dev/`. Khi triển khai bản riêng, đặt `SITE_URL` thành URL HTTPS của bản đó trước khi build. Nếu triển khai trong thư mục con, cấu hình robots.txt ở gốc tên miền và trỏ đến sitemap tương ứng.

## Cập nhật kết quả khi mở web

- **Theo giờ quay** bật mặc định. Trình duyệt lấy kết quả và lịch của sản phẩm đang xem từ [JSON công khai của Vietlott](https://media.vietlott.vn/vlp-results/draws/results/keno.json). Trang đặt hẹn theo mã và giờ kỳ kế tiếp. Khi còn xa giờ quay, web kiểm tra thay đổi lịch sau tối đa 30 phút. Nếu thiếu lịch hợp lệ, Keno và Bingo18 kiểm tra sau 30 giây, các trò còn lại sau 5 phút.
- Đến giờ quay, web tự lấy kết quả mà vẫn giữ trang, sản phẩm và bộ lọc. Nếu nguồn vẫn trả về kỳ trước hoặc đang quay, web giữ kỳ đã xác nhận và kiểm tra lại sau 5 giây cho Keno và Bingo18, 10 giây cho các trò còn lại. Sau 2 phút chờ, khoảng cách tăng lên 30 giây. Sau 10 phút, web kiểm tra mỗi phút. Khi đã đến hạn, web giữ mã kỳ đang chờ kể cả khi nguồn dời giờ, trả lại kết quả cũ hoặc báo đang đồng bộ. Mục **Kiểm tra lại sau** hiển thị thời gian đến lần thử tiếp theo. Nếu nguồn đưa ra mốc gần hơn, web ưu tiên kiểm tra ở mốc đó. Chỉ kết quả hoàn tất và hợp lệ có mã kỳ bằng hoặc cao hơn mã đang chờ mới kết thúc lượt chờ. Hai kỳ có thể trùng bộ số.
- Giờ quay và đồng hồ đếm ngược dùng giờ Việt Nam (UTC+7). Đồng hồ phụ thuộc vào giờ thiết bị và lịch do nguồn cung cấp. Khi hết giờ, web đợi nguồn xác nhận. Thời điểm kiểm tra là thời điểm trình duyệt nhận kết quả. Nguồn có thể cập nhật trễ.
- Bấm **Theo giờ quay** để tạm dừng, bấm **Đã tạm dừng** để bật lại. **Làm mới** vẫn hoạt động khi đã tạm dừng. Khi tab bị ẩn hoặc mất mạng, web ngưng gọi nguồn và kiểm tra lại lúc quay về nếu chế độ tự động đang bật. Nếu yêu cầu thất bại hoặc dữ liệu mâu thuẫn, kết quả đã xác nhận được giữ nguyên. Khoảng cách thử lại tăng dần đến một phút, luôn ưu tiên giờ quay sắp tới.
- Kết quả và 30 bản ghi gần đây được ghép theo mã kỳ trong bộ nhớ. Tìm mã kỳ hoặc ngày trong mục **Lịch sử**. Thống kê, kiểm chứng và CSV dùng kho đã đối chiếu. Nếu kỳ mới hơn kho, web hiển thị cả hai mốc. Khi đang bật tự động và tab hiển thị, web kiểm tra bản thống kê đã xuất bản mỗi 15 phút trong thời gian kho còn chậm hơn kết quả. Khi có bản mới phù hợp, web cập nhật ngay trong trang. Việc kiểm tra này không kích hoạt GitHub Actions. Kết quả đang quay dở không được tính.
- Khi mở trực tiếp một trang sản phẩm, web giữ bản HTML sẵn có cho tới khi tải xong dữ liệu. Nếu tệp thống kê chưa tải được, web tự thử lại sau 5 giây, tăng dần tới một phút và thử ngay khi có mạng trở lại. Lỗi tệp phân tích nâng cao không chặn cập nhật kết quả trực tiếp. Khi chuyển sản phẩm lần đầu trong ứng dụng, web hiển thị khung chờ. Khi làm mới, kết quả hiện có vẫn hiển thị. [Xem khung chờ](docs/skeleton.webp) · [Xem kết quả trên điện thoại](docs/updates.webp) · [Tự cập nhật kỳ Bingo18](docs/scheduled-update.webp)

## So sánh và phân tích theo sản phẩm

Trong **Phân tích**, chuyển giữa Ma trận, Xu hướng, Cặp số và Phân bố. Chọn sản phẩm, khoảng thống kê và nhóm kết quả. Các mục dùng kỳ cuối ghi trong kho. Khi có kết quả trực tiếp mới hơn, trang ghi rõ hai mốc. Mỗi sản phẩm chỉ tải thêm một tệp JSON khi mở phân tích mở rộng.

- **Xu hướng** so sánh số lần xuất hiện ở hai giai đoạn liền kề, cùng số bản ghi và không chồng lấn. Chọn một số trong danh sách hoặc bấm vào bảng tăng, giảm để xem hai khoảng mã kỳ và chênh lệch. Với toàn bộ lịch sử hoặc khi thiếu kỳ cho hai khoảng, dùng nửa đầu và nửa cuối. Nếu số bản ghi là số lẻ, bỏ một bản ghi chính giữa.
- **Cặp số** đếm số kỳ có hai giá trị khác nhau cùng xuất hiện. Không phân biệt thứ tự và không đếm lại cùng cặp trong một kỳ. Các nhóm chỉ có một giá trị mỗi kỳ (số đặc biệt Lotto và tổng Bingo18) hiển thị chuyển tiếp có thứ tự từ kỳ trước sang kỳ sau. Bảng lặp lại đếm số giá trị khác nhau cùng có mặt ở hai kỳ. Chỉ so sánh hai mã liên tiếp, bỏ qua chỗ thiếu mã.
- **Phân bố** cho biết tổng và số lượng chẵn, lẻ mỗi kỳ. Các khoảng tổng chứa cả hai đầu mút. Với Bingo18 có thêm thống kê các mặt giống nhau. Max 3D và Max 3D Pro hiển thị tần suất từng chữ số ở hàng trăm, chục, đơn vị và số bộ có chữ số lặp, tính cả số 0 đứng đầu.

Đường dẫn lưu sản phẩm và mục phân tích. Bộ lọc khác dùng giá trị mặc định khi mở trang mới.

[Xem so sánh tần suất](docs/trends.webp) · [Xem cặp số trên điện thoại](docs/pairs.webp) · [Xem phân bố Max 3D](docs/distribution.webp)

Các bảng mô tả những kỳ đã ghi nhận. Chênh lệch có thể do dao động ngẫu nhiên hoặc lịch sử thiếu kỳ. Xếp hạng không dự đoán kết quả lần quay tiếp theo.

## Khám phá trên dashboard

- **Ngày vắng mặt** tính từ lần xuất hiện gần nhất của từng số đến ngày quay mới nhất của sản phẩm. Một số xuất hiện trong kỳ đó có giá trị 0 ngày. Chọn một ô để xem ngày gần nhất, số ngày, số kỳ đã vắng và tần suất.
- **Tần suất** đếm số lần xuất hiện trong 10, 30, 100, 500 kỳ hoặc toàn bộ lịch sử. Màu thay đổi theo khoảng đang xem. Bộ lọc này không cắt ngắn lịch sử dùng để tính ngày vắng mặt.
- **Top 10** xếp theo chỉ số đang xem. Nếu bằng nhau, số nhỏ hơn đứng trước. Bạn có thể đổi thứ tự ma trận hoặc mở 30 kỳ gần nhất để kiểm tra kết quả.
- **Tính cả số đặc biệt** chỉ có ở Power 6/55. Mặc định ma trận và Top 10 tính 6 số chính. Khi bật, số đặc biệt cũng được tính cho cả ngày vắng mặt và tần suất. Ví dụ ở kỳ #01442, số 32 vắng 102 ngày nếu chỉ tính 6 số chính và 30 ngày nếu tính thêm số đặc biệt.
- **Kiểm chứng** tách riêng các giá trị trung bình và dải tham chiếu trong mục có thể mở rộng. Mọi phép kiểm chứng luôn dùng 6 số chính.

Web dùng React, Motion và Vite với JavaScript. [Bộ điều khiển](web/beui/Controls.jsx) chuyển từ [Tabs](https://beui.dev/r/tabs.json) và [Switch](https://beui.dev/r/switch.json) của beUI sang JSX với CSS cục bộ, không dùng âm thanh, có hỗ trợ bàn phím và giảm chuyển động. Xem [giấy phép MIT](web/beui/LICENSE). Bộ lọc, ma trận và bảng xếp hạng dùng kết quả [phân tích](src/analysis.js) tạo lúc build. Cách tính ngày theo mốc kỳ cuối và cách sắp thứ tự tham khảo [Vietlott Data](https://vietvudanh.github.io/vietlott-data/) và [DaysSince trong mã Go](https://github.com/vietvudanh/vietlott-data/blob/main/crawler/internal/render/stats.go). Crawler, đối chiếu nguồn, kiểm thử và tạo báo cáo đều dùng JavaScript trên Node.js 24.

## Kết quả nghiên cứu

Mỗi giá trị là số lượng số chính trùng trung bình trên một kỳ kiểm tra. Bảng dưới dùng lịch sử từ kỳ 00001 cho cả hai sản phẩm. Dashboard và [báo cáo JSON](data/report.json) cập nhật theo dữ liệu mới.

| Sản phẩm | Kỳ cuối | Kỳ kiểm tra | 6 số hay ra | 6 số ít ra | Kỳ vọng ngẫu nhiên | Dải tham chiếu 95% |
|---|---|---:|---:|---:|---:|---:|
| [Power 6/55](data/power655.csv) | 26/12/2026 | 1.342 | 0,648 | 0,651 | 0,655 | 0,616–0,693 |
| [Mega 6/45](data/mega645.csv) | 27/12/2026 | 1.507 | 0,806 | 0,793 | 0,800 | 0,760–0,840 |

Cả hai cách chọn đều nằm trong dải biến động dự kiến ở từng sản phẩm. Dữ liệu này chưa cho thấy lợi thế rõ ràng của việc chọn theo tần suất. Phép thử không đo lợi nhuận, xác suất trúng Jackpot hay tính công bằng của toàn bộ quy trình quay số.

## Chạy trên máy

Cài **Node.js 24** kèm npm. Chạy các lệnh sau ở thư mục gốc. Sau khi cài các gói theo lockfile, kiểm thử và tạo lại báo cáo đều chạy ngoại tuyến.

```sh
npm ci --ignore-scripts
npm test
npm run build
npm run serve
```

Mở [dashboard](http://127.0.0.1:8000/). Máy chủ Node.js lắng nghe trên 127.0.0.1 và chỉ phục vụ tài nguyên của dashboard trong thư mục dist. Đặt biến môi trường `PORT` để đổi cổng.

| Lệnh | Tác dụng | Dùng mạng ngoài |
|---|---|---|
| `npm start` | Đồng bộ kỳ mới và đối chiếu với nguồn dự phòng | Có |
| `npm run audit:draws` | Đọc lại Power và Mega từ kỳ đầu | Có |
| `npm run build` | Tạo báo cáo và web tĩnh trong dist/ | Không |
| `npm run report -- --source-dir /path/to/jsonl` | Nhập hai tệp JSONL trên máy để đối chiếu | Không |
| `npm test` | Kiểm tra crawler bằng dữ liệu mẫu, kiểm chứng thống kê và máy chủ | Không |
| `npm run test:web` | Kiểm tra web đã build bằng Chrome, có thể đặt CHROME_PATH | Không |

### Triển khai web

PR chạy kiểm thử và tạo artifact **vietlott-lab-web-pr-N** và ảnh giao diện **screenshots-pr-N**. Giải nén và phục vụ thư mục bằng máy chủ HTTP. Khi dùng GitHub Pages, chọn **Settings → Pages → Source → GitHub Actions**. Sau Research, workflow Pages and PR previews triển khai thư mục `dist/` sau khi main qua kiểm tra và sau mỗi lần đồng bộ thành công. Lịch mặc định 20:37 giờ Việt Nam mỗi ngày, kể cả với Keno và Bingo18. Lịch này áp dụng cho kho phân tích và CSV. Kết quả mới nhất trên trình duyệt có lịch kiểm tra riêng.

### Tổ chức mã nguồn

Quy trình tham khảo [arcade-crawler](https://github.com/hoangsvit/arcade-crawler) với Node.js 24, Crawlee, các mô-đun tách theo nhiệm vụ và GitHub Actions. Bảng Vietlott có sẵn trong HTML, nên crawler dùng BasicCrawler, fetch và Cheerio. Chromium chỉ phục vụ kiểm tra giao diện trong CI.

- [src/main.js](src/main.js) điều phối các chế độ chạy, kiểm tra cả hai sản phẩm rồi ghi qua tệp tạm.
- [src/crawler.js](src/crawler.js) quản lý hàng đợi trong bộ nhớ. Giới hạn hai yêu cầu đồng thời, tối đa hai lần thử lại sau lỗi tạm thời, thời gian tải 15 giây mỗi lần và 4 MB mỗi phản hồi với Power và Mega.
- [src/sync.js](src/sync.js) và [src/products.js](src/products.js) xử lý năm sản phẩm còn lại. Chỉ hai JSONL lớn của Keno và Bingo18 được phép đến 64 MB.
- [src/results.js](src/results.js) kiểm tra kết quả và giải thưởng cho cả crawler lẫn trình duyệt. [src/extractors.js](src/extractors.js) đọc HTML Power và Mega. [web/live.js](web/live.js) kiểm tra thời gian, đối chiếu và ghép các kỳ mới.
- [src/draws.js](src/draws.js) kiểm tra ngày theo giờ Việt Nam, mã kỳ, nguồn dự phòng và tính nhất quán với lịch sử.
- [src/insights.js](src/insights.js) tính các nhóm thống kê bổ sung khi build. [web/Insights.jsx](web/Insights.jsx) kiểm tra mã kỳ cuối và kích thước các khoảng trước khi hiển thị.
- [src/research.js](src/research.js) tạo các cửa sổ thống kê và kiểm chứng theo thứ tự thời gian. Bộ kiểm thử so khớp mọi cửa sổ của Power và Mega với thống kê của web.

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

### Năm sản phẩm bổ sung

Crawler đọc HTML trên vietlott.vn và kết quả đã hoàn tất trên media.vietlott.vn. Mỗi lần chạy, crawler đọc tối đa 40 trang mỗi sản phẩm, nghỉ một giây khi chuyển trang. Các tệp power535, keno, bingo18, 3d, 3d_pro trong [kho JSONL](https://github.com/vietvudanh/vietlott-data/tree/main/data) cung cấp lịch sử ban đầu, đối chiếu và dự phòng. Xung đột ngày hoặc bộ số sẽ dừng đồng bộ. Power và Mega được xử lý trước, sau đó đến nhóm năm sản phẩm. Actions chỉ commit khi cả hai nhóm thành công.

- Keno và Bingo18 có khoảng thiếu trong lịch sử. Web báo số mã kỳ thiếu giữa mã đầu và cuối, không suy diễn dữ liệu bị thiếu. Kho lưu CSV gzip theo quý. Web ghép lại khi build để tải CSV từng sản phẩm.
- CSV ghi nguồn cho mỗi kỳ. `vn` là Vietlott, `ref` là nguồn phụ, `both` là hai nguồn khớp toàn bộ và `ref+pair` là chỉ xác nhận cặp đặc biệt Max 3D qua HTML. Với Max 3D, các cột n1–n2, n3–n6, n7–n12, n13–n20 lần lượt thuộc giải đặc biệt, nhất, nhì và ba. Nhập dưới dạng văn bản để giữ số 0 ở đầu.
- Mục Kỳ vắng đếm số bản ghi sau lần xuất hiện cuối, kể cả trong cùng ngày. Mục Ngày vắng dùng ngày lịch. Hai chỉ số này dùng toàn bộ kho. Mục Tần suất chỉ đếm trong khoảng đã chọn.

### Đồng bộ và đối chiếu Power và Mega

- `npm start` đọc trang kết quả mới nhất, lùi từng trang đến kỳ đã xác nhận trước đó nếu cần, rồi lấy kết quả kỳ gần nhất từ [Power](https://media.vietlott.vn/vlp-results/draws/results/power655.json) hoặc [Mega](https://media.vietlott.vn/vlp-results/draws/results/mega645.json). Chỉ chấp nhận JSON đã hoàn tất quay. Sau đó tải JSONL để so sánh các kỳ chung theo mã, ngày, sáu số chính và số đặc biệt.
- Nếu Vietlott bị lỗi hoặc chậm cập nhật, chương trình dùng các kỳ mới hợp lệ từ JSONL và đánh dấu chờ xác nhận. Khi Vietlott trở lại, các kỳ này được kiểm tra lại. Nếu JSONL lỗi, kết quả chính thức vẫn được lưu. Hai nguồn cùng lỗi, thiếu mã kỳ hoặc kết quả hợp lệ mâu thuẫn sẽ dừng cả đợt trước khi ghi. Xem lỗi trong Actions và đối chiếu bản gốc trước khi sửa.
- `npm run audit:draws` đọc lại tất cả trang lịch sử với khoảng nghỉ một giây giữa hai trang của mỗi sản phẩm. Lệnh này cần truy cập được kho lịch sử chính thức. Chạy thủ công khi cần kiểm tra lại dữ liệu cũ.
- `npm run report -- --source-dir /path/to/jsonl` nhập hai tệp đối chiếu đã tải sẵn vào bản sao hiện có, giữ nguyên 197 kỳ đầu Mega. `npm run build` tạo lại báo cáo và toàn bộ trang web từ dữ liệu trong repo.
- GitHub Actions kiểm tra PR và các lần push lên main. Lịch đồng bộ chạy lúc 20:37 giờ Việt Nam mỗi ngày hoặc chạy thủ công trên main. Nhánh cần cho phép GitHub Actions ghi các tệp dữ liệu đã qua kiểm tra. Lịch chạy không bảo đảm nguồn đã có kết quả ngay.

### Định dạng và giới hạn

Ngoài nguồn kết quả trực tiếp, web đọc một JSON đã tổng hợp cho sản phẩm được chọn, gồm các cửa sổ, số lần xuất hiện, mốc gần nhất và 30 kỳ mới nhất. CSV chỉ tải khi người xem yêu cầu. Khi build, CSV Power và Mega được đối chiếu với kỳ cuối của báo cáo. Thuộc tính `source` cho biết kỳ mới nhất đã được Vietlott xác nhận hay chưa, có khớp nguồn phụ hay không và số kỳ còn chờ.

[sources.json](data/sources.json) ghi mốc liên tục cuối cùng từ Vietlott (`official_through`), các kỳ chính thức sau khoảng trống (`official_extra`) và mốc của nguồn phụ (`reference_through`, tính từ kỳ đầu của nguồn đó). Mốc đã ghi nhận được giữ qua các lần nguồn gián đoạn.

Trường `prizes` chỉ lưu những kỳ có thông tin thưởng hợp lệ từ JSON chính thức trong lúc đồng bộ. Hai mảng `amounts` (đồng) và `counts` (lượt trúng) theo thứ tự Jackpot 1, Jackpot 2 (hoặc một Jackpot cho Mega), Nhất, Nhì, Ba. `gross_vnd` là tổng thưởng ước tính trước thuế, cộng một lần mỗi quỹ Jackpot có người trúng và nhân tiền từng giải cố định với số lượt trúng. Không dùng giá trị Jackpot dự kiến của kỳ kế tiếp. Bảng lịch sử không chứa chi tiết trả thưởng hay địa phương trúng giải, nên không suy diễn các trường thiếu hoặc xem chúng là số 0.

## Hướng nghiên cứu tiếp theo

- So sánh tần suất cực đại và khoảng chờ với mô phỏng rút số không hoàn lại.
- Đo mức ổn định qua các giai đoạn và so sánh mô hình trên cùng các kỳ chưa quan sát.
- Mở rộng lịch sử tiền thưởng khi có thêm nguồn chính thức. Chỉ từ kết quả quay không thể kết luận người chơi thường mua bộ số nào.

## Dự đoán ePlus v5 trước giờ quay

Mở **Phân tích → Ma trận** hoặc **Lịch sử** của một sản phẩm. Chọn **Top 1**, **Top 2** hoặc **Top 3** để xem các bộ có điểm cao nhất. Mỗi bộ hiển thị điểm, số lần xuất hiện và kỳ gần nhất của một giá trị nổi bật hoặc giá trị làm bộ đó khác Top 1. **Công thức ePlus** cho xem thêm bộ v3 và bộ theo tần suất đều, tính trên cùng 30 kỳ đầu vào.

### Xếp hạng

[JavaScript](src/eplus.mjs) lấy 30 kỳ đã hoàn tất trước mã đích. Mỗi lần xuất hiện được 1 điểm, riêng kỳ mới nhất được 0,25 điểm để giảm thiên lệch về kỳ này. Khi hòa điểm, thứ tự được xác định theo mã kỳ đích và giá trị. Không cấm trùng. Với cả hai trò Max, cộng thêm trung bình điểm tần suất từng chữ số ở đúng hàng trăm, chục và đơn vị. Một bộ chưa xuất hiện vẫn có thể được chọn. Mã mô hình lưu trong dữ liệu, giao diện dùng tên phương pháp. Điểm xếp hạng không biểu thị xác suất trúng.

- Power 6/55 và Mega 6/45 chọn 6 số chính, Lotto 5/35 chọn 5, Keno chọn 10 và dò trên 20 số. Xếp hạng các bộ khác nhau theo tổng điểm số chính. Chọn số đặc biệt riêng cho mỗi bộ. Power loại các số chính khi chọn số đặc biệt, Lotto cho phép trùng giữa hai nhóm.
- Bingo18 tính điểm cả bộ ba, giữ mặt lặp, bỏ qua thứ tự. Đối chiếu riêng số mặt, cả bộ, tổng và nhóm. Hai bộ có thể cùng tổng 8 như kết quả #0203392 (1–2–5) và dự đoán cho #0203393 (1–3–4). Chỉ kết quả #0203393 mới dùng để đối chiếu kỳ đó.
- Max 3D chọn hai bộ ba giải đặc biệt khác nhau, Max 3D Pro xếp hạng riêng từng vị trí rồi cộng điểm cặp có thứ tự. Giữ đủ các chữ số 0 đầu.

### Mô phỏng và đối chiếu

`benchmark.overlap` so với kỳ trước (full chỉ tính phần chính, bonus riêng). `benchmark.rows` chấm kỳ đích (full gồm cả số đặc biệt nếu có). Xem [so sánh 500 kỳ](docs/backtest-v5.md).

[Mô phỏng](src/benchmark.mjs) chạy ngoại tuyến khi build cho tối đa 1.000 kỳ gần nhất đủ 30 kỳ liền trước. Bỏ qua cửa sổ thiếu mã. Kho gồm cả lịch sử từ nguồn dự phòng. Max 3D Pro có 823 kỳ ở thời điểm triển khai, đủ 793 kỳ đánh giá. Tệp JSON thống kê từng sản phẩm có trường `benchmark` lưu cỡ mẫu, phạm vi và số liệu từng phương pháp.

- Mỗi kỳ có ba hàng v5 được chấm riêng theo thứ hạng ban đầu. v4 giảm một nửa trọng số mỗi 5 kỳ, ưu tiên lần gần nhất khi hòa điểm. v3 dùng 60% tần suất 10 kỳ và 40% tần suất 30 kỳ. Mô hình còn lại tính đều 30 kỳ. Mỗi phương pháp dùng cùng một tập kỳ đích và một bộ mỗi kỳ.
- Tỷ lệ trùng bằng số giá trị chính trùng chia tổng số đã chọn, mỗi giá trị thực tế chỉ ghép một lần. Đủ bộ yêu cầu khớp cả số đặc biệt nếu có. Mốc ngẫu nhiên tính theo kỳ vọng toán học khi chọn đều, gồm 216 cách gieo ba mặt cho Bingo18. Mốc này không thay đổi qua các lần build. Chênh lệch nhỏ trong lịch sử chưa chứng minh lợi thế dự báo.
- **Đối chiếu** chỉ dùng dự đoán có xác nhận công bố trước giờ quay và đúng mã kỳ trong 30 kết quả gần nhất. Nếu chỉ biết ngày kết quả, yêu cầu công bố trước ngày đó theo giờ Việt Nam. Chỉ Top 1 hoặc bộ chính đã công bố của bản cũ đóng góp vào tỷ lệ chung. Các bộ còn lại được đối chiếu riêng từng kỳ. Bản tạm tính, mô phỏng và dự đoán thiếu xác nhận không được cộng vào thống kê này.

Workflow Research trên main đọc lịch sau khi kiểm tra. Khi còn hơn một phút, ePlus công bố từ kỳ sắp tới (2 kỳ Lotto dùng cùng dữ liệu tại lúc chốt, 1 kỳ cho mỗi sản phẩm khác). Commit đầu ghi Top 3, điểm, dữ liệu giải thích, bộ tham chiếu và mã phiên bản trong `data/eplus.json`. Sau khi push thành công, runner ghi thời điểm xác nhận và SHA bằng commit thứ hai. Trang liên kết đến bản công bố gốc. Kho giữ khoảng 100 kỳ đã qua và các kỳ tương lai. Dự đoán cũ được giữ nguyên. Khi thiếu lịch, push lỗi hoặc quá giờ, có thể chỉ có bản tạm tính. Hai kỳ liên tiếp vẫn có thể cùng bộ đứng đầu.

## Giao diện và xem trước

Các mục đóng mở dùng [Bouncy Accordion của beUI](https://beui.dev/components/motion/bouncy-accordion), chuyển sang [JSX](web/beui/BouncyAccordion.jsx). Mỗi nhóm mở một mục, dùng Enter hoặc phím cách để đóng mở. Giải thưởng có thể xem cùng với nội dung ePlus. Hiệu ứng tuân theo tùy chọn giảm chuyển động của thiết bị. Trang HTML tĩnh dùng `details` và `summary` để vẫn xem được nội dung khi tắt JavaScript.

Công tắc **Chế độ tối** dùng Switch và [màu giao diện beUI](https://beui.dev/docs/theme). Lần đầu web theo hệ thống, sau đó lưu lựa chọn trên trình duyệt. Áp dụng cả khi mở trực tiếp trang kết quả.

Sau khi workflow Pages and PR previews có trên main, mỗi PR nội bộ qua Research có bản xem tại `https://vietlott.eplus.dev/pr-preview/pr-<số PR>/`. Sau khi Pages triển khai thành công, github-actions[bot] đăng một bình luận chứa đường dẫn và mã commit trên PR. Mỗi lần triển khai mới cập nhật bình luận đó. Khi đóng hoặc merge, workflow xóa bình luận preview của bot. Bản xem trước dùng artifact CI còn hạn (30 ngày). Fork chỉ có artifact. Khi merge hoặc đóng PR nội bộ, Research xóa hai nhóm artifact theo số PR. Lần triển khai tiếp theo dựng lại thư mục từ các PR còn mở và bỏ bản cũ. Có thể chạy Pages and PR previews thủ công trên main để đồng bộ lại. Các bản xem trước dùng chung tên miền với trang chính, chỉ cấp quyền tạo nhánh nội bộ cho người tin cậy.

### Khi trình duyệt không lấy được kết quả nhanh

Workflow Fast draw snapshots chạy theo lịch 5 phút một lần, lưu tối đa 30 kết quả hoàn tất của Bingo18 và Keno trên nhánh fast-data. Trang ưu tiên nguồn Vietlott và kiểm tra lại mã kỳ, thời gian, các số cùng phần lịch sử giao nhau trước khi sử dụng bản dự phòng. Lịch chạy và bộ nhớ đệm của GitHub có thể gây trễ. Trang giữ nguyên kỳ nếu không có bằng chứng mới và không tự tăng mã kỳ theo đồng hồ.

### Lịch quay dự kiến

Ưu tiên lịch có mã kỳ từ Vietlott. Ngay sau kỳ Bingo18 đúng lịch, nguồn đôi khi trả giờ kế tiếp chỉ cách một phút rồi điều chỉnh lại. Trang dùng mốc này để kiểm tra lại và hiển thị giờ dự kiến trong lúc chờ, giữ nguyên mã kỳ dự đoán. Khi thiếu giờ quay mới, trang hiển thị lịch thông thường theo giờ Việt Nam (UTC+7), tách khỏi bộ đếm thử kết nối lại. Bingo18 từ 06:05 tới 21:53 cách 6 phút, Keno từ 06:08 tới 21:52 cách 8 phút. Lịch dự kiến không xác nhận mã kỳ, không dùng để chấm dự đoán và có thể khác lịch điều chỉnh của Vietlott.

### Bộ chọn

Bốn bộ lọc Khoảng thống kê, Sắp xếp, Trang bộ số và Tra số dùng [Select.jsx](web/beui/Select.jsx), phiên bản viết riêng bằng React và Motion dựa trên kiểu tương tác Animated Select của beUI. Chọn bằng phím mũi tên, Home, End và Enter. Escape đóng menu. Tra số cho phép nhập bộ số có số 0 đứng đầu.
