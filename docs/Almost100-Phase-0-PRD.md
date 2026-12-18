# Almost100 | Đặc tả sản phẩm và kế hoạch kiểm chứng
**Phase 0 · v0.1 · 18/12/2026 · Tên làm việc · Dùng cho Antigravity trên Windows 11**

## 1. Quyết định và phạm vi

**Đã chốt cùng chủ dự án** — chạy local trên Windows 11. Thử G01 vẽ tròn, G02 tìm tâm và G03 đếm 10 giây trước. Sau thử nghiệm, hoàn thiện G04–G10. Chỉ cấp 100% khi sai số đo được bằng 0. Không làm tròn lên 100%, không cộng điểm an ủi.

**Đề xuất để thử** — giao diện Anh và Việt, người chơi khách, ưu tiên điện thoại và chuột. Mỗi lượt trả lời ba câu hỏi “Mình lệch bao nhiêu?”, “Lệch ở đâu?”, “Lần sau sửa gì?”. Người chơi muốn thử kỹ năng trong giờ nghỉ hoặc gửi một thử thách ngắn cho nhóm bạn. Điểm mô tả một thao tác trong điều kiện cụ thể, không dùng suy luận IQ hay sức khỏe.

| Mốc | Bàn giao | Điều kiện chuyển bước |
|---|---|---|
| P1 • Thiết kế | Luồng 3 game, màn kết quả, bản mobile và desktop | Đọc hiểu luật bằng một câu, nhìn thấy rõ sai lệch |
| Bản thử local | Ba game đầu, kỷ lục cá nhân, chơi lại, sao chép thử thách, nhật ký thử nghiệm tại máy | Qua kiểm thử mục 6 và thử với người thật |
| MVP đủ 10 | Bổ sung G04–G10, bản dịch, trang hướng dẫn, kết quả chia sẻ | Mỗi game có kiểm thử chuẩn, trang riêng, chạy được trên thiết bị thật |
| Bản công khai | VPS, tên miền, HTTPS, Search Console, kiểm tra chia sẻ | Link trực tiếp và tải lại đều chạy. Không đưa localhost vào thẻ chia sẻ |
| Sau khi có nhu cầu | Go API, SQLite, phòng đấu, quản trị, bảng điểm đã kiểm tra, quảng cáo thử nghiệm | Chỉ triển khai các phần có nhu cầu đo được |

## 2. Khảo sát sản phẩm và cơ hội khác biệt

Khảo sát trang công khai, chưa đo lưu lượng, doanh thu hoặc thử toàn bộ chức năng. Cột cuối là giả thuyết thiết kế của dự án.

