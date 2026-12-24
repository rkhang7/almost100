# Kế hoạch Thử nghiệm với Người chơi Thật — Almost100 (P4-01)

- **Dự án:** Almost100 (`almost100@0.2.0`)
- **Cơ sở:** Mục 7 — *Thử nghiệm với người chơi* trong [Phase 0 PRD](file:///d:/SourceCode/Test/AI/Almost100/docs/Almost100-Phase-0-PRD.md)
- **Mẫu mục tiêu:** **10–15 người tham gia thật** (không phải nhà phát triển dự án), thu thập dữ liệu vào [playtest-template.csv](file:///d:/SourceCode/Test/AI/Almost100/docs/ux/playtest-template.csv).
- **Trạng thái hiện tại:** **CHƯA THỰC THI** (tài liệu này cung cấp quy trình và mẫu trống; tuyệt đối không điền dữ liệu giả lập).

---

## 1. Tách bạch Quan sát Tự động và Giả thuyết Cần Kiểm chứng

| Nhóm | Nội dung |
|---|---|
| **Đã quan sát được bằng tự động hóa (Playwright / Mã nguồn)** | • Kích thước vùng chơi (`252–600 px` vuông `1:1`), không tràn ngang trên 5 viewport.<br>• Nút `Hủy lượt` hiện mang kiểu nút tím chính ở G01 `READY` & G02 `PLAYING`.<br>• Trên mobile `320x568` & `390x844`, giải thích sai số nằm *dưới* nút `Chơi lại` (ngoài viewport đầu).<br>• Bấm đúp nút `Bắt đầu` ở G03 ghi nhận ngay lượt rác `0,02%`.<br>• G01 không thể đạt `100,00%` qua pointer thông thường; G02 không thể đạt `99,90%–99,99%`. |
| **Giả thuyết nghiên cứu cần người thật kiểm chứng** | • **H1:** Người mới có tự hiểu cách chơi ngay ở lượt đầu tiên (`>= 80%`) mà không cần người điều phối giải thích miệng hay không?<br>• **H2:** Khi không có yêu cầu chơi lại, người chơi có tự nguyện bấm `Chơi lại` ở ít nhất 2/3 trò chơi (`>= 50%`) hay không?<br>• **H3:** Trên điện thoại thật, tỷ lệ hủy/lỗi thao tác kỹ thuật (đặc biệt khi vẽ G01 hoặc chạm G02/G03) có `<= 5%` không?<br>• **H4:** Thẻ chia sẻ nêu rõ sai số thô (*"Tôi dừng muộn 37 ms"*) có tạo ý định gửi/thách bạn cao hơn thẻ chỉ nêu phần trăm (*"Tôi được 99,63%"*) hay không? |

---

## 2. Thiết kế Mẫu & Phân bổ Thiết bị / Thứ tự Xoay vòng

### 2.1 Phân bổ người tham gia (10–15 người)
- **Nhóm Chuột (Desktop/Laptop):** 5–8 người (ví dụ Windows Chrome/Edge, kích thước `1366×768` hoặc `1920×1080`).
- **Nhóm Cảm ứng (Điện thoại thật):** 5–7 người (Android Chrome & iPhone Safari, cầm dọc tự nhiên, có thể gồm cả người dùng tay trái và tay phải).
- **Tiêu chí tuyển:** Không phải thành viên phát triển Almost100; độ tuổi và mức quen thuộc web phổ thông đa dạng; mỗi phiên kéo dài khoảng **10–15 phút**.

### 2.2 Bảng xoay thứ tự 3 trò chơi (Latin Square — Chống thiên lệch thứ tự)
Mỗi người tham gia lần lượt chơi đủ 3 trò theo 1 trong 6 hoán vị cân bằng dưới đây (lặp lại theo chu kỳ cho người thứ 7–15):

| Mã người chơi | Thiết bị ưu tiên | Lượt trò 1 | Lượt trò 2 | Lượt trò 3 | Mẫu thẻ chia sẻ A/B (câu hỏi cuối phiên) |
|---|---|---|---|---|---|
| `P01` | Chuột (`mouse`) | `G01` Vẽ vòng tròn | `G02` Tìm tâm | `G03` Đếm 10 giây | Nhóm A (Thẻ sai số thô) trước |
| `P02` | Cảm ứng (`touch`) | `G02` Tìm tâm | `G03` Đếm 10 giây | `G01` Vẽ vòng tròn | Nhóm B (Thẻ chỉ %) trước |
| `P03` | Chuột (`mouse`) | `G03` Đếm 10 giây | `G01` Vẽ vòng tròn | `G02` Tìm tâm | Nhóm A trước |
| `P04` | Cảm ứng (`touch`) | `G01` Vẽ vòng tròn | `G03` Đếm 10 giây | `G02` Tìm tâm | Nhóm B trước |
| `P05` | Chuột (`mouse`) | `G02` Tìm tâm | `G01` Vẽ vòng tròn | `G03` Đếm 10 giây | Nhóm A trước |
| `P06` | Cảm ứng (`touch`) | `G03` Đếm 10 giây | `G02` Tìm tâm | `G01` Vẽ vòng tròn | Nhóm B trước |
| `P07` | Chuột (`mouse`) | `G01` Vẽ vòng tròn | `G02` Tìm tâm | `G03` Đếm 10 giây | Nhóm B trước |
| `P08` | Cảm ứng (`touch`) | `G02` Tìm tâm | `G03` Đếm 10 giây | `G01` Vẽ vòng tròn | Nhóm A trước |
| `P09` | Chuột (`mouse`) | `G03` Đếm 10 giây | `G01` Vẽ vòng tròn | `G02` Tìm tâm | Nhóm B trước |
| `P10` | Cảm ứng (`touch`) | `G01` Vẽ vòng tròn | `G03` Đếm 10 giây | `G02` Tìm tâm | Nhóm A trước |
| `P11` | Chuột (`mouse`) | `G02` Tìm tâm | `G01` Vẽ vòng tròn | `G03` Đếm 10 giây | Nhóm B trước |
| `P12` | Cảm ứng (`touch`) | `G03` Đếm 10 giây | `G02` Tìm tâm | `G01` Vẽ vòng tròn | Nhóm A trước |
| `P13–P15` | Xen kẽ `mouse`/`touch` | Xoay tiếp từ `P01–P03` | Xoay tiếp từ `P01–P03` | Xoay tiếp từ `P01–P03` | Xen kẽ A/B |

> **Lưu ý:** Luôn xóa dữ liệu cục bộ (`localStorage` trên trình duyệt thử nghiệm) trước khi bắt đầu phiên của từng người tham gia mới để không lẫn `Kỷ lục cá nhân` hoặc `3 lượt gần nhất`.

---

## 3. Kịch bản Hướng dẫn Người tham gia (Đọc nguyên văn)

### Trước khi mở web
> *"Chào bạn, hôm nay mình mời bạn thử giúp một trang web gồm 3 trò chơi nhỏ về độ chính xác. Mình không chấm điểm năng lực của bạn mà đang kiểm tra xem trang web có dễ hiểu và dễ chơi hay không. Bạn cứ tự mở từng trò theo thứ tự mình gửi, tự đọc và chơi thoải mái; muốn chơi một lần hay nhiều lần tùy bạn. Trong lúc chơi bạn có thể nghĩ gì nói nấy (think-aloud). Mình sẽ không giải thích thêm luật chơi trừ khi bạn bị kẹt hoàn toàn."*

### Quy tắc điều phối nghiêm ngặt
1. **Không giải thích luật trước:** Để người chơi tự mở trang chủ hoặc link trò chơi theo thứ tự phân công.
2. **Không gợi ý bấm `Chơi lại`:** Sau khi có kết quả lượt đầu, giữ im lặng 5–10 giây để quan sát xem người chơi có **tự nguyện** bấm `Chơi lại` hoặc đọc giải thích sai số hay không.
3. **Chỉ can thiệp khi kẹt hoàn toàn:** Nếu người chơi không hoàn thành được lượt đầu sau hơn 45 giây hoặc hiểu sai hoàn toàn thao tác (ví dụ bấm nút `Hủy lượt` nhầm liên tục), ghi nhận **`comprehension = 0`**, sau đó mới giải thích ngắn để tiếp tục quan sát phần kết quả.

---

## 4. Bảng kiểm Quan sát viên (Observation Checklist)

Thực hiện ghi chép cho **từng trò (`G01`, `G02`, `G03`)** của mỗi người chơi:

### A. Trước & Trong lượt đầu tiên
- [ ] Người chơi có nhìn nhầm/bấm nhầm vào nút `Hủy lượt` màu tím ở G01/G02 không?
- [ ] Thời gian từ lúc mở trang game đến lúc bắt đầu thao tác hợp lệ đầu tiên (ước lượng giây).
- [ ] Người chơi có hoàn tất được lượt đầu hợp lệ mà **không cần trợ giúp miệng** không? (`1 = Có`, `0 = Không`).
- [ ] Ghi lại số lần gặp nét không hợp lệ (`G01`) hoặc hủy kỹ thuật (`pointercancel`, cuộn trang nhầm, `TAB_HIDDEN`, double-tap nhầm ở `G03`).

### B. Khi xem Màn hình Kết quả
- [ ] Người chơi đọc điểm số trước hay nhìn hình minh họa trước?
- [ ] Trên điện thoại, người chơi có **cuộn xuống** để xem phần giải thích sai số bên dưới nút `Chơi lại` không?
- [ ] Phỏng vấn nhanh ngay sau lượt kết quả: *"Theo bạn, ở lượt vừa rồi bạn bị trừ điểm vì lỗi gì và lệch ở đâu?"*
  - `1 = Giải thích đúng` (nêu đúng hướng/loại sai số: ví dụ lệch lên trên, hở hai đầu, dừng sớm/muộn ms).
  - `0 = Không hiểu / giải thích sai`.
- [ ] Người chơi có **tự nguyện bắt đầu lượt thứ 2** (hoặc nhiều hơn) trong cùng phiên không? (`1 = Có`, `0 = Không`). Ghi tổng số lượt đã chơi cho trò đó.

### C. Phỏng vấn Cuối phiên (Sau cả 3 trò)
Hỏi đủ 4 câu sau và ghi nguyên văn tóm tắt vào cột ghi chú CSV:
1. **Cải thiện thao tác:** *"Nếu chơi tiếp ngay bây giờ, bạn sẽ thay đổi gì ở lần sau?"*
2. **Tính công bằng:** *"Có điểm số hoặc lần chấm nào bạn thấy thiếu công bằng hoặc khó hiểu không? Vì sao?"*
3. **Ý định chia sẻ:** *"Bạn có muốn bấm 'Thách bạn' gửi kết quả nào trong 3 trò cho bạn bè không? Trò nào?"*
4. **Thử nghiệm A/B mẫu thẻ chia sẻ (giả thuyết PRD §2):** Cho xem 2 mẫu tin nhắn giả định cùng kết quả (xoay thứ tự A/B theo bảng trên) và hỏi: *"Nếu bạn nhận được tin nhắn từ bạn bè, tin nào khiến bạn muốn bấm vào chơi thử hơn?"*
   - Mẫu A (sai số thô): `"Tôi dừng muộn 37 ms (99,63%) ở Đếm 10 giây — bạn thử xem?"`
   - Mẫu B (chỉ %): `"Tôi được 99,63% ở Đếm 10 giây — bạn thử xem?"`

---

## 5. Chỉ số Đo lường & Ngưỡng Nghiệm thu (Phase 0 PRD §7)

| Chỉ số | Công thức tính trên dữ liệu CSV | Ngưỡng đạt đề xuất (PRD) | Hành động nếu chưa đạt |
|---|---|---|---|
| **Hiểu luật lượt đầu (`Comprehension`)** | `(Số người hoàn tất lượt đầu không cần giải thích) / (Tổng số người bắt đầu)` — tính riêng từng game | **`>= 80%` từng game** | Sửa câu dẫn/bố cục trạng thái `READY`/`PLAYING` và phân cấp nút `Hủy lượt` trước khi thêm game mới. |
| **Tự nguyện chơi lại (`Voluntary Replay`)** | `(Số người tự bắt đầu >= 2 lượt hợp lệ trong phiên) / (Tổng số người có kết quả lượt 1)` — tính riêng từng game | **`>= 50%` ở ít nhất 2/3 game** | Áp dụng Concept A + phản hồi suýt đạt + so sánh lượt trước (Mục 1.2–1.4 tài liệu đề xuất). |
| **Tỷ lệ hoàn thành (`Completion Rate`)** | `(Tổng lượt hợp lệ hoàn thành) / (Tổng lượt bắt đầu, không tính người bỏ dở chủ ý thoát trang)` | Theo dõi (mục tiêu định hướng `>= 90%`) | Kiểm tra lỗi thao tác `G01` (nét không hợp lệ) hoặc chạm nhầm `G03`. |
| **Hiểu sai số (`Error Comprehension`)** | `(Số người giải thích đúng mình lệch ở đâu và loại sai số) / (Tổng số người nhận kết quả)` — tính riêng từng game | **`>= 80%` từng game** | Đưa khối chẩn đoán lên **trước** nút `Chơi lại` (Concept A) và sửa câu chữ `G03`/`G01`/`G02`. |
| **Lượt hủy kỹ thuật (`Technical Cancellation`)** | `(Tổng lượt hủy kỹ thuật / mất input / double-tap lỗi) / (Tổng số lượt bắt đầu)` — tách riêng `mouse` và `touch` | **`<= 5%` theo từng loại thiết bị** | Nếu `G01` cao trên cảm ứng: điều chỉnh lấy mẫu/ngưỡng nét hợp lệ; nếu `G03` cao: thêm chống double-tap `< 150ms`. |
| **Ý định chia sẻ (`Share Intention`)** | `(Số người trả lời Có hoặc thực sự bấm Thách bạn) / (Tổng số người tham gia)` + tỷ lệ chọn Mẫu A vs Mẫu B | Đo thực nghiệm (không đặt ngưỡng cứng) | Dùng kết quả A/B để quyết định định dạng mặc định cho nút `Thách bạn` và seed challenge. |

---

## 6. Hướng dẫn Sử dụng File CSV Thu thập Dữ liệu

- Sử dụng tệp [playtest-template.csv](file:///d:/SourceCode/Test/AI/Almost100/docs/ux/playtest-template.csv) (hiện chỉ gồm dòng tiêu đề cột).
- Mỗi hàng tương ứng với **1 người chơi × 1 trò chơi** (với 12 người chơi sẽ có 36 hàng dữ liệu).
- Quy ước mã hóa trong CSV:
  - `device_type`: `mouse` hoặc `touch`
  - `game_id`: `perfect-circle`, `find-center`, `perfect-second`
  - `first_round_comprehension`: `1` (tự hiểu) hoặc `0` (cần trợ giúp / bấm nhầm)
  - `voluntary_second_attempt`: `1` (tự chơi lượt 2+) hoặc `0` (dừng sau 1 lượt)
  - `error_comprehension`: `1` (hiểu đúng lệch ở đâu) hoặc `0` (không hiểu / hiểu sai)
  - `share_intention`: `1` (muốn chia sẻ) hoặc `0` (không)
  - `preferred_share_card`: `raw_error_A`, `percent_only_B`, hoặc `none`
