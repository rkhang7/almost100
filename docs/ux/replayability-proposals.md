# Đề xuất Cải thiện Khả năng Chơi lại & Lộ trình P4-02 — Almost100 (P4-01)

- **Dự án:** Almost100 (`almost100@0.2.0`)
- **Mục tiêu:** Tăng tỷ lệ hiểu luật, hiểu sai số, hứng thú suýt đạt và tự nguyện chơi lại / chia sẻ mà **không** vi phạm bất kỳ nguyên tắc toàn vẹn sản phẩm nào.

---

## 1. Đề xuất Chi tiết theo 10 Hạng mục

### 1.1 Phản hồi tiếng Việt theo ngữ cảnh (`P1`)
- **Vấn đề hiện tại:**
  - G03 dùng chung một câu `"Thử lại xem lần này thế nào!"` cho mọi kết quả có `rawError >= 1000 ms` (từ `0%` tới `90,00%`) và không phân biệt sớm/muộn trong câu nhận xét chính.
  - G01 xuất chuỗi `−< 0,01 đơn vị` trong bảng chi tiết khi `signedMaxDeviation < 0` và `maxDeviation < 0,01`.
  - G02 báo `"Độ lệch theo bán kính giảm 186,65%"` khi kỷ lục cũ có `E > R`.
- **Đề xuất:**
  - **G03:** Chia thêm các ngưỡng hợp lý dưới `90%` và chèn hướng lệch vào nhận xét chính:
    - `1000 <= E < 2500 ms` (`75–90%`): *"Hơi sớm một nhịp — thử giữ thêm vài giây!"* / *"Hơi lố một nhịp — thử dừng sớm hơn!"*
    - `2500 <= E < 5000 ms` (`50–75%`): *"Còn hơi vội, hít thở đều rồi đếm lại nhé!"* / *"Bạn đếm hơi chậm rồi, thử tăng nhịp lên một chút!"*
    - `E >= 5000 ms` (`< 50%`): *"Bấm hơi sớm — hãy tự nhẩm đủ 10 giây nhé!"* / *"Đã quá 15 giây rồi, thử bắt nhịp nhanh hơn!"*
  - **G01:** Khi `maxDeviation < 0,01` và `maxDeviation > 0`, hiển thị rõ hướng thay cho ghép ký tự: `"Lõm vào trong (< 0,01 đơn vị)"` hoặc `"Lệch ra ngoài (< 0,01 đơn vị)"`.
  - **G02:** Khi `previousBest.normalizedError > 1`, không dùng hậu tố `%` gây nhầm >100%; đổi sang diễn đạt theo độ chính xác điểm hoặc bội số bán kính, ví dụ: `"Điểm chuẩn hóa tăng thêm +X điểm so với kỷ lục cũ."` hoặc chỉ dùng `"giảm X điểm phần trăm bán kính"` khi chênh lệch `<= 100`.

### 1.2 Thông điệp suýt đạt (Near-miss messaging) (`P1`)
- **Đề xuất:** Chỉ hiển thị dựa trên sai số đo được thực tế (`rawError`), không bao giờ bịa ngưỡng:
  - **G03 (`0 < E <= 50 ms`):** `"Suýt chạm 100,00%! Chỉ lệch [X] ms."`
  - **G02 (`0 < E <= 3 đơn vị`):** `"Chỉ cách tâm đúng [X] đơn vị ([hướng])!"`
  - **G01 (`score >= 99,00%`):** `"Chỉ còn [RMS] đơn vị độ lệch nữa là gần tròn tuyệt đối!"`
  - **Khi thua kỷ lục cá nhân sát nút** (ví dụ `0 < (E_lượt_này - E_best) <= 5% * S` hoặc `<= 30 ms` ở G03 / `<= 5 đơn vị` ở G02): `"Chỉ kém kỷ lục cá nhân của bạn [Δ] thôi — thử lại ngay!"`

### 1.3 Chúc mừng kỷ lục cá nhân (`P1`/`P2`)
- **Đề xuất:** Phân biệt rõ 3 cấp độ cảm xúc mà vẫn đúng sự thật:
  1. **Lượt hợp lệ đầu tiên (`first-record`):** Giữ `Kỷ lục đầu tiên` kèm lời mời nhẹ *"Đặt cột mốc đầu tiên — thử phá kỷ lục này ở lượt sau!"*
  2. **Phá kỷ lục (`improved`):** Làm nổi bật badge `Kỷ lục mới!` kèm số liệu cải thiện dễ hiểu (`"Nhanh/chuẩn hơn trước 37 ms"` hoặc `"Gần tâm hơn 4 đơn vị"`).
  3. **Đạt `100,00%` (`rawError === 0`):** Giữ hiệu ứng sao/hào quang vàng hiện có + thông báo chỉ cấp cho `rawError === 0`: `"Hoàn hảo 100,00% — Sai số đo bằng 0!"`.

