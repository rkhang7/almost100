# Đề xuất 3 Concept Màn hình Kết quả — Almost100 (P4-01)

- **Mục tiêu:** Thiết kế lại bố cục và phân cấp thông tin của màn hình kết quả (`ResultPanel` + phần giải thích sai số) cho `G01`, `G02`, `G03` (và sẵn sàng cho `G04–G10`), giữ nguyên tuyệt đối phong cách **Playful** (`#fff4cd`, viền `#231a42` 3px, bóng đổ cứng, màu nhấn `#6434dc`, `#ffb5d7`, `#b2f5c8`, `#c9b9ff`) và toàn bộ bất biến chấm điểm trung thực.
- **Nguyên tắc thiết kế chung:** Trả lời tức thì 3 câu hỏi cốt lõi của PRD Phase 0: *(1) Mình lệch bao nhiêu? (2) Lệch ở đâu? (3) Lần sau sửa gì?* — trước khi hoặc ngay song song với nút `Chơi lại`.

---

## Concept A: "Bản đồ Sai lệch Trước — Hành động Ngay" (Diagnostic-First Compact Stack)

### 1. Mô tả bố cục (Layout description)
Giữ bố cục 2 cột trên desktop (`Canvas / Surface` bên trái, `Panel` bên phải) và dọc 1 cột trên mobile, nhưng **đảo lại trật tự khối bên phải** và **nén chiều cao** để toàn bộ chu trình hiểu-và-chơi-lại nằm gọn trong màn hình đầu tiên (`<= 844px` trên iPhone và `<= 568px` trên SE khi ẩn `3 lượt gần nhất` vào thẻ thu gọn hoặc rút gọn khoảng cách):

```text
[ Desktop: Cột trái = Canvas (+ nút nhỏ "Ẩn gợi ý" ở góc) ]
[ Cột phải (theo thứ tự từ trên xuống): ]
  1. Pill tên trò chơi (nhỏ gọn) + Badge kỷ lục ("Kỷ lục mới!" / "Kỷ lục: 99,56%")
  2. Điểm số lớn (99,56%) + Dòng delta lượt trước ("Tốt hơn lượt trước +16,33%")
  3. Hộp Chẩn đoán nhanh (1 thẻ bo viền ink 2px nền trắng ngà):
       - Số liệu thô + hướng lệch nổi bật (ví dụ: "Lệch 3,16 đơn vị · 3 phải, 1 xuống")
       - 1 câu gợi ý hành động tiếp theo ("Đoạn trên-trái hơi lệch ra ngoài")
  4. Cụm nút chính (2 nút ngang bằng nhau về độ ưu tiên):
       [ Chơi lại (tím) ]   [ Thách bạn (trắng) ]
  5. Thanh phụ gọn: [ Trang chủ ]  [ Trò tiếp: <Tên> → ]
  6. <details> "3 lượt gần nhất" (mở sẵn trên desktop, thu gọn hoặc 1 dòng trên mobile <= 640px)
     + <details> "Phân tích chi tiết" (G01) / "Cận cảnh vùng tâm" (G02)
```

### 2. Bản sao giao diện tiếng Việt mẫu (Vietnamese UI copy)
- **Mốc 99,96% (Suýt đạt — G03):**
  - Badge: `Kỷ lục mới! · Cách 100% chỉ 4 ms`
  - Điểm: `99,96%`
  - Chẩn đoán nhanh: `10,004 s · ▼ Muộn 4 ms · Chỉ thiếu một chút nữa thôi! Thử bấm sớm hơn 1 nhịp rất nhẹ.`
  - Nút: `Chơi lại` | `Thách bạn`
- **Mốc 40,00% (Điểm thấp — G03):**
  - Badge: `Kỷ lục cá nhân: 90,00%`
  - Điểm: `40,00%`
  - Chẩn đoán nhanh: `4,000 s · ▲ Sớm 6.000 ms · Bạn dừng quá sớm gần 6 giây, thử đếm chậm lại nhé!`
- **Mốc 100,00% (Tuyệt đối — G02):**
  - Badge: `★ Hoàn hảo 100,00%! · Kỷ lục tuyệt đối`
  - Điểm: `100,00%`
  - Chẩn đoán nhanh: `Độ lệch 0 đơn vị · Đúng tâm tuyệt đối (R = 326)`

