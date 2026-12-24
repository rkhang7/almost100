# Kiểm định Trải nghiệm Chơi & Khả năng Chơi lại — Almost100 (P4-01)

- **Dự án:** Almost100 (`almost100@0.2.0`)
- **Giai đoạn:** P4-01 — Gameplay Experience & Replayability Audit
- **Ngày thực hiện:** 2026-12-24
- **Phạm vi:** Kiểm định độc lập 3 trò chơi hiện có (`G01 Vẽ vòng tròn`, `G02 Tìm tâm`, `G03 Đếm 10 giây`) trên bản static production (`out/`) mà **không sửa đổi mã nguồn ứng dụng production**.

---

## 1. Phương pháp Kiểm chứng & Ranh giới Bằng chứng

### 1.1 Cách thức kiểm định
1. **Đọc & đối chiếu đặc tả/mã nguồn:** Rà soát [Phase 0 PRD](file:///d:/SourceCode/Test/AI/Almost100/docs/Almost100-Phase-0-PRD.md), [P3-08.md](file:///d:/SourceCode/Test/AI/Almost100/docs/reviews/P3-08.md), [PHASE-3-FINAL.md](file:///d:/SourceCode/Test/AI/Almost100/docs/reviews/PHASE-3-FINAL.md), [current-architecture.md](file:///d:/SourceCode/Test/AI/Almost100/docs/architecture/current-architecture.md), [technical-debt.md](file:///d:/SourceCode/Test/AI/Almost100/docs/architecture/technical-debt.md), [manual-device-qa.md](file:///d:/SourceCode/Test/AI/Almost100/docs/testing/manual-device-qa.md) và toàn bộ mã nguồn UI/controller trong `src/`.
2. **Chạy ứng dụng cục bộ & kiểm định bằng Playwright Chromium:** Phục vụ bản export tĩnh `out/` qua HTTP cục bộ (`scripts/static-server-lib.mjs`), chạy kịch bản kiểm định cô lập trên 5 kích thước màn hình (`320x568`, `390x844`, `768x1024`, `1366x768`, `1920x1080`), bao gồm mô phỏng cảm ứng (`hasTouch: true, isMobile: true`) trên `320x568` và `390x844`, cùng chuột/bàn phím trên desktop.
3. **Thu thập bằng chứng trực quan:** Lưu 60 ảnh chụp màn hình tại [docs/screenshots/p4-01/](file:///d:/SourceCode/Test/AI/Almost100/docs/screenshots/p4-01/) và lập chỉ mục đầy đủ tại [screenshot-index.md](file:///d:/SourceCode/Test/AI/Almost100/docs/ux/screenshot-index.md).

### 1.2 Tách bạch Quan sát Thực nghiệm và Giả thuyết Nghiên cứu
- **Quan sát thực nghiệm (đã xác minh bằng công cụ & mã nguồn):** Toàn bộ số đo kích thước vùng chơi, tràn ngang, vị trí nút so với viewport, thông báo lỗi/phản hồi hiển thị, cấu trúc DOM, hành vi bàn phím/chuột/cảm ứng mô phỏng và trạng thái kết quả đều được ghi nhận trực tiếp từ Chromium và mã nguồn.
- **Giả thuyết cần người chơi thật kiểm chứng:** Các nhận định về *cảm giác hứng thú*, *thời gian đọc hiểu tự nhiên của người mới*, *tỷ lệ tự nguyện chơi lại lượt 2* và *động lực gửi thử thách cho bạn bè* chỉ là giả thuyết thiết kế dựa trên hành vi giao diện; không bịa đặt ý kiến người chơi và sẽ được đo bằng kế hoạch trong [human-playtest-plan.md](file:///d:/SourceCode/Test/AI/Almost100/docs/ux/human-playtest-plan.md).

---

## 2. Đánh giá Trải nghiệm Chung (19 Tiêu chí Hệ thống)

| # | Tiêu chí | Quan sát thực tế trên ứng dụng hiện tại | Đánh giá & Vấn đề nổi bật |
|---|---|---|---|
| 1 | **Ấn tượng đầu tiên** | Trang chủ (`/`) dùng phong cách Playful (nền kem `#fff4cd`, viền mực `#231a42` 3px, bóng đổ cứng, mascot biểu cảm), badge `"Chỉ sai số bằng 0 mới đạt 100,00%"`, tiêu đề `"Bạn có thể đạt 100%?"` và 3 thẻ game nổi bật. | **Tốt.** Truyền đạt đúng tinh thần thử thách chính xác ngay trên màn hình đầu tiên mà không cần đăng nhập hay quảng cáo che chắn. |
| 2 | **Thời gian hiểu hướng dẫn** | Mỗi trò có 1 câu dẫn ngắn ở `active-prompt` + 1 câu mô tả phụ bên dưới. Không có popup hướng dẫn hay màn tutorial nhiều bước. | **Tốt, nhưng hơi dàn trải** ở G01/G02 do câu hỏi chính (`"Bạn có thể..."`) lại bị đặt nằm *dưới* nút `Hủy lượt`. |
| 3 | **Số thao tác trước khi vào chơi** | Từ trang chủ: **1 click** (`Thử ngay` hoặc `Chơi ngay`) để vào trang game. Khi đã ở trang game: **G02** vào thẳng `PLAYING` (0 click chuẩn bị); **G01** chạm/kéo trực tiếp trên canvas (0 click phụ); **G03** cần **1 click/phím** (`Bắt đầu` / `Space` / `Enter`). | **Đạt mục tiêu phiên ngắn.** Thời gian từ lúc mở URL đến lúc chơi thực tế gần như tức thì. |
| 4 | **Phân cấp thị giác** | **Vấn đề rõ rệt ở trạng thái `READY` (G01) và `PLAYING` (G02):** Ở [GameShell.tsx](file:///d:/SourceCode/Test/AI/Almost100/src/components/game/GameShell.tsx#L179-L189), khi không có `activeActionLabel` (G01, G02), nút `Hủy lượt` được gán class `primaryBtn` (nền tím `#6434dc` nổi bật nhất bảng bên phải). Đồng thời, vùng số điểm khổng lồ (`38–92px` màu tím) lại hiển thị chuỗi `"1 nét"` (G01) hoặc `"1 chạm"` (G02). | **Cần sửa (`P0/P1`).** Nút `Hủy lượt` mang diện mạo CTA chính khiến mắt người dùng bị kéo vào hành động hủy thay vì thao tác trên bảng vẽ/hình tròn. |
| 5 | **Độ rõ mục tiêu** | Mục tiêu từng trò rất trực diện: vẽ quanh chấm giữa (G01), chọn tâm hình tròn xanh (G02), tự đếm 10 giây rồi dừng (G03). | **Tốt.** Không cần giải thích dài dòng. |
| 6 | **Kích thước vùng chơi** | Vùng chơi luôn giữ tỷ lệ vuông `1:1` (`contain`, sai lệch `<= 2 px`): `320x568` (`252×252` ở G01/G02, `258×258` ở G03), `390x844` (`356×356` / `362×362`), `768x1024` (`434×434` / `440×440`), `1366x768` & `1920x1080` (`594×594` / `600×600`). Không tràn ngang ở cả 5 viewport (`scrollWidth === clientWidth`). | **Tốt về mặt responsive.** Lưu ý trên màn hình rất nhỏ `320x568`, canvas `252×252` px hơi chật khi vẽ vòng tròn bằng ngón tay. |
| 7 | **Độ nhạy đầu vào** | `InputAdapter` bắt pointer chính duy nhất (`setPointerCapture`), hỗ trợ `getCoalescedEvents` ở G01, vẽ theo `requestAnimationFrame` ở `CanvasSurface`, và đọc `performance.now()` ngay tại thời điểm `pointerdown`/`keydown` ở G03. | **Tốt.** Không có độ trễ nhân tạo hoặc giật khung hình khi kéo/vẽ trên Chromium. |
| 8 | **Tiến trình độ khó** | G01: không có độ khó thay đổi (người chơi tự chọn bán kính R từ `180–420`). G02: đổi đề mỗi lượt (`R ∈ [200, 350]`, vị trí tâm ngẫu nhiên). G03: cố định mốc `10.000 ms`. | **Công bằng và đo lường được,** nhưng thiếu cảm giác tiến triển/mục tiêu vi mô qua từng lượt liên tiếp. |
| 9 | **Khả năng đọc kết quả** | Điểm số lớn (`34–97px` màu tím `#6434dc`) đặt ở đỉnh vùng kết quả, phông `Arial Black` độ tương phản cao trên nền kem `#fff4cd`. | **Dễ đọc điểm %,** nhưng thông tin giải thích sai số (`resultExtraContent`) bị đặt **sau** cụm nút hành động. |
| 10 | **Hiểu điểm số** | Trang `/vi/about/` công bố công thức rõ; màn kết quả luôn kèm sai số thô có đơn vị (`đơn vị`, `ms`, `s`) trong khối `resultExtraContent`. | **Trung thực, không làm tròn lên 100%,** nhưng trên mobile (`320x568`, `390x844`) người chơi phải cuộn xuống mới thấy khối giải thích sai số vì nút `Chơi lại` nằm phía trên. |
| 11 | **Phản hồi suýt đạt (Near-miss)** | Có câu nhận xét thay đổi theo ngưỡng (`"Chỉ thiếu một chút nữa thôi!"`, `"Gần đến mức khó tin!"`, `"Suýt nữa thì hoàn hảo!"`) và có kính lúp cận cảnh ở G02 khi `0 < E <= 15`. | **Chưa đủ kịch tính.** Màu sắc, kích thước chữ, khung thẻ kết quả giữa mức `40,00%` và `99,96%` hoàn toàn giống nhau; chưa cho biết người chơi "chỉ còn cách 100% / kỷ lục bao nhiêu". |
| 12 | **Phản hồi kỷ lục cá nhân** | Có badge `Kỷ lục đầu tiên`, `Kỷ lục mới!`, `Bằng kỷ lục cá nhân`, `Hoàn hảo 100,00%!` và dòng `recordDetail` cải thiện. | **Phát hiện lỗi diễn đạt thực tế (`P1`):** Ở G02, khi kỷ lục cũ có `rawError > radius` (ví dụ `0,00%`, `E = 609,93`, `R = 326`) và kỷ lục mới đạt `99,56%` (`E = 1`, `R = 227`), hệ thống hiển thị: `"Độ lệch theo bán kính giảm 186,65% (so sánh chuẩn hóa theo bán kính)"` — con số **> 100%** dễ khiến người chơi nghĩ công thức bị lỗi! |
| 13 | **Khả năng thấy nút Chơi lại** | Trên cả 5 viewport (`320x568` đến `1920x1080`), nút `Chơi lại` đều nằm hoàn toàn trong viewport đầu tiên (`fitsInViewport: true`) ở cả 3 game. | **Đạt tiêu chí tốc độ retry,** nhưng đánh đổi bằng việc đẩy bảng giải thích sai số và `3 lượt gần nhất` xuống dưới nếp gấp màn hình ở `320x568` và `390x844` (`scrollHeight` tới `922–1032px`). |
| 14 | **Số thao tác chơi lại** | **1 thao tác** (`Chơi lại`) để tạo lượt mới ngay lập tức trên cùng trang, không reload, không hỏi xác nhận, không delay nhân tạo. | **Xuất sắc.** |
| 15 | **Khôi phục sau lượt hủy** | Các lý do `USER_CANCELLED`, `TAB_HIDDEN`, `WINDOW_BLUR`, `INPUT_CHANGED`, `POINTER_CANCELLED` đều chuyển sang `CancelledPanel` với giải thích tiếng Việt cụ thể, xác nhận không ghi kỷ lục và có nút `Thử lại` (1 chạm). | **Tốt & minh bạch.** |
| 16 | **Ma sát điều hướng** | Có nút `Thoát` ở góc trên phải, `Trang chủ` và `Trò tiếp: <tên trò> →` ngay ở kết quả. | **Tốt,** nhưng về kỹ thuật `GameNavigation.tsx` và `GameHeader.tsx` chưa gắn `prefetch={false}` trên `<Link>` nên có thể âm thầm tải trước chunk khi duyệt qua các màn. |
| 17 | **Công thái học di động** | 100% nút và liên kết kiểm tra đạt `>= 44×44` CSS px; `touch-action: none` chỉ áp dụng trên `<canvas>` nên vẫn cuộn trang được khi chạm ngoài bảng; có kính lúp tránh ngón tay che ở G02. | **Tốt.** Khả năng chơi một tay ở G03 rất thuận tiện (`actionBtn` ở tầm ngón cái), nhưng ở `390x844` bảng kết quả dài hơn chiều cao màn hình (`993–1032px`). |
| 18 | **Tương tác bàn phím** | G02 hỗ trợ `Tab` vào canvas + phím mũi tên (1 đơn vị) + `Enter`; G03 hỗ trợ `Space` / `Enter` toàn trang (trừ khi focus đang ở nút điều hướng/khác); G01 chỉ hỗ trợ thao tác vẽ bằng pointer. | **Đạt chuẩn cơ bản, còn hạn chế ở G02:** chỉnh từng 1 đơn vị từ điểm khởi đầu cố định `(200, 200)` tới vùng tâm (ví dụ `536, 358`) đòi hỏi bấm phím mũi tên gần **500 lần**, thiếu bước nhảy nhanh (như `Shift + Mũi tên`). |
| 19 | **Khả năng tiếp cận (A11y)** | Mỗi route có đúng 1 `<h1>`, `lang="vi"`, hỗ trợ zoom trình duyệt, viền `:focus-visible` xanh dương `4px`, `aria-live="polite"`, tôn trọng `prefers-reduced-motion`, có fallback sao chép thủ công khi clipboard bị chặn. | **Tốt.** Ghi nhận hạn chế bản chất của G01 (`pointer-only`) và lưu ý nhãn `10,000 s` / `1 nét` dùng cho trạng thái chờ có thể chưa đủ ngữ cảnh nếu người dùng dùng trình đọc màn hình không đọc `active-prompt`. |

---

## 3. Kiểm định Chuyên sâu Từng Trò chơi

### 3.1 G01 — Vẽ vòng tròn (`/vi/perfect-circle/`)

| Khía cạnh | Quan sát thực tế | Đánh giá |
|---|---|---|
| **Vùng vẽ** | Khung vuông `1:1` nền trắng ngà `#fffdf6`, chiếm `252×252px` (`320x568`), `356×356px` (`390x844`), `594×594px` (`1366x768` & `1920x1080`). Chấm tâm `O=(500,500)` cố định ở giữa. | Rõ ràng, sạch sẽ, không có lưới gian lận khi đang vẽ. |
| **Nhận biết điểm bắt đầu** | Ở `READY`, không có chỉ dẫn bán kính mẫu (`R ∈ [180, 420]`); khi bắt đầu chạm, một chấm tròn xanh dương (`#2563eb`) xuất hiện tại điểm chạm đầu. | Người chơi tự do chọn bán kính, nhưng người mới lần đầu có thể vô tình chạm quá gần tâm (`R < 180`) hoặc quá sát mép (`R > 420`). |
| **Hiển thị nét vẽ** | Nét vẽ màu tím `#6434dc`, độ dày `13` đơn vị logic, vẽ mượt qua `requestAnimationFrame` và `getCoalescedEvents`. | Rất mượt, bám sát tay. |
| **Phản hồi khi hoàn tất** | Thả tay -> chuyển ngay sang `COMPLETED`. Hiện vòng chuẩn nét đứt xanh lá `#15803d`, giữ nguyên nét vẽ thật (không tự nối khép), tô đỏ `#ea431f` đoạn lệch nhất kèm gạch nối hướng tâm và hình thoi đánh dấu, hiện khe hở nét đứt đỏ `#dc2626`. | Trực quan rất tốt với kết quả tầm `70–97%`. **Nhược điểm ở điểm rất cao (`99,99%`):** vì nét vẽ tím dày `13` đơn vị vẽ *đè lên sau* vòng chuẩn xanh dày `6` đơn vị, ở `band-near-perfect-g01.png` vòng chuẩn xanh bị che khuất hoàn toàn dưới nét tím! |
| **Giải thích nét không hợp lệ** | Các lỗi như `INCOMPLETE_CIRCLE` (`"Hãy vẽ đủ một vòng quanh chấm giữa."`), `RADIUS_TOO_SMALL`, `INSUFFICIENT_POINTS` đưa máy trạng thái về `READY` và xóa trắng nét vừa vẽ trên canvas, chỉ hiện dòng chữ tím nhỏ ở panel phải. | **Gây hụt hẫng (`P1`):** Người chơi không nhìn thấy nét lỗi của mình bị hở hay lệch ở đâu mà chỉ thấy canvas trắng trở lại. |
| **Vòng tham chiếu & Lỗi hiển thị chi tiết** | `CircleDeviationDetail` thu gọn trong `<details>` (`Phân tích chi tiết`). Khi mở ra ở mức sai số `< 0,01` (`band-near-perfect-g01.png`), dòng `"Đoạn lệch nhiều nhất"` hiển thị **`−< 0,01 đơn vị`** (dấu trừ ghép với dấu nhỏ hơn gây gượng gạo). Ngoài ra **chưa có nút ẩn lớp minh họa trên canvas** như nêu ở PRD §3 mục 3. | Cần sửa chuỗi hiển thị `−< 0,01` và bổ sung nút xem riêng nét vẽ gốc khi cần. |
| **Vẽ bằng cảm ứng** | `touch-action: none` trên `<canvas>` chặn cuộn trang khi vẽ. Trên `390x844` vẽ thoải mái; trên `320x568` vùng `252px` khá chật nên đầu ngón tay dễ che chấm tâm khi vẽ bán kính nhỏ. | Đạt mức sử dụng tốt trên smartphone phổ thông (`390px`), hạn chế vật lý trên màn `320px`. |
| **Hiểu lý do mất điểm** | Câu khuyên chính (`getPerfectCircleAdvice`) chọn đúng thành phần đóng góp sai số lớn hơn (`0,8D` vs `0,2C`), không bao giờ khuyên khép vòng khi `closureGap === 0`. Tuy nhiên trên mobile, bảng chú giải (`CircleResult`) và câu khuyên nằm **dưới** các nút hành động (ngoài màn hình đầu tiên). | Chính xác về thuật toán nhưng **vị trí hiển thị chưa tối ưu** trên mobile. |

### 3.2 G02 — Tìm tâm (`/vi/find-center/`)

| Khía cạnh | Quan sát thực tế | Đánh giá |
|---|---|---|
| **Hiển thị thử thách** | Vào URL là ở ngay trạng thái `PLAYING`, hình tròn xanh bạc hà `#b2f5c8` viền đậm `#231a42` hiện ngay trong khung `1000×1000` (bán kính `200–350`, chừa lề `16`). | Không mất bất kỳ bước đệm nào, rất bắt mắt. |
| **Đặt mục tiêu & Độ đa dạng** | Dùng seed ngẫu nhiên `crypto.getRandomValues` + Mulberry32 tránh lặp lại hình giống nhau liên tiếp. | Đảm bảo công bằng và khó nhớ mẹo vị trí cố định. |
| **Che khuất ngón tay (Finger obstruction)** | Khi kéo bằng cảm ứng (`touch` / `pen`), `CenterMagnifier` hiện kính lúp tròn phóng đại `2.6x` dịch lên trên (hoặc xuống dưới nếu sát mép trên) để tránh ngón tay che tâm ngắm (`vp-390x844-g02-magnifier.png`). | **Điểm sáng UX xuất sắc.** Kính lúp hoàn toàn không tiết lộ tâm thật. |
| **Nhắm bằng bàn phím** | `Tab` vào canvas kích hoạt tâm ngắm bàn phím ở `(200, 200)` (`FIND_CENTER_INITIAL_KEYBOARD_AIM`). Phím mũi tên dịch chuyển từng `1` đơn vị; `Enter` chốt. | Độc lập và công bằng (không rò rỉ tâm thật), nhưng di chuyển 1 đơn vị/lần từ `(200, 200)` quá chậm cho người dùng bàn phím thuần túy. |
| **Mở tâm thật & Phóng đại cận cảnh** | Sau khi thả tay: hiện hình thoi xanh lá `Tâm thật`, vòng tròn tím `Bạn chọn`, đường nối nét đứt (hoặc vòng tròn vàng kép khi `100,00%`). Khi `0 < rawError <= 15`, tự động hiện thẻ `Cận cảnh vùng tâm` phóng đại kèm lưới đơn vị (`vp-390x844-g02-near-perfect-pb.png`). | **Rất trực quan và tạo cảm giác "suýt trúng" mạnh mẽ.** |
| **Hiểu về độ chính xác & Phản hồi hướng** | Bảng 4 ô hiển thị: `Độ lệch`, `Theo chiều ngang` (ví dụ `3 đơn vị Sang phải`), `Theo chiều dọc` (`1 đơn vị Xuống dưới`), `Bán kính`. | Rất dễ hiểu. Lỗi duy nhất là dòng cải thiện kỷ lục (`computeFindCenterRecordImprovement`) in `giảm 186,65%` khi chuyển từ lượt `E > R` sang kỷ lục mới. |
| **Tốc độ chơi lại & Rủi ro chạm nhầm** | Chạm 1 lần (tap/click) chốt luôn điểm -> `COMPLETED`; bấm `Chơi lại` ra đề mới ngay trong 1 thao tác. Tuy nhiên, chạm nhầm ngoài hình tròn (ví dụ góc bảng) cũng chốt ngay một lượt `0,00%` hợp lệ lưu vào lịch sử; kéo thả ra ngoài viền canvas thì báo nhắc nhẹ và giữ nguyên `PLAYING`. | Tốc độ chơi lại rất nhanh, nhưng thiếu cơ chế thách bạn theo cùng `seed` (`?v=1&seed=...`) trong URL chia sẻ. |

### 3.3 G03 — Đếm 10 giây (`/vi/perfect-second/`)

| Khía cạnh | Quan sát thực tế | Đánh giá |
|---|---|---|
| **Thao tác Bắt đầu & Dừng** | Nút `Bắt đầu` tím nổi bật, khi bấm chuyển ngay sang `Dừng`. Hỗ trợ chuột, chạm, bút, và `Space`/`Enter` toàn trang (cùng phương thức cho đầu và cuối lượt). | Rõ ràng, phản hồi tức thì. |
| **Hành vi ẩn đồng hồ** | Trong trạng thái `PLAYING`, mặt đồng hồ chỉ hiện dấu `?` lớn cùng chữ `"Đang ẩn đồng hồ"` — không có kim chạy hay gợi ý nhịp giây. | Đúng 100% tinh thần thử thách cảm nhận thời gian nội tại. |
| **Giải thích sớm / muộn & Phản hồi ms** | Kết quả hiển thị thời gian đo chính xác tới 3 chữ số thập phân (ví dụ `10,037 s`) và huy hiệu `▲ Sớm ... ms` (xanh dương nhạt) hoặc `▼ Muộn ... ms` (cam nhạt) hoặc `★ Chính xác 10 giây.` (xanh lá). | Chính xác, rõ ràng. **Điểm trừ:** huy hiệu sớm/muộn đặt *dưới* hàng nút hành động, và câu nhận xét chính ở đầu panel lặp lại nguyên văn `"Thử lại xem lần này thế nào!"` cho mọi kết quả `<= 90,00%` (`rawError >= 1000 ms`). |
| **3 lượt gần nhất & Phát hiện xu hướng** | Hiển thị tối đa 3 lượt gần nhất kèm thời gian, badge sớm/muộn và điểm. Tự động hiện gợi ý xu hướng khi cả 3 lượt cùng sớm (`"Bạn đã dừng sớm cả 3 lượt gần nhất..."`) hoặc cùng muộn. | Tính năng giữ chân người chơi tốt nhất trong 3 game; tuy nhiên nằm ở cuối panel nên ít được chú ý trên mobile. |
| **Tốc độ chơi lại** | `Chơi lại` đưa về `READY` trong 1 click, dữ liệu `3 lượt gần nhất` vẫn giữ nguyên ở trạng thái `READY` (và ẩn đi khi `PLAYING` để tránh xao nhãng). | Thiết kế tinh tế. |
| **Chống bấm đúp vô tình** | Đã chặn `event.repeat` khi giữ phím `Space`/`Enter` và chặn ghost click sau `pointerdown` trên cảm ứng (`suppressTrailingDocumentClickRef`). **Tuy nhiên, thử nghiệm `dblclick` bằng Playwright cho thấy:** bấm đúp nhanh nút `Bắt đầu` sẽ bắt đầu ở click 1 và **dừng ngay ở click 2** (~2,5 ms sau!), lưu một lượt `0,02%` (`Sớm 9.997,5 ms`) vào lịch sử! | **Lỗ hổng UX thực tế (`P0/P1`):** Người dùng tay run hoặc nhấn đúp vô tình sẽ làm hỏng thống kê `3 lượt gần nhất` mà không có ý định dừng. |

---

## 4. Kiểm định 10 Trạng thái Màn hình Kết quả

Tất cả các dải điểm được kiểm chứng bằng đầu vào hợp lệ hoặc đồng hồ/tọa độ xác định (không can thiệp logic chấm điểm production).

| Trạng thái / Dải điểm | G01 Vẽ vòng tròn | G02 Tìm tâm | G03 Đếm 10 giây | Nhận xét cảm xúc & khả năng đọc |
|---|---|---|---|---|
| **Dưới 50%** | Đạt được (`65,23%` với hình méo mạnh; `< 50%` với biến dạng lớn hơn). Ảnh: `band-below-50-g01.png` (minh họa méo thấp). | Đạt được (`0,00%` khi chọn xa hoặc ngoài hình tròn, `45,09%` khi lệch `179,01` trên `R=326`). Ảnh: `band-below-50-g02.png`. | Đạt được (`40,00%` tại `4,000 s`). Ảnh: `band-below-50-g03.png`. | G03 chỉ nói `"Thử lại xem lần này thế nào!"` cho mọi điểm `<= 90%`, không gợi ý nhanh bạn bấm sớm tới 6 giây. |
| **50% đến dưới 80%** | Đạt được (`65,23%` với hình elip méo). | Đạt được bằng chọn lệch khoảng `20–50%` bán kính. | Đạt được (`70,00%` tại `7,000 s`). Ảnh: `band-50-80-g03.png`. | Nhãn và màu sắc hoàn toàn giống nhóm dưới 50% và 80–95%. |
| **80% đến dưới 95%** | Đạt được (`88,36%`–`93,24%`). Ảnh: `vp-390x844-g01-result.png`. | Đạt được (`83,23%`–`88,71%`). Ảnh: `vp-390x844-g02-result.png`. | Đạt được (`90,00%` tại `9,000 s`). Ảnh: `band-80-95-g03.png`. | Phản hồi khá rõ ở G01/G02 nhờ minh họa hình học; ở G03 ở mốc `90,00%` vẫn nhận câu giống mốc `40,00%`. |
| **95% đến dưới 99%** | Đạt được (`95,06%`). Ảnh: `vp-1366x768-g01-result.png`. | Đạt được (`96,80%` khi lệch `8` trên `R=250`). | Đạt được (`97,50%` tại `9,750 s`). Ảnh: `band-95-99-g03.png`. | Bắt đầu có câu khích lệ gần đích (`"Gần hoàn hảo rồi!"` / `"Cảm nhận thời gian khá tốt!"`). |
| **99% đến dưới 99,90%** | Đạt được với nét vẽ rất tròn. | Đạt được (`99,02%` tại `390x844`; `99,43%` tại `1366x768`; `99,56%` khi lệch `1` đơn vị trên `R=227`). Ảnh: `vp-390x844-g02-near-perfect-pb.png`. | Đạt được (`99,63%` tại `10,037 s`). Ảnh: `band-99-9990-g03.png`. | Kính lúp cận cảnh ở G02 rất ấn tượng; tuy nhiên ở G03/G01 số điểm lớn vẫn dùng cùng một tông tím tĩnh như điểm thấp. |
| **99,90% đến 99,99%** | Đạt được bằng tọa độ tròn tổng hợp trên canvas (`99,99%`, `RMS < 0,01`, `gap = 0`). Ảnh: `band-near-perfect-g01.png`. | **KHÔNG THỂ ĐẠT ĐƯỢC (Bất khả thi về toán học).** Vì tọa độ chọn được làm tròn về số nguyên (`dx, dy ∈ ℤ`), sai số dương nhỏ nhất là `1` đơn vị và bán kính tối đa `R = 350`. Điểm cao nhất trước `100%` chỉ có thể là `100 × (1 - 1/350) = 99,714%` (`99,71%`). | Đạt được (`99,96%` tại `10,004 s`). Ảnh: `band-9990-9999-g03.png`. | Ở G01 `99,99%`, đường tham chiếu xanh bị che dưới nét tím và bảng chi tiết hiện `−< 0,01 đơn vị`. |
| **Đúng 100,00%** | **Thực tế KHÔNG THỂ ĐẠT qua pointer trình duyệt.** Việc quy đổi từ tọa độ CSS pixel sang không gian logic `1000×1000` tạo sai số dấu phẩy động IEEE-754 trên phép kiểm tra `x² + y² === R²` across `>= 24` mẫu. | **Đạt được** (`100,00%`, `dx = 0, dy = 0`). Ảnh: `band-exact-100-g02.png`. | **Đạt được với `page.clock`** (`10,000 s`). Ảnh: `band-exact-100-g03.png`. (Trong thực tế với `performance.now()`, xác suất chạm đúng `0` ms rất thấp). | Khi đạt `100,00%`, badge vàng-xanh `Hoàn hảo 100,00%!` và sao lấp lánh trên đồng hồ G03 / hào quang vàng ở G02 xuất hiện rất rõ ràng và xứng đáng. |
| **Kỷ lục cá nhân mới** | Đạt được (`Kỷ lục mới!` + `Sai số giảm...`). | Đạt được (`Kỷ lục mới!`). Ảnh: `vp-390x844-g02-near-perfect-pb.png`. | Đạt được (`Kỷ lục mới!` + `Bạn vừa chính xác hơn... ms.`). | Có thông báo nhưng dễ gặp lỗi ngữ nghĩa `"giảm 186,65%"` ở G02 khi vượt qua kỷ lục cũ có `E > R`. |
| **Lượt chơi bị hủy** | Đạt được qua `pointercancel` / `TAB_HIDDEN` / `Hủy lượt`. Ảnh: `vp-390x844-g01-cancelled.png`. | Đạt được qua `TAB_HIDDEN` / `Hủy lượt`. | Đạt được qua `Hủy lượt`. Ảnh: `vp-1366x768-g03-cancelled.png`. | Thông điệp minh bạch, khẳng định không lưu điểm, khôi phục 1 chạm (`Thử lại`). |
| **Lượt không hợp lệ** | Đạt được (cung `90°`, vẽ quá nhanh, quá nhỏ). Ảnh: `vp-390x844-g01-invalid.png`. | Chỉ có cảnh báo giữ nguyên `PLAYING` khi thả ngoài bảng (`Vị trí thả nằm ngoài bảng chơi...`). | **Không áp dụng (Không tồn tại trạng thái không hợp lệ)** vì mọi khoảng thời gian `>= 0 ms` đều là lượt hợp lệ. | Ở G01, việc xóa trắng canvas ngay lập tức khi nét bị lỗi làm người chơi mất ngữ cảnh sửa sai. |

### Đánh giá 7 tiêu chí màn hình kết quả hiện tại
1. **Tác động cảm xúc:** Chưa phân tầng đủ mạnh giữa kết quả tệ (`40%`), khá (`88%`) và suýt hoàn hảo (`99,9%`); chỉ khi chạm đúng `100,00%` mới có hiệu ứng thị giác khác biệt.
2. **Độ nổi bật của điểm số:** Rất cao (`34–97px` màu tím `#6434dc`), nhận diện trong dưới 0,3 giây.
3. **Giải thích sai số:** Chính xác về toán học, nhưng **bị đặt bên dưới cụm 4 nút điều hướng/hành động**, khiến người chơi di động thường bỏ qua phần giải thích cốt lõi ("Mình lệch bao nhiêu? Lệch ở đâu?").
4. **Phản hồi thị giác:** G02 rất tốt (tâm thật, bạn chọn, phóng đại cận cảnh). G01 tốt ở mức trung bình, kém ở mức `99,9%` (vòng chuẩn bị che) và không có nút ẩn lớp giải thích. G03 chỉ hiện số đứng yên, thiếu thang đo trực quan cho độ lệch ms.
5. **Động lực chơi lại:** `Chơi lại` 1 chạm luôn hiện diện rất tốt, nhưng thiếu so sánh trực tiếp với lượt liền trước và thiếu lời nhắc "chỉ còn cách kỷ lục X đơn vị/ms".
6. **Động lực chia sẻ:** Nút `Thách bạn` mới chỉ là sao chép văn bản thuần túy, chưa có ảnh thẻ xem trước, chưa có Web Share API trên mobile và chưa đính kèm `?v=1&seed=...` ở G02 để bạn bè chơi đúng đề đó.
7. **Ghi nhận kỷ lục cá nhân:** Rõ ràng về badge (`Kỷ lục đầu tiên`, `Kỷ lục mới!`, `Bằng kỷ lục cá nhân`), cần sửa đơn vị thông báo cải thiện khi `E > R` ở G02.

---

## 5. Phân loại Vấn đề Cần Khắc phục (Ưu tiên cho P4-02)

### P0 — Rào cản trải nghiệm cốt lõi (Gameplay Blockers)
1. **Nút `Hủy lượt` chiếm kiểu dáng CTA chính (`primaryBtn`)** ở G01 (`READY`) và G02 (`PLAYING`) trong [GameShell.tsx](file:///d:/SourceCode/Test/AI/Almost100/src/components/game/GameShell.tsx#L179-L189), làm đảo ngược phân cấp thị giác và mời gọi bấm nhầm hủy lượt.
2. **Bấm đúp nhanh (`dblclick`) vào nút `Bắt đầu` ở G03** kích hoạt ngay chu kỳ `Bắt đầu -> Dừng` trong tích tắc (`~2,5–50 ms`), ghi nhận lượt `0,02%` vào `localStorage` và làm nhiễu `3 lượt gần nhất`.
3. **Thông tin "Lệch bao nhiêu & Lệch ở đâu" bị đẩy xuống dưới nếp gấp màn hình mobile** (`320x568`, `390x844`) vì `resultExtraContent` nằm sau cụm 4 nút `Chơi lại / Thách bạn / Trang chủ / Trò tiếp`.

### P1 — Cải thiện khả năng sử dụng & chơi lại tác động cao
4. **Lỗi câu chữ cải thiện kỷ lục ở G02 (`> 100%`):** `"Độ lệch theo bán kính giảm 186,65%"` khi vượt qua kỷ lục có `E > R`.
5. **Lỗi ghép ký tự `−< 0,01 đơn vị`** trong `CircleDeviationDetail.tsx` ở G01 khi độ lệch âm nhỏ hơn `0,01`.
6. **G01 che mất vòng tham chiếu xanh ở điểm cao (`>= 99%`)** do nét vẽ tím dày `13` đè lên trên vòng đứt xanh dày `6`, đồng thời thiếu **nút ẩn/hiện lớp giải thích trên canvas** (PRD §3 mục 3) cho G01 và G02.
7. **G01 xóa trắng canvas ngay khi nét không hợp lệ**, khiến người chơi không thấy chỗ đứt/chưa khép để sửa ở lần thử tiếp theo.
8. **G03 phản hồi chính (`getPerfectSecondFeedback`) đồng nhất từ `0%` đến `90%`**, không phân biệt sớm hay muộn ngay tại dòng feedback chính.
9. **G02 chưa truyền & đọc `?v=1&seed=...` trên URL chia sẻ**, khiến nút `Thách bạn` chưa thực sự cho bạn bè thi đấu trên cùng một hình tròn như PRD §3 mục 5.
10. **G02 điều khiển bàn phím từ `(200, 200)` mỗi lần chỉ đi 1 đơn vị**, cần thêm bước nhảy thô (như `Shift + Arrow` = 10 đơn vị) để người dùng bàn phím không phải nhấn hàng trăm lần.

### P2 — Hoàn thiện thị giác & cảm xúc (Visual Polish)
11. **Phân tầng thị giác cho màn kết quả suýt đạt (`>= 99%` và `99,90%–99,99%`)** và hiển thị khoảng cách còn thiếu tới kỷ lục / `100%`.
12. **Thay chữ trạng thái chờ `"1 nét"` / `"1 chạm"` ở ô `score` khổng lồ** bằng huy hiệu hoặc tiêu đề trạng thái hợp ngữ cảnh hơn để không nhầm với điểm số.
13. **Cải thiện hiển thị so sánh lượt liền trước** (ví dụ `+1,24%` hoặc `-14 ms so với lượt trước`) và giữ `3 lượt gần nhất` gọn gàng hơn trên mobile.
14. **Bổ sung `prefetch={false}` đồng bộ** cho `GameNavigation.tsx` và `GameHeader.tsx`.

### P3 — Mở rộng tương lai
15. **Web Share API (`navigator.share`)** trên mobile và **sinh ảnh thẻ kết quả client-side** từ `<canvas>` để chia sẻ trực quan hơn.
16. **Phục hồi lỗi tải controller bất đồng bộ (`OBS-P3-16`)** trước khi tách chunk cho `G04–G10`.