### 1.4 So sánh với lượt trước (`P1`)
- **Đề xuất:** Từ lượt hợp lệ thứ 2 trở đi trong cùng nhóm (`inputType`), so sánh `history[0]` (lượt vừa hoàn tất) với `history[1]` (lượt ngay trước đó):
  - Hiển thị 1 dòng ngắn gọn ngay dưới điểm số:
    - Nếu cải thiện: `"▲ Tốt hơn lượt trước: giảm lệch 42 ms"` (G03) / `"▲ Gần tâm hơn lượt trước 6,2 đơn vị"` (G02) / `"▲ Tròn hơn lượt trước (+2,14%)"` (G01).
    - Nếu kém hơn: `"▼ Chệch hơn lượt trước 18 ms"` (trung thực, không né tránh).
    - Nếu bằng nhau: `"= Bằng đúng sai số lượt trước."`
  - Không so sánh chéo khác `inputType` (chuột vs cảm ứng vẫn tách riêng).

### 1.5 Chỉ báo tiến bộ (`P1`)
- **Đề xuất:**
  - Mở rộng phát hiện xu hướng 3 lượt (`all-early` / `all-late` đã có ở G03) sang **G02** (ví dụ cả 3 lượt cùng lệch về một góc phần tư: `"3 lượt gần nhất bạn đều chọn hơi lệch sang phải — thử bù nhẹ sang trái nhé!"`) và **G01** (ví dụ cả 3 lượt có `closureGap` chiếm `> 30%` tổng sai số: `"3 lượt gần nhất nét vẽ thường hở điểm cuối — thử kết thúc chậm lại tại điểm xanh."`).
  - Mọi chỉ báo đều tính hoàn toàn từ `history` thực tế hiện có trong `StorageAdapter` (tối đa 3 lượt gần nhất), không lưu thêm trường bí mật.

### 1.6 Chơi lại nhanh (Fast retry) & Chống thao tác nhầm (`P0`)
- **Đề xuất:**
  1. **Sửa phân cấp nút `Hủy lượt` (`P0`):** Ở `GameShell.tsx`, đổi nút `Hủy lượt` khi không có `activeActionLabel` (G01 `READY` & G02 `PLAYING`) thành kiểu nút phụ trung tính (`secondaryBtn` hoặc ghost button có viền mảnh `>= 44×44px`), không dùng nền tím `primaryBtn` để tránh người chơi bấm nhầm khi mới mở game.
  2. **Chống bấm đúp vô tình `Bắt đầu -> Dừng` ở G03 (`P0`):** Trong `PerfectSecondController` / `PerfectSecondGame`, thêm bảo vệ chống double-tap trong khoảng cực ngắn `< 150 ms` kể từ lúc vừa bấm `Bắt đầu` (nếu nhận `Dừng` trong `< 150 ms` ở cùng cử chỉ bấm đúp, bỏ qua sự kiện dừng vô ý hoặc báo nhẹ `"Vừa bắt đầu! Hãy đếm đủ 10 giây rồi mới bấm Dừng"` mà không kết thúc lượt). Lưu ý: đây **không phải** độ trễ retry và không ảnh hưởng người chơi muốn dừng ở `0,5 s` hay `1 s`; chỉ chống thao tác double-click sinh lý (~20–100 ms).
  3. **Phím tắt `R` để chơi lại nhanh** tại màn `COMPLETED` / `CANCELLED` (khi không focus vào input), ghi chú nhỏ ở tooltip/hint mà không làm rối giao diện.