### 3. Luồng tương tác (Interaction flow)
1. Người chơi hoàn tất lượt -> nhận kết quả trong `< 200 ms`.
2. Mắt đọc theo trục dọc tự nhiên: **Điểm % -> Mình lệch bao nhiêu/ở đâu -> Nút `Chơi lại` hoặc `Thách bạn`**.
3. Nếu muốn soi kỹ hình vẽ gốc (G01/G02), bấm nút toggle `"Xem nét gốc"` / `"Ẩn gợi ý"` ở góc dưới canvas.
4. Bấm `Chơi lại` (hoặc phím `R`) -> reset ngay trong 1 thao tác.

### 4. Lợi ích kỳ vọng (Expected benefit)
- Giải quyết triệt để lỗi hiện tại ở mobile: người chơi nhìn thấy **lý do mất điểm ngay trước nút `Chơi lại`** mà không cần cuộn xuống.
- Tối ưu vòng lặp phản hồi *"Lệch ở đâu -> Sửa gì -> Thử lại ngay"*, tăng xác suất tự chơi lại lượt 2.

### 5. Nhược điểm tiềm ẩn (Potential drawback)
- Trên màn hình rất nhỏ (`320x568`), nếu thêm hộp Chẩn đoán nhanh trước nút `Chơi lại`, cần kiểm soát chặt chiều cao canvas (`~200–210px`) và padding để nút `Chơi lại` không bị trượt khỏi `568px`.

### 6. Độ phức tạp triển khai (Implementation complexity)
- **Thấp – Trung bình.** Tái cấu trúc thứ tự slot trong `ResultPanel.tsx` và `GameShell.module.css`, không đụng vào `GameEngine`, `ScoreCalculator` hay schema lưu trữ.

### 7. Lưu ý khả năng tiếp cận (Accessibility considerations)
- Hộp Chẩn đoán nhanh đặt trước nút hành động giúp thứ tự đọc của Screen Reader (`aria-live="polite"`) khớp với thứ tự thị giác: Điểm -> Sai số & Hướng -> Hành động.
- Nút `"Ẩn gợi ý"` trên canvas có `min-height: 44px`, `aria-pressed`, nhãn rõ bằng tiếng Việt.

---

## Concept B: "Thang Đo Gần Đích & Thẻ Thách Đấu" (Near-Miss Meter & Shareable Card)

### 1. Mô tả bố cục (Layout description)
Tổ chức vùng kết quả thành một **Thẻ Thành Tích (Score Card)** có viền Playful nổi bật (tông màu chuyển nhẹ khi đạt `>= 99%` hoặc `100%`), bên trong tích hợp **Thang đo độ chính xác tuyến tính** hiển thị khoảng cách còn thiếu tới `100,00%` và vị trí của `Kỷ lục cá nhân`:

```text
+--------------------------------------------------+
| [Tên game]                 [ Kỷ lục mới! ]       |
|                                                  |
|   99,63%    (hoặc 100,00% ★)                     |
|   "Suýt nữa thì hoàn hảo! Còn thiếu 37 ms"       |
|                                                  |
|  [======= Thang gần đích =======|===> 100% ]     |
|   ^ Kỷ lục cũ (97,5%)   ^ Lượt này (99,63%)      |
|                                                  |
|  [ Thống kê 2 cột: Đã đo | Độ lệch & Hướng ]     |
+--------------------------------------------------+
|  [ Chơi lại ]   [ Chép thẻ thách đấu ]           |
|  [ Trang chủ ]  [ Trò tiếp: ... → ]              |
+--------------------------------------------------+
```

### 2. Bản sao giao diện tiếng Việt mẫu (Vietnamese UI copy)
- **Dải 99,00% – 99,99% (G01):**
  - Tiêu đề thẻ: `Vẽ vòng tròn · 99,24%`
  - Thanh tiến độ: `Còn cách 100,00% khoảng 0,76% độ tròn (RMS 1,8 đơn vị)`
  - Chú giải thẻ: `Lệch nhiều nhất: phía trên · Khe hở: 0 đơn vị`
  - Nút chia sẻ: `Gửi thẻ thách đấu` (kèm bản xem trước 1 dòng text sẽ copy).
- **Dải 80% – 95% (G02):**
  - Tiêu đề thẻ: `Tìm tâm · 88,71%`
  - Thanh tiến độ: `Kỷ lục của bạn: 99,02% · Lượt này còn cách kỷ lục 10,31%`

