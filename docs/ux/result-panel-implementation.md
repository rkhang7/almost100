# Thiết kế & Triển khai Result Panel Concept A — Almost100 (P4-02.2)

- **Dự án:** Almost100 (`almost100@0.2.0`)
- **Giai đoạn:** `P4-02.2` — Result Panel Redesign
- **Ngày hoàn tất:** 2026-12-24
- **Trạng thái:** Hoàn thành, đạt toàn bộ kiểm thử tự động và cổng phát hành `check:release`.

---

## 1. Hệ thống Thứ bậc Thông tin (Concept A)

Màn hình kết quả của cả 3 trò chơi tuân thủ đúng một trình tự DOM và thị giác duy nhất, tái sử dụng trực tiếp cho `G04–G10`:

| Thứ tự | Thành phần | Component | Mô tả |
|---|---|---|---|
| **A** | Danh tính trò chơi | `<h1>` trong `GameShell` | Pill tiêu đề màu nhấn theo game |
| **B** | Điểm số phần trăm chính | `ResultScore` | Yếu tố thị giác mạnh nhất (`data-testid="result-score"`) |
| **C** | Thông điệp phản hồi ngắn | `ResultScore` | Giữ nguyên feedback chuẩn (`data-testid="result-summary"`) |
| **D** | Tóm tắt sai số gọn | `ResultSummary` | Slot `summaryContent` đứng **trước** cụm nút hành động (`data-testid="result-error-summary"`, `aria-live="polite"`) |
| **E** | Thông tin kỷ lục cá nhân | `ResultPanel` | Badge `Kỷ lục đầu tiên` / `Kỷ lục mới!` / `Bằng kỷ lục cá nhân` / `Hoàn hảo 100,00%!` + kỷ lục cá nhân |
| **F** | Hành động chính & phụ | `ResultActions` | `Chơi lại` (nút tím chính nổi bật nhất) + `Thách bạn` (nút phụ trắng) |
| **G** | Phân tích chi tiết | `ResultDetails` | Slot `detailsContent` cho `<details>` mở rộng (G01) hoặc `Cận cảnh vùng tâm` (G02) |
| **H** | Lịch sử 3 lượt gần nhất | `ResultPanel` | Slot `recentContent` hiển thị tối đa 3 lượt hợp lệ gần nhất |
| **I** | Điều hướng thứ cấp | `ResultPanel` | `Trang chủ` + `Trò tiếp theo →` kiểu viền mảnh không đổ bóng nặng (`data-testid="result-secondary-nav"`) |

---

## 2. Kiến trúc Component Dùng chung (`src/components/game/`)