| Sản phẩm | Quan sát được | Cơ hội cho Almost100 |
|---|---|---|
| [Neal.fun](https://neal.fun/perfect-circle/) | Một thao tác vẽ quanh điểm đánh dấu, phản hồi theo % | Cho xem nét vẽ cùng vòng tham chiếu và đoạn lệch lớn nhất |
| [The Eyeballing Game](https://woodgears.ca/eyeball/index.html) | Nhiều bài hình học, gồm tìm trung điểm, tâm và chia góc. Có bảng thành tích | Cho chơi riêng một kỹ năng và so sánh 3 lần thử cùng đề |
| [Can You Games](https://canyougames.com/about) | Tự giới thiệu 54 trò, không cần tài khoản, có bài chia hình và vẽ nét | Đối thủ trực tiếp. Kiểm chứng xem phân tích sai số và đấu cùng đề có khiến bạn bè chơi tiếp |
| [SetteGames](https://settegames.com/games/perfect-timer/) | Thử thách 10 giây, ba lượt, có chế độ ẩn đồng hồ sau 3 giây | Ẩn từ đầu và hiện độ lệch có dấu qua từng lượt để nhận ra thói quen bấm sớm hoặc muộn |

**Điểm cần kiểm chứng** — người nhận một kết quả “Tôi dừng muộn 37 ms, bạn thử xem?” có muốn chơi hơn khi chỉ thấy “Tôi được 99,63%” hay không? So sánh hai mẫu thẻ trên cùng một trò. Không khẳng định cơ chế này độc quyền hay chắc chắn lan truyền.

### Tên và tên miền

Almost100 dễ liên hệ đến kết quả gần tuyệt đối. Dùng thống nhất Almost100 trên giao diện và almost100 trong mã dự án. Tra tên chính xác trên web chưa đủ để kết luận về nhãn hiệu. Trước khi đầu tư nhận diện, tra thêm “Almost 100”, “Almost One Hundred” và tên gần giống trong [WIPO](https://branddb.wipo.int/) cùng cơ sở dữ liệu thị trường dự kiến hoạt động. Chưa xác nhận quyền thương hiệu hoặc tài khoản mạng xã hội.

| Thứ tự | Tên miền | Truy vấn RDAP Verisign ngày 18/12/2026 |
|---|---|---|
| 1 | [almost100.com](https://rdap.verisign.com/com/v1/domain/almost100.com) | HTTP 404, chưa tìm thấy bản ghi |
| 2 | [playalmost100.com](https://rdap.verisign.com/com/v1/domain/playalmost100.com) | HTTP 404, chưa tìm thấy bản ghi |
| 3 | [almost100game.com](https://rdap.verisign.com/com/v1/domain/almost100game.com) | HTTP 404, chưa tìm thấy bản ghi |

Truy vấn đối chứng example.com trả 200. Kết quả trên không giữ chỗ hay bảo đảm mua được. Xác nhận giá đăng ký và gia hạn tại nhà đăng ký ngay trước khi mua. Chưa mua tên miền.

## 3. Trải nghiệm bắt buộc

1. Mở URL trò chơi để vào thẳng màn sẵn sàng. Một câu hướng dẫn, một vùng chơi nổi bật, chuyển ngôn ngữ giữ nguyên game. Trang chủ ưu tiên ba game đã chọn.
2. Trạng thái sẵn sàng → đang chơi → kết quả. Nếu bị gián đoạn, chuyển sang lượt hủy kèm lý do và nút thử lại. Không cập nhật kỷ lục từ lượt hủy.
3. Kết quả hiện điểm, sai số thô kèm đơn vị, minh họa sai lệch, kỷ lục và hai nút Chơi lại / Thách bạn. Một thao tác khởi động lượt mới. G01 và G02 cho ẩn lớp giải thích để xem lại thao tác.
4. Lưu tại thiết bị theo game, luật, phiên bản tính điểm, loại điều khiển và độ khó. Giữ 20 lượt hợp lệ gần nhất cùng kỷ lục. Khi trình duyệt chặn lưu trữ, chơi tiếp trong bộ nhớ và báo giới hạn. Có nút xóa dữ liệu.
5. Thử thách dùng mã đề xác định cùng thông số, ví dụ /vi/find-center/?v=1&seed=4281. Tạo hình theo hệ tọa độ chuẩn. Chia sẻ số điểm dưới dạng văn bản tự khai. Không xếp hạng từ URL. Bản local dùng mã đề hoặc sao chép văn bản, người ngoài mạng không mở được localhost.
6. Chế độ luyện tập đổi đề mỗi lượt. Chế độ đấu giữ cùng đề và lấy lượt hợp lệ đầu tiên để so tài tự nguyện. Chơi lại được đánh dấu luyện tập. Xóa dữ liệu có thể đặt lại trạng thái nên chưa coi kết quả là đã xác minh.
7. Không chặn nút thoát, không giả thành tích, không dùng số phần trăm người chơi khi chưa có mẫu. Không phát quảng cáo giữa hai lần thử.

## 4. Quy ước chấm điểm v1

Đề xuất kỹ thuật để kiểm thử. Chốt phiên bản trước khi so kỷ lục. Mọi phép đo kỹ thuật số đều có độ phân giải. Công bố đơn vị đo và giá trị thô, không áp dụng khoảng dung sai bí mật.

- Hệ tọa độ chuẩn 1.000 × 1.000 đơn vị, không kéo méo. Tọa độ hình học giữ độ chính xác đầu vào, trừ game công khai dùng lưới. Canvas chỉ hiển thị. Không đọc màu điểm ảnh để chấm.
- Mỗi game trả sai số không âm E, mốc chuẩn hóa S > 0 và điều kiện hợp lệ. Điểm thô = 100 × max(0, 1 − E/S). S là tham số thiết kế để thử, không phải chuẩn khoa học. Điểm giữa hai game không dùng để kết luận kỹ năng tương đương.
- Nếu lượt hợp lệ và E = 0, hiện 100,00%. Nếu E > 0, hiện tối đa 99,99% kể cả khi làm tròn ra 100. Với sai số rất nhỏ, dùng thêm chữ số hoặc ký hiệu “< 0,01” thay cho số 0. Sai số bằng nhau thì đồng hạng. So kỷ lục bằng E gốc, không dùng chuỗi điểm.
- Kiểm tra dữ liệu hữu hạn, đủ mẫu, không chia 0. Dùng so sánh số nguyên hoặc tích chéo khi có thể. Không dùng epsilon để cấp 100%. Nếu điểm thô bão hòa ở 0, vẫn hiển thị sai số.
- Ví dụ G03 dừng sau 10.037 ms, lệch +37 ms, E = 37, S = 10.000, điểm 99,63%. Nếu lệch 0,1 ms thì điểm thô 99,999% và hiển thị 99,99%.
- Điểm tuyệt đối khi vẽ tự do có thể cực kỳ hiếm. Không hứa ai cũng đạt được. Chưa mở Perfect Club cho game chưa kiểm chứng được 100% bằng thao tác người thật. Nếu một game quá khó, điều chỉnh luật phiên bản mới rồi thử lại, giữ điều kiện E = 0.

## 5. Đặc tả 10 game

### G01 · Perfect Circle — Vẽ vòng tròn

**Luật** — Vẽ một vòng quanh tâm O có sẵn bằng một nét. Bắt đầu tính khi chạm, kết thúc khi nhả. Không tự nối hai đầu. Bán kính mục tiêu R bằng khoảng cách từ điểm đầu đến O. Hiện vòng tham chiếu sau khi nhả.

**Chấm** — Thu điểm theo thứ tự, loại mẫu trùng liên tiếp. Lấy tối đa một mẫu đại diện trên mỗi khoảng góc 1° bằng cách chọn mẫu có sai lệch bán kính lớn nhất trong khoảng đó. Với m khoảng có mẫu, đặt D = căn trung bình bình phương của (khoảng cách đến O − R) trên m mẫu. C là khoảng cách hai đầu nét. E = 0,8D + 0,2C, S = R. Kiểm tra E = 0 qua mọi bình phương bán kính bằng R² và hai đầu trùng nhau, tránh sai số tính căn.

**Hợp lệ** — R từ 180 đến 420, tối thiểu 24 điểm khác nhau, không đi qua O. Cộng chênh lệch góc có dấu đã xử lý điểm chuyển ±180°. Chấp nhận cả hai chiều, độ lớn góc tích lũy 345–375°, tổng trị tuyệt đối các bước ≤ 410°, mỗi bước ≤ 30°. Lượt vẽ quá nhanh thiếu mẫu được yêu cầu vẽ lại, ghi nhận tỷ lệ này theo thiết bị. Đây là kiểm tra hình dạng, không phải ngưỡng miễn sai số.

**Phản hồi** — Tô đậm đoạn lệch nhất và cho biết lệch vào hay ra. Hiển thị khe hở hai đầu. Kiểm thử nét thẳng, cung thiếu, vòng kép, hai chiều, nét có cùng hình nhưng tốc độ khác nhau. Mốc D = 10, C = 20, R = 250 cho 95,20%. Chấm theo mẫu đo được nên không đánh giá phần đường giữa các mẫu.

### G02 · Find the Center — Tìm tâm

**Luật** — Hiện một hình tròn không có dấu tâm, tâm và bán kính thay đổi theo mã đề. Bán kính 200–350, giữ đường tròn nằm trọn vùng chơi. Tâm nằm trên lưới số nguyên 0–1.000. Kéo để căn dấu ngắm, thả để chốt. Cho phép phím mũi tên chỉnh một đơn vị rồi Enter để chốt. Tách kỷ lục dùng phím.

**Chấm** — Đưa điểm chọn về lưới gần nhất, công bố bước 1 đơn vị. E = √(dx² + dy²), S = bán kính. 100% khi dx = dy = 0. Hiện hai điểm, đoạn nối và hướng lệch. Với R = 250, dx = 3, dy = 4 thì E = 5 và điểm 98,00%. Chọn ngoài hình nhưng trong vùng chơi vẫn là lượt hợp lệ, điểm 0. Kiểm thử cả trường hợp lệch đúng một đơn vị.

### G03 · Perfect Second — Dừng đúng 10 giây

**Luật** — Nhấn một lần để bắt đầu, lần nữa để dừng. Ẩn đồng hồ ngay từ đầu. Dùng cùng loại sự kiện cho đầu và cuối, không trộn nhấn với nhả. Chặn sự kiện lặp khi giữ phím. Mất tiêu điểm, ẩn tab hoặc đổi thiết bị nhập giữa lượt thì hủy.

**Chấm** — Dùng hiệu hai mốc performance.now() trên cùng trang, đơn vị ms. E = |thời gian đo − 10000|, S = 10000. So sánh trước khi định dạng. Không tính bằng số khung hình hoặc thời gian mạng. Hiện “sớm” hoặc “muộn” và 3 lượt gần nhất. Kiểm thử 9.963 và 10.037 ms đều 99,63%, đúng 10.000 ms đạt 100%. Độ phân giải đồng hồ và độ trễ thiết bị có thể khác nhau. Không khẳng định chính xác vật lý đến micro giây.

### G04–G10 · Đặc tả mở rộng

| Game | Thao tác và điều kiện hợp lệ | E và S | Phản hồi và mẫu kiểm tra |
|---|---|---|---|
| G04 Split in Half | Kẻ một đường qua hình chữ nhật hoặc đa giác lồi trên lưới nguyên. Dùng đường thẳng đi qua hai điểm khác nhau, phải cắt thành hai phần có diện tích dương | Cắt đa giác theo hai nửa mặt phẳng, tính diện tích bằng công thức dây giày với giao điểm phân số chính xác. E = trị tuyệt đối của A−B, S = A+B | Tô hai phần. 49,8/50,2 cho 99,60%. Hai phần bằng nhau đạt 100% |
| G05 Perfect Line | Nối A đến B trong hai vùng bắt đầu và kết thúc bán kính 20. Cần ≥ 8 điểm, tiến dọc hướng AB, loại nét quay ngược quá 5% chiều dài | D = RMS khoảng cách vuông góc tới đường AB sau khi lấy lại 101 mẫu đều theo chiều dài nét. E = D + trung bình khoảng cách hai đầu tới A và B. S = độ dài AB. Kiểm tra tuyệt đối bằng tích có hướng của mọi điểm gốc bằng 0 và hai đầu chính xác | Chồng đường lý tưởng. E = 5, AB = 500 cho 99%. Không cho nét ngắn đạt điểm |
| G06 Perfect Angle | Kéo tia thứ hai để tạo góc yêu cầu 15–165° so với tia gốc. Mục tiêu nguyên độ, điều khiển theo bước 0,1°. Không nhận điểm trùng đỉnh | E = chênh lệch tuyệt đối tính bằng phần mười độ, S = 1.800. Dùng góc nhỏ 0–180° | Vẽ cung sai lệch. 87,3° so với 90° cho 98,50% |
| G07 Invisible Ball | Bóng chuyển động thẳng đều rồi đi sau màn che. Nhấn khi tâm bóng đến vạch. Hủy nếu tab bị ẩn hoặc nhấn trước khi bóng khuất | Từ vận tốc và quãng đường khuất tính thời gian chuẩn T bằng ms, sinh đề để T là số nguyên 800–2.500. E = độ lệch thời gian tuyệt đối kể từ lúc khuất theo đồng hồ mô phỏng, S = T | Phát lại vị trí lúc bấm. T = 2.000 ms, sớm 100 ms cho 95% |
| G08 Perfect Fill | Nhấn giữ để đổ và thả để dừng. Mỗi bước mô phỏng 10 ms thêm 1 trong 1.000 đơn vị thể tích, tối đa 1.000. Mục tiêu nguyên 200–800 | E = chênh lệch tuyệt đối thể tích, S = 1.000. Đổi thể tích thành chiều cao theo diện tích tích lũy của bình, không coi mọi bình là hình trụ | Hiện vạch chuẩn. 643 thay vì 650 cho 99,30%. Đầy bình tự chốt |
| G09 Color Match | Chỉnh ba thanh RGB 0–255, so với ô mẫu sRGB rồi xác nhận. Ẩn mã khi chơi. Không phát sinh màu bắt đầu trùng đích | E = khoảng cách Euclid giữa hai bộ RGB nguyên, S = 255√3. So giá trị dữ liệu trực tiếp. Đây là điểm khớp mã màu, không đo thị giác y khoa | Hiện hai mã và chênh từng kênh. Đen so với trắng cho 0%, trùng cả ba kênh cho 100% |
| G10 Same Size | Xem hình tròn trong 2 giây, sau đó chỉnh hình mới bằng thanh kéo bước 1. Hai bán kính đều từ 80 đến 400. Bắt đầu với kích thước khác mẫu | E = độ chênh tuyệt đối hai bán kính nguyên, S = bán kính mẫu | Chồng hai đường tròn. 210 so với 200 cho 95%. Đổi kích thước khung giữa lượt thì hủy |

## 6. Chất lượng và tiêu chí nghiệm thu

- Mỗi game tách logic chấm điểm thuần khỏi phần vẽ và điều khiển. Mỗi lượt lưu gameId, rulesVersion, seed, inputType, rawError, unit, score, status và thời điểm. Tránh lưu đường vẽ lâu dài. Không gửi dữ liệu cá nhân vào phân tích.
- Kiểm thử chung với E = 0, số dương rất nhỏ, E = S, E > S, dữ liệu lỗi. Điểm nằm trong [0,100], sai số tăng không được làm tăng điểm. Hủy lượt không ghi kỷ lục. Kết quả không thay đổi khi tải lại. Không tự ghi lượt từ thao tác nhấn Chơi lại.
- G01 dùng bộ mẫu tổng hợp 60 điểm nguyên thỏa x² + y² = 325² quanh gốc tương đối, sắp theo góc và lặp điểm đầu để khép kín. Các điểm nằm trên đường tròn, cùng điểm đầu cuối, qua kiểm tra góc. Dịch điểm cuối một đơn vị phải mất 100%. Dùng thêm bản ghi thao tác người thật để kiểm tra tần suất lấy mẫu ảnh hưởng điểm thế nào.
- Test Chrome và Edge trên Windows 11, zoom 100/125/150%, màn hình mô phỏng 360, 390, 768 và 1.440 px. Trước công khai thử Chrome Android và Safari iOS trên thiết bị thật. Không so thành tích giữa các nhóm thiết bị nếu chưa hiệu chỉnh.
- Hủy khi nhận pointercancel hoặc thay đổi khung trong lúc chơi. Không cuộn trang khi vẽ, vẫn cuộn ngoài vùng chơi. Có văn bản thay cho chỉ báo màu, hỗ trợ giảm chuyển động, tiêu điểm bàn phím rõ, nút tối thiểu 44 × 44 CSS px. Nêu rõ trò nào cần thao tác vẽ.
- Bản thử không có mã quảng cáo. Mục tiêu nội bộ là có thể thử lại trong một thao tác, kết quả hiện trong 200 ms sau thao tác cuối trên thiết bị kiểm thử. Đo trước khi tuyên bố đạt.

## 7. Thử nghiệm với người chơi

Mời 10–15 người, xen kẽ người dùng chuột và cảm ứng. Xoay thứ tự ba game. Cho họ tự mở trò, không hướng dẫn thêm, không yêu cầu chơi lại. Quan sát họ có hiểu cách chấm, có tự thử tiếp và có muốn gửi cho bạn bè. Hỏi “Bạn sẽ thay đổi gì ở lần sau?” và “Điểm nào bạn thấy thiếu công bằng?”. Chỉ dùng dữ liệu mẫu nhỏ để tìm vấn đề ban đầu.

| Chỉ số | Cách tính | Ngưỡng đề xuất cho vòng thử |
|---|---|---|
| Hiểu luật | Số người hoàn tất lượt đầu không cần giải thích / số người bắt đầu | ≥ 80% từng game |
| Tự chơi lại | Người bắt đầu lượt hai trong cùng phiên sau một kết quả / người có kết quả | ≥ 50% ở ít nhất 2 game |
| Hiểu sai số | Người giải thích đúng mình lệch ở đâu / người nhận kết quả | ≥ 80% từng game |
| Lượt hủy kỹ thuật | Lượt hủy do lỗi hoặc mất dữ liệu đầu vào / tổng lượt bắt đầu | ≤ 5%, xem riêng từng loại thiết bị |

Nếu G01 bị hủy nhiều trên điện thoại, sửa cách thu điểm trước khi đổi công thức. Nếu người chơi không hiểu sai số, sửa minh họa rồi thử lại. Chưa có dữ liệu thực nghiệm. Không dùng các ngưỡng trên như dự báo traffic.

**Kiểm chứng lan truyền sau khi có URL công khai** — phân biệt sự kiện game_start, game_complete, game_cancel, retry, share_intent, challenge_open, challenge_complete. Một lượt mở hộp chia sẻ chưa chứng minh đã gửi. Dùng mã mời ẩn danh, đếm người nhận mới hoàn thành thử thách trên mỗi người chơi gốc, loại tự mở và lặp lại trong cùng trình duyệt. Hạn chế đếm trùng giữa thiết bị phải được ghi trong báo cáo. So thẻ sai số và thẻ % trước khi đầu tư phòng đấu.

## 8. SEO và quảng cáo

| Trang | Truy vấn giả thuyết EN / VI | Giá trị riêng |
|---|---|---|
| /en/perfect-circle/ và /vi/perfect-circle/ | draw a circle accuracy test / vẽ vòng tròn tính điểm | Minh họa lệch bán kính và khe hở |
| /en/find-center/ và /vi/find-center/ | find the center of a circle game / trò chơi tìm tâm hình tròn | Ví dụ lệch 3 ngang, 4 dọc |
| /en/perfect-second/ và /vi/perfect-second/ | 10 second timer challenge / thử thách đếm 10 giây | Biểu đồ bấm sớm và muộn |

- Mỗi trang có tiêu đề, H1, hướng dẫn ngắn, ví dụ tính điểm, giới hạn thiết bị và liên kết sang hai trò liên quan. Render nội dung hướng dẫn trong HTML ngay khi build. Từng bản dịch có canonical của chính nó, hreflang hai chiều, sitemap cho URL sạch. Mã mời không sinh hàng loạt trang SEO. Ảnh chia sẻ mặc định tạo sẵn theo game, thẻ cá nhân tạo ở trình duyệt.
- Sau triển khai, xác minh Search Console và kiểm tra URL. Xem truy vấn, lượt hiển thị, click và tỷ lệ bắt đầu chơi theo trang sau 28 ngày. Các từ khóa trên chưa có dữ liệu volume. Nguồn tham khảo [Google SEO](https://developers.google.com/search/docs/fundamentals/seo-starter-guide) và [bản địa hóa](https://developers.google.com/search/docs/specialty/international/managing-multi-regional-sites).
- Ban đầu thử một vị trí quảng cáo sau nội dung hướng dẫn hoặc trên trang danh mục. Dành sẵn khoảng trống, tách khỏi nút và vùng thao tác. Không tạo impression thủ công theo lượt chơi lại. Quảng cáo trong game H5 cần kiểm tra điều kiện riêng. Đọc [vị trí quảng cáo](https://support.google.com/adsense/answer/1346295) và [H5 Games Ads](https://support.google.com/adsense/answer/9959170?hl=vi) trước khi bật.
- Chuẩn bị trang giới thiệu, liên hệ, quyền riêng tư và lựa chọn đồng ý phù hợp trước khi dùng dịch vụ theo dõi. Theo dõi thay đổi tỷ lệ hoàn thành, chơi lại và lỗi bấm nhầm. Tắt vị trí có vấn đề. Chưa có căn cứ để dự báo doanh thu hay phê duyệt. Một người chơi lại nhiều lần trên một trang vẫn có thể chỉ tạo một lượt xem trang.

## 9. Handoff kỹ thuật cho Windows 11

**Đề xuất** — Antigravity, PowerShell, Git, Node.js LTS tương thích phiên bản Next.js được chọn, npm, TypeScript, Canvas và DOM. Chạy native trên Windows. Không cần WSL, Docker, Go hoặc dịch vụ trả phí để thử ba trò. Chưa kiểm tra phần mềm thực tế trên máy người dùng.

Kiểm tra môi trường trong PowerShell trước khi khởi tạo dự án ở Phase 1 hoặc 2.

~~~powershell
Get-Command git, node, npm.cmd
git --version
node --version
npm.cmd --version
~~~

Sau khi có mã và package-lock.json, dự kiến dùng npm.cmd ci, npm.cmd run dev, npm.cmd test và npm.cmd run build. Chuẩn hóa scripts trong package.json. Đường dẫn dự kiến C:\Projects\Almost100. Không ghi đường dẫn tuyệt đối vào mã. Kiểm tra tên file phân biệt hoa thường bằng CI Linux trước khi đưa lên VPS.

Chia module theo games/<slug> gồm rules, score, render, input và tests. Dùng chung lớp lưu kỷ lục, phiên bản luật, tạo mã đề, i18n và thẻ kết quả. Dùng output static export, trailingSlash và sinh sẵn các trang ngôn ngữ. [Hướng dẫn Next.js](https://nextjs.org/docs/pages/guides/static-exports). Khi deploy, Nginx phục vụ thư mục out trên Ubuntu. Tách /api cho Go khi cần lưu thử thách tập trung. Điểm do client tự khai không đủ tin cậy cho bảng xếp hạng chính thức.

**Thứ tự phát triển sau khi duyệt** — dựng mẫu giao diện kết quả chung → G03 để kiểm tra quy tắc điểm và chơi lại → G02 để kiểm tra tọa độ → G01 để kiểm tra nét vẽ → thử người thật → sửa lỗi → triển khai G04–G10. Chưa tạo dự án, cài phần mềm, chạy trên Windows, thuê máy chủ hay đăng ký tên miền trong Phase 0.