### 1.7 Hoạt ảnh ngắn tùy chọn (`P2`)
- **Đề xuất:**
  - Hiệu ứng pop ngắn (`180–240 ms`, ease-out) cho badge `Kỷ lục mới!` và số điểm khi vượt ngưỡng `>= 99%`.
  - Ở G01 sau khi thả tay, có thể vẽ quét vòng tham chiếu xanh lá (`200 ms`) để người chơi dễ đối chiếu tâm-cạnh, đồng thời đảm bảo kết quả văn bản & nút `Chơi lại` xuất hiện **ngay lập tức (`<= 200 ms`)** không bị khóa bởi hoạt ảnh.
  - Bổ sung nút **"Ẩn gợi ý / Xem nét gốc"** ở góc canvas G01 và G02 (đúng tinh thần PRD §3 mục 3) và đặt thứ tự vẽ sao cho ở điểm `>= 99%` đường tham chiếu xanh vẫn nhìn rõ (ví dụ vẽ vòng chuẩn nét đứt mảnh nổi trên hoặc tăng tương phản cạnh viền).

### 1.8 Hỗ trợ giảm chuyển động (`P1`/`P2`)
- **Đề xuất:**
  - Duy trì quy tắc `@media (prefers-reduced-motion: reduce)` trong `globals.css` và `GameShell.module.css` tắt mọi `transition` và `animation`.
  - Mọi animation mới (pop badge, quét vòng chuẩn G01) phải kiểm tra `window.matchMedia('(prefers-reduced-motion: reduce)').matches` trong JS (cho `<canvas>`) và CSS để hiển thị thẳng trạng thái cuối cùng tức thì.

### 1.9 Chia sẻ kết quả (`P1`/`P2`)
- **Đề xuất:**
  - Giữ nút `Thách bạn` sao chép văn bản làm phương án nền tảng hoạt động mọi nơi, ưu tiên nội dung nhấn mạnh sai số thô cụ thể (theo giả thuyết PRD §2: *"Tôi dừng muộn 37 ms (99,63%) ở Đếm 10 giây — bạn thử xem?"*).
  - Bổ sung nút hoặc nhánh gọi `navigator.share({ title, text, url })` trên thiết bị di động hỗ trợ Web Share API (rơi về clipboard + input readonly nếu người dùng hủy hoặc trình duyệt không hỗ trợ).
  - Tuyệt đối không chèn `localhost` / `127.0.0.1` / `0.0.0.0` vào chuỗi chia sẻ (giữ nguyên kiểm tra hiện có).
  - *(P2 tùy chọn)* Hỗ trợ tạo ảnh thẻ chia sẻ PNG hoàn toàn phía client bằng `<canvas>` ẩn (offline-safe, không dùng font/ảnh ngoài để tránh tainted canvas).

### 1.10 Thách đấu bạn bè cùng mã đề (`P1`)
- **Đề xuất:**
  - Triển khai đầy đủ cơ chế **cùng mã đề (`seed`)** cho **G02 Tìm tâm** (và các game sinh đề G04–G10 sau này) theo đúng PRD §3 mục 5–6:
    - Đọc query `?seed=<value>` (hoặc `?v=1&seed=<value>`) tại `FindCenterGame.tsx` và truyền vào `useGameEngine({ initialSeed })`.
    - Hiển thị badge nhỏ `"Đang chơi đề thách đấu #<seed>"` khi vào qua link có seed, và đính kèm `?v=1&seed=<seed>` vào URL chia sẻ (khi origin công khai hợp lệ) để bạn bè chơi đúng cùng một hình tròn!
    - Nút `Chơi lại` sau lượt thách đấu có 2 lựa chọn tự nhiên hoặc chuyển sang đề mới cho chế độ luyện tập (`Tạo đề mới`) theo PRD §3 mục 6.

---

## 2. Kiểm tra Tuân thủ Toàn vẹn Sản phẩm (Non-Negotiable Checklist)

| Nguyên tắc bất biến | Kiểm chứng đối với tất cả đề xuất trên |
|---|---|
| `100%` chỉ khi `rawError === 0` | **Tuân thủ 100%.** Không đề xuất nào nới epsilon hoặc làm tròn `99,99%` lên `100%`. |
| Không thổi phồng điểm giả tạo | **Tuân thủ 100%.** Toàn bộ feedback/chỉ báo tính từ `rawError` và `scale` gốc. |
| Không bảng xếp hạng toàn cầu giả / số liệu giả / percentile giả | **Tuân thủ 100%.** Không hiển thị *"Bạn giỏi hơn 92% người chơi"* khi chưa có hệ thống đo lường thực hợp lệ. |
| Không khan hiếm giả / không ép chia sẻ / không ép đăng ký | **Tuân thủ 100%.** Chia sẻ và thử thách hoàn toàn tự nguyện, chơi khách không tài khoản. |
| Không trì hoãn retry nhân tạo | **Tuân thủ 100%.** `Chơi lại` luôn 1 thao tác ngay tức thì; hoạt ảnh không chặn bấm nút; chống double-tap `< 150ms` ở G03 chỉ bảo vệ thao tác nhấn đúp khi *bắt đầu*, không làm chậm retry. |
| Mọi phản hồi phản ánh đúng dữ liệu đo được | **Tuân thủ 100%.** Sửa lỗi chuỗi `186,65%` và `−< 0,01` để phản hồi hoàn toàn chính xác. |