- [ResultScore.tsx](file:///d:/SourceCode/Test/AI/Almost100/src/components/game/ResultScore.tsx) — Eyebrow, điểm số chính lớn, câu phản hồi ngắn (không gắn `aria-live` trùng lặp).
- [ResultSummary.tsx](file:///d:/SourceCode/Test/AI/Almost100/src/components/game/ResultSummary.tsx) — Vùng chứa tóm tắt sai số gọn trước nút hành động (`aria-live="polite"` duy nhất cho phần giải thích).
- [ResultActions.tsx](file:///d:/SourceCode/Test/AI/Almost100/src/components/game/ResultActions.tsx) — `Chơi lại` (primary), `Thách bạn` (secondary), thông báo sao chép thành công và fallback sao chép thủ công.
- [ResultDetails.tsx](file:///d:/SourceCode/Test/AI/Almost100/src/components/game/ResultDetails.tsx) — Vùng chứa phân tích kỹ thuật mở rộng hoặc thẻ minh họa phóng đại.
- [ResultPanel.tsx](file:///d:/SourceCode/Test/AI/Almost100/src/components/game/ResultPanel.tsx) — Ghép nối hoàn chỉnh A–I, hoàn toàn độc lập trò chơi (không dùng `switch(gameId)`, không import controller của G01/G02/G03).
- [GameShell.tsx](file:///d:/SourceCode/Test/AI/Almost100/src/components/game/GameShell.tsx) — Bổ sung các slot tùy chọn `resultSummaryContent`, `resultDetailsContent`, `resultRecentContent` đồng thời giữ tương thích ngược với `resultExtraContent` và `extraPanelContent`.

---

## 3. Tích hợp Từng Trò chơi

1. **G01 — Vẽ vòng tròn:**
   - `ResultSummary`: `CircleResult` đưa lời khuyên chính (hướng lệch & vào/ra hoặc khe hở trội), chip `RMS <%>` + `Khe hở <đơn vị>` (nếu có) và chú giải nhỏ gọn lên trước nút hành động.
   - `ResultDetails`: `CircleDeviationDetail` (`<details>` đóng mặc định, mở bằng chuột/chạm/`Enter`/`Space`).
   - **Khắc phục chuỗi mâu thuẫn `−< 0,01 đơn vị`:** Thêm hàm thuần `formatMaxDeviationLabel()` trong [feedback.ts](file:///d:/SourceCode/Test/AI/Almost100/src/games/perfect-circle/feedback.ts), tách rõ hướng (`Lệch ra ngoài` / `Lõm vào trong`) khỏi độ lớn (`(< 0,01 đơn vị)`).
   - Trạng thái `100,00%`: hiển thị rõ `"Đúng tâm và khép kín tuyệt đối."`, không hiển thị hướng lệch.

2. **G02 — Tìm tâm:**
   - `ResultSummary`: `CenterResult` hiển thị gợi ý hướng sửa chỉ **từ điểm bạn chọn về phía tâm thật** qua hàm thuần `getFindCenterCorrectionHint(dx, dy)` (ví dụ `dx = +3, dy = +4` → `"Tâm thật nằm phía trên bên trái điểm bạn chọn."`), cùng lưới 2×2 nhỏ gọn (`Độ lệch`, `Bán kính`, `Theo chiều ngang`, `Theo chiều dọc`) và chú giải marker.
   - `ResultDetails`: `CenterZoomDetail` giữ nguyên khả năng hiển thị ngay khi `0 < rawError <= 15`, đặt bên dưới nút hành động để không đẩy `Chơi lại` ra ngoài viewport.
   - **Ngăn phần trăm cải thiện `> 100%`:** Trong `computeFindCenterRecordImprovement()` tại [rules.ts](file:///d:/SourceCode/Test/AI/Almost100/src/games/find-center/rules.ts), nếu `previousBest.normalizedError > 1` hoặc `normalizedGainPercent > 100`, tạm thời trả về `null` (không render dòng `record-improvement` gây hiểu nhầm). Quyết định này được ghi nhận để thiết kế ngữ nghĩa mới ở `P4-02.3`.
   - Trạng thái `100,00%`: `"Tâm thật trùng khớp tuyệt đối (bán kính <R> đơn vị)."`, không hiển thị hướng lệch.

3. **G03 — Đếm 10 giây:**
   - `ResultSummary`: `TimingDeviation` đặt trước nút hành động, gồm thời gian đo thực tế (`10,037 s`, `≈ 10,000 s`, `10,000 s`), nhãn tham chiếu `Mục tiêu 10,000 s` và huy hiệu có hướng độc lập màu (`▲ Sớm`, `▼ Muộn`, `★ Chính xác 10 giây.`).
   - `RecentAttempts`: giữ nguyên 3 lượt gần nhất và phát hiện xu hướng ở `resultRecentContent` (ẩn trong `PLAYING`).
   - Bảo toàn hoàn toàn `MIN_STOP_INTERVAL_MS = 150`, đo thời gian `performance.now()` và không tiết lộ thông tin ẩn khi đang chơi.

---

## 4. Xử lý `OBS-P4-07` (Chống bấm đúp Stop kích hoạt nhầm Retry)

- **Tái hiện ở baseline (`1366×768`):** `stopBox` nằm ở `y: 427,6..472,8`, `retryBox` nằm ở `y: 397,0..442,2` (`stopOverlapsRetry: true`). Lệnh `page.mouse.dblclick` tại tâm nút `Dừng` đưa trạng thái về **`READY`** ngay lập tức (`persistedCount: 1`).
- **Giải pháp bố cục (chính):**
  - **Desktop `1366×768`:** Đưa `ResultSummary` + `recordBlock` lên trên `ResultActions` đẩy `retryBox` xuống `y: 478,9..524,1` (**cách `stopBox` `+6,1 px`, `stopOverlapsRetry: false`**).
  - **Mobile `390×844`:** Đồng hồ `COMPLETED` thu gọn chuẩn `1:1` xuống `268×268 px`, đưa `retryBox` lên `y: 571,4..615,4` (**cách `stopBox` `y: 630,5..674,5` là `+15,1 px`, `stopOverlapsRetry: false`**).
- **Lớp bảo vệ hẹp (phòng thủ chiều sâu):** Trong [PerfectSecondGame.tsx](file:///d:/SourceCode/Test/AI/Almost100/src/app/vi/perfect-second/PerfectSecondGame.tsx), ghi nhận tọa độ `pointerdown` của lần `Dừng` chuyển `PLAYING -> COMPLETED`; chỉ chặn riêng sự kiện `click` có `event.detail >= 2` (nửa sau của double-click OS) rơi trúng `[data-testid="retry-btn"]` trong bán kính `48 px`. Mọi cú nhấp đơn chủ ý (`detail === 1` hoặc phím `detail === 0`) kích hoạt `Chơi lại` tức thì với **không có cooldown, không có timer và không khóa sự kiện toàn cục**.

---

## 5. Responsive & Khả năng Tiếp cận

- **Không giảm kích thước canvas khi đang chơi (`READY` / `PLAYING`):** Quy tắc thu gọn chỉ gắn vào `[data-game-state='COMPLETED']` (và `[data-timer-state='COMPLETED']`), giữ đúng tỷ lệ vuông `1:1`, sắc nét, không cắt xén nét vẽ hay marker.
- **Kết quả đo trên 7 viewport (`320×568`, `360×800`, `390×844`, `412×915`, `768×1024`, `1366×768`, `1920×1080`):**
  - **`errorBeforeActions`:** `0/21` → **`21/21`** (`100%`)
  - **`errorExplanationFullyVisible`:** `15/21` → **`21/21`** (`100%`, kể cả `320×568`)
  - **`retryFullyVisible`:** `21/21` → **`21/21`** (`100%`, `scrollDistanceForRetry = 0`)
  - **`horizontalOverflow`:** `0/21` → **`0/21`**
- **Vùng chạm:** Toàn bộ nút/link kết quả đạt `>= 44×44 CSS px`.
- **Aria-live:** Loại bỏ `aria-live` ở `ResultScore`, chỉ giữ duy nhất 1 vùng `aria-live="polite"` ở `ResultSummary` (cộng `role="status"` khi sao chép).