### 3. Luồng tương tác (Interaction flow)
1. Hoàn thành lượt -> Thẻ Thành Tích bật ra kèm thanh gần đích tĩnh (hoặc chạy mượt `250ms` nếu không bật `reduced-motion`) dừng đúng vị trí điểm đo thực tế.
2. Người chơi nhìn ngay thấy mình còn thiếu bao nhiêu đơn vị/ms để phá kỷ lục hoặc chạm `100%`.
3. Nút `Chơi lại` ở ngay dưới thẻ; nút `Gửi thẻ thách đấu` tạo chuỗi (hoặc ảnh PNG ở P2) chứa đúng mã đề `?v=1&seed=...`.

### 4. Lợi ích kỳ vọng (Expected benefit)
- Kích thích tâm lý *"suýt nữa thì được"* (`near-miss`) mạnh hơn nhiều so với chỉ hiện một con số phần trăm đơn thuần.
- Tạo cảm giác kết quả là một "tấm thẻ hoàn chỉnh" đáng gửi cho bạn bè so tài.

### 5. Nhược điểm tiềm ẩn (Potential drawback)
- Thanh thang đo tuyến tính `0–100%` có nhược điểm về tỷ lệ: phần lớn lượt chơi hay nằm trong khoảng `85%–99,99%`, nếu vẽ thang tuyến tính từ `0%` thì khoảng cách giữa `99,0%` và `99,9%` trên màn hình chỉ chênh nhau vài pixel rất khó nhìn (trừ khi dùng thang log/zoom vùng `80–100%`, dễ gây hiểu lầm trực giác nếu không chú thích rõ).
- Chiếm nhiều diện tích dọc hơn Concept A trên `320x568`.

### 6. Độ phức tạp triển khai (Implementation complexity)
- **Trung bình – Cao.** Cần thiết kế SVG/CSS thanh đo không gây hiểu nhầm thang chia, xử lý edge case khi điểm = `0%` hoặc `> 99,99%`, và tạo component Score Card riêng.

### 7. Lưu ý khả năng tiếp cận (Accessibility considerations)
- Thanh gần đích phải gắn `role="progressbar"` hoặc đọc bằng văn bản thay thế rõ ràng (`aria-label`), không dựa solely vào màu sắc xanh/tím/đỏ để phân biệt sớm/muộn.

---

## Concept C: "Phiên 3 Lượt Tập Trung" (3-Attempt Micro-Session Coach)

### 1. Mô tả bố cục (Layout description)
Nhấn mạnh trải nghiệm luyện tập theo từng **chuỗi 3 lượt ngắn** (khớp với danh sách `3 lượt gần nhất` đã có ở cả 3 trò chơi). Vùng kết quả coi lượt hiện tại là một bước trong chuỗi điều chỉnh kỹ năng:

```text
[ Trên: Điểm số + Đánh giá xu hướng 3 lượt ("Lượt #3 trong chuỗi") ]
[ Giữa: So sánh song song "Lượt trước" vs "Lượt này" ]
    Lượt trước: 99,12% (Muộn 88 ms)
    Lượt này:   99,63% (Muộn 37 ms)  ->  [ Đã cải thiện 51 ms! ]
[ Dưới: Gợi ý vi chỉnh 1 câu + Cụm nút ]
    [ Chơi tiếp lượt mới ]  [ Thách bạn ]
```

### 2. Bản sao giao diện tiếng Việt mẫu (Vietnamese UI copy)
- **Khi cải thiện so với lượt trước (G03):**
  - `99,63%` · `Tiến bộ +51 ms so với lượt trước!`
  - Khối so sánh: `Lượt trước: Muộn 88 ms` → `Lượt này: Muộn 37 ms`
  - Gợi ý coach: `Bạn đang tiến rất sát mốc 10,000 s — giữ nhịp này và dừng sớm hơn đúng một chút!`
- **Khi 3 lượt cùng lệch 1 hướng (G02/G03):**
  - `Xu hướng 3 lượt: Cả 3 lần bạn đều đặt lệch sang phải (trung bình +12 đơn vị). Lần tới thử dịch nhẹ sang trái nhé!`

### 3. Luồng tương tác (Interaction flow)
1. Lượt 1: hiển thị bình thường + mời `"Thử thêm lượt 2 để so sánh độ ổn định!"`.
2. Lượt 2, 3: tự động bật thẻ so sánh trực tiếp với lượt liền trước và hiển thị tiến bộ định lượng.
3. Khuyến khích tự nguyện chơi chuỗi 3 lượt (~30 giây/phiên), không ép buộc, không khóa nút thoát hay nút chia sẻ.