---

## 3. Lộ trình Triển khai Đề xuất cho P4-02

| Bước | Nhóm ưu tiên | Hạng mục triển khai dự kiến | Tệp dự kiến chạm tới | Tiêu chí nghiệm thu (Acceptance) |
|---|---|---|---|---|
| **Bước 1** | `P0` | Sửa kiểu nút `Hủy lượt` thành nút phụ (`secondaryBtn`); dọn hiển thị trạng thái chờ (`1 nét`/`1 chạm`). | `GameShell.tsx`, `GameShell.module.css` | Ở G01 `READY` và G02 `PLAYING`, `Hủy lượt` không dùng nền tím chính; test E2E xác nhận màu/role rõ ràng. |
| **Bước 2** | `P0` | Chống bấm đúp vô tình `< 150 ms` giữa `Bắt đầu` và `Dừng` ở G03 (`PerfectSecondController`). | `PerfectSecondController.ts`, `tests/perfect-second-*.test.mjs` | `dblclick` nút `Bắt đầu` giữ trạng thái `PLAYING`, không tạo lượt rác `0,02%`; test với `page.clock` bình thường vẫn pass. |
| **Bước 3** | `P0` + Concept A | Tái cấu trúc `ResultPanel` theo **Concept A**: đưa tóm tắt sai số + delta lượt trước lên trên nút hành động; giữ `Chơi lại` trong viewport `320x568` & `390x844`. | `ResultPanel.tsx`, `GameShell.module.css`, `CircleResult.tsx`, `CenterResult.tsx`, `TimingDeviation.tsx` | Trên `390x844`, Điểm + Giải thích sai số + `Chơi lại` đều nằm trong viewport đầu tiên; không vỡ `STATIC-RESP-01`. |
| **Bước 4** | `P1` | Sửa toàn bộ lỗi câu chữ & mở rộng phản hồi theo ngữ cảnh: G03 `< 90%`, G01 `−< 0,01`, G02 `> 100%` improvement, delta lượt trước, xu hướng 3 lượt cho G01/G02. | `feedback.ts` & `rules.ts` của 3 game, `CircleDeviationDetail.tsx` | Có unit test cho mọi dải điểm và trường hợp `E > R`, `0 < E < 0,01`. |
| **Bước 5** | `P1` | Sửa chồng lớp nét vẽ G01 ở điểm cao (`>= 99%`), thêm nút `"Ẩn gợi ý"` trên canvas G01/G02, giữ bóng mờ nét lỗi G01 khi bị reject (tùy chọn hiển thị mờ trên board), và bước nhảy `Shift + Arrow` (10 đơn vị) ở G02. | `perfect-circle/renderer.ts`, `find-center/renderer.ts`, `FindCenterController.ts`, `PerfectCircleGame.tsx` | Nét tham chiếu xanh vẫn thấy rõ ở `99,99%`; toggle `"Ẩn gợi ý"` hoạt động trên cả bàn phím và chuột/chạm; G02 `Shift+Arrow` di chuyển 10 đơn vị. |
| **Bước 6** | `P1` | Đọc & chia sẻ `?v=1&seed=...` cho G02 (`Tìm tâm`), hỗ trợ `navigator.share` fallback clipboard, và nâng cấp copy thách đấu. | `FindCenterGame.tsx`, `find-center/rules.ts`, `ResultPanel.tsx` | Mở `/vi/find-center/?v=1&seed=4281` sinh đúng hình tròn của seed `4281`; URL chia sẻ chứa seed khi ở domain công khai, ẩn khi ở localhost. |
| **Bước 7** | `P2` | Tinh chỉnh thị giác near-miss (`>= 99%`), hoạt ảnh pop nhẹ tôn trọng `prefers-reduced-motion`, và thêm `prefetch={false}` vào `GameHeader` / `GameNavigation`. | `GameShell.module.css`, `GameHeader.tsx`, `GameNavigation.tsx` | `prefers-reduced-motion: reduce` tắt toàn bộ animation; `check:release` pass 100%. |