### 4. Lợi ích kỳ vọng (Expected benefit)
- Tối đa hóa tỷ lệ tự nguyện chơi lại lượt 2 và lượt 3 (mục tiêu `>= 50%` trong PRD) nhờ thấy rõ sự tiến bộ từng miligiây/đơn vị.
- Biến trò chơi từ "thử 1 lần cho biết" thành "tự chỉnh tay/nhịp đếm để thắng chính mình".

### 5. Nhược điểm tiềm ẩn (Potential drawback)
- Ở lượt chơi **đầu tiên** (chưa có lượt trước), khối so sánh chưa có dữ liệu nên giá trị tăng thêm bằng 0 ở lần chạm đầu tiên.
- Có thể tạo cảm giác "bài tập luyện" nếu chữ gợi ý quá dài hoặc lặp lại nhiều lần.

### 6. Độ phức tạp triển khai (Implementation complexity)
- **Trung bình.** Dữ liệu lịch sử đã lưu sẵn tối đa 20 lượt trong `StorageAdapter`; chỉ cần bổ sung hàm thuần tính delta so với `history[1]` (lượt liền trước) và tổng hợp xu hướng đơn giản (tương tự `detectPerfectSecondTrend`).

### 7. Lưu ý khả năng tiếp cận (Accessibility considerations)
- Tránh cập nhật liên tục gây rối trình đọc màn hình; dùng cấu trúc bảng/danh sách ngắn có nhãn `"Lượt trước"` và `"Lượt này"`, tách biệt dấu `▲` / `▼` với văn bản rõ nghĩa (`Tốt hơn` / `Lệch nhiều hơn`).

---

## Bảng So sánh & Đề xuất Chính thức

| Tiêu chí so sánh | Concept A (Diagnostic-First) | Concept B (Near-Miss Card) | Concept C (3-Attempt Coach) |
|---|---|---|---|
| **Giải quyết lỗi mobile hiện tại (ẩn giải thích dưới nút)** | **Tốt nhất** (đặt chẩn đoán lên trước nút) | Khá | Tốt |
| **Kích thích cảm xúc suýt đạt (`>= 99%`)** | Tốt | **Tốt nhất** | Khá |
| **Thúc đẩy chơi lại lượt 2 & 3** | Tốt | Khá | **Tốt nhất** |
| **Tương thích màn hình nhỏ `320x568`** | **Tốt nhất** | Trung bình (dài dọc) | Khá |
| **Độ phức tạp triển khai P4-02** | **Thấp – Trung bình** | Trung bình – Cao | Trung bình |
| **Rủi ro gây hiểu nhầm điểm số** | **Rất thấp** | Trung bình (tỷ lệ thang đo `99%` vs `100%`) | Rất thấp |

### Khuyến nghị chính thức: **Chọn Concept A ("Bản đồ Sai lệch Trước — Hành động Ngay") làm kiến trúc nền tảng, tích hợp 2 yếu tố tinh gọn từ Concept B & C**

**Lý do lựa chọn:**
1. **Ưu tiên giải quyết đúng điểm nghẽn thực nghiệm P0:** Bằng chứng Playwright tại `320x568` và `390x844` cho thấy vấn đề lớn nhất hiện nay là người dùng mobile phải cuộn mới thấy giải thích sai số vì nút `Chơi lại` nằm phía trên `resultExtraContent`. Concept A đảo vị trí phần chẩn đoán cốt lõi lên ngay dưới điểm số mà vẫn giữ `Chơi lại` nằm trong viewport đầu tiên.
2. **Giữ sự trung thực tuyệt đối của thước đo:** Không gặp rủi ro bóp méo trực giác của thanh tiến độ `0–100%` (như nhược điểm thang đo ở Concept B), thay vào đó dùng **chỉ số khoảng cách thô tới 100% / kỷ lục** bằng số liệu thật (ví dụ: `"Chỉ thiếu 4 ms để chạm 100,00%"`).
3. **Tích hợp nhẹ ưu điểm Concept C:** Chỉ cần thêm **1 dòng so sánh gọn với lượt liền trước** (từ lượt thứ 2 trở đi, ví dụ `"Chính xác hơn lượt trước 51 ms"`) ngay dưới điểm số là đủ tạo vòng lặp tự điều chỉnh mà không làm phình giao diện trên `320x568`.
4. **Tính khả thi cao cho P4-02:** Có thể triển khai gọn trên `GameShell` + `ResultPanel` hiện hữu, dễ bảo toàn 100% unit test, E2E test và static test hiện tại.
