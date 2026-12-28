# Báo cáo Nghiệm thu SPRINT 04 — Hoàn thành đủ 10 trò chơi & Ổn định hóa MVP

- **Dự án:** Almost100 (`almost100@0.2.0`)
- **Môi trường:** macOS ARM64, Node.js `v24.24.0` (NVM), `npm`, `zsh`
- **Kết quả phát hành cuối cùng (`docs/testing/sprint-04/exit-code.txt`):** **`0`** (100% PASS)
- **Trạng thái MVP:** Đủ **10/10** trò chơi theo `docs/Almost100-Phase-0-PRD.md`, ổn định toàn bộ hồi quy từ Sprint 02 & Sprint 03.

---

## 1. Khắc phục tồn đọng từ Sprint 02 & Sprint 03 (Gate A)

### 1.1 Loại bỏ giả định cứng 3/6/8 trò chơi
- Tập trung danh sách trò chơi đã phát hành tại `EXPECTED_RELEASED_GAMES` và `PRODUCTION_ROUTES` trong [routes.ts](file:///Users/rkhang7/Desktop/SourceCode/Test/AI/almost100/tests/e2e/helpers/routes.ts) cho đủ 10 trò chơi (`G01`–`G10`).
- Cập nhật `S02-HOME-01` ([sprint-02.spec.ts](file:///Users/rkhang7/Desktop/SourceCode/Test/AI/almost100/tests/e2e/sprint-02/sprint-02.spec.ts)) để kiểm tra chính xác số lượng thẻ, liên kết `/vi/...`, tiêu đề truy cập được (accessible heading) và không tràn ngang trên desktop/mobile.
- Cập nhật `WEB-E2E-05` ([website-home-navigation.spec.ts](file:///Users/rkhang7/Desktop/SourceCode/Test/AI/almost100/tests/e2e/website/website-home-navigation.spec.ts)), `STATIC-ROUTE-01`, `STATIC-ASSET-02`, `STATIC-A11Y-01` (nhận diện game route theo `EXPECTED_RELEASED_GAMES`), `STATIC-GAME-04` (điều hướng từ G03 sang G04 `/vi/split-in-half/`), `game-registry.test.mjs`, và `website-integration.test.mjs` (`WEB-01`, `WEB-02`, `WEB-06`, `WEB-18`).

### 1.2 Sửa triệt để hồi quy cảm ứng mobile G03 (`INT-08`, `FEEDBACK-21..28`)
Qua ghi nhận timeline sự kiện thực tế trên `mobile-chromium` bằng CDP:
- **Nguyên nhân gốc `INT-08`:** Khi chạm `active-action-btn` (`Dừng`) chuyển `PLAYING → COMPLETED`, React gắn `retry-btn` tại đúng tọa độ đó. Sự kiện `mousedown` tổng hợp đi kèm cú chạm `Dừng` vẫn cấp focus vào `retry-btn`, khiến phím `Space` ngay sau đó bấm nhầm `Chơi lại` (`COMPLETED → READY`), rồi phím `Enter` kế tiếp khởi động lượt mới (`READY → PLAYING`).
- **Nguyên nhân gốc `FEEDBACK-21..28`:** Cú chạm thứ nhất (`Dừng`) phát sinh `click` tổng hợp (`detail: 2`) làm tiêu thụ sớm `stopGesture.consumed = true`, nên cú chạm dồn thứ hai trên `retry-btn` (`detail: 3`) bị bỏ qua và kích hoạt `Chơi lại` (`COMPLETED → READY`).
- **Khắc phục trong [PerfectSecondGame.tsx](file:///Users/rkhang7/Desktop/SourceCode/Test/AI/almost100/src/app/vi/perfect-second/PerfectSecondGame.tsx):**
  - Chặn `mousedown` tổng hợp khi `suppressTrailingDocumentClickRef` đang bật để không cướp focus sang `retry-btn`.
  - Tách riêng `trailingClickPending` (tiêu thụ `click` tổng hợp của chính cú chạm `Dừng`, bỏ qua `event.detail === 0` để không chặn phím `Enter`/`Space` chủ đích) và `consumed` (chặn double-tap burst thực sự tại cùng tọa độ trong `300 ms`).
  - Bảo toàn trọn vẹn guard `150 ms` ban đầu, thời điểm bắt đầu gốc, Retry chủ đích tức thì, không nhân đôi kết quả/lịch sử.
  - Cập nhật helper [helpers.ts](file:///Users/rkhang7/Desktop/SourceCode/Test/AI/almost100/tests/e2e/perfect-second/helpers.ts) (`playTimedRound` / `playSubMsTimedRound`) tiến đồng hồ giả lập thêm `350 ms` sau khi đã hoàn tất và xác nhận `COMPLETED` để mô phỏng khoảng dừng tự nhiên khi đọc kết quả trước thao tác Retry chủ đích ở các bài test đa lượt.
  - **Xác nhận:** Cả `INT-08` và `FEEDBACK-21..28` đạt **5/5 lượt liên tiếp PASS** trên `mobile-chromium` (`10/10`, 20,1s).

### 1.3 Hoàn thành S02-03, S02-04, S02-06
- **S02-03 (`G05 Vẽ đường thẳng`):** Bổ sung test E2E [gate-a-regressions.spec.ts](file:///Users/rkhang7/Desktop/SourceCode/Test/AI/almost100/tests/e2e/sprint-04/gate-a-regressions.spec.ts) vẽ nét hợp lệ từ tâm vùng A đến B đọc trực tiếp từ pixel Canvas trên cả desktop (chuột) và mobile (touch CDP), kiểm chứng hoàn thành, điểm, bật/tắt đường tham chiếu, kỷ lục, lịch sử gần nhất, so sánh lượt trước và Retry.
- **S02-04 (Đồng bộ hiển thị kết quả G04–G08):** Tạo component dùng chung [RecentAttemptsList.tsx](file:///Users/rkhang7/Desktop/SourceCode/Test/AI/almost100/src/components/game/RecentAttemptsList.tsx) và helper thuần [attemptComparison.ts](file:///Users/rkhang7/Desktop/SourceCode/Test/AI/almost100/src/lib/attemptComparison.ts). Tích hợp đầy đủ so sánh lượt liền trước tương thích, tối đa 3 lượt hợp lệ gần nhất, chi tiết vượt kỷ lục, định dạng sai số dương nhỏ (`< 0,01%` cho G04, `< 0,1` cho G05, `< 0,1 ms` cho G07), sao chép kết quả và thẻ PNG cho G04, G05, G06, G07, G08, G09, G10.
- **S02-06 (`G02 Tìm tâm` thử thách bạn bè):** Kiểm thử với `seed` sinh động thực tế từ lượt chơi thường (không chỉ URL hardcode), xác nhận URL công khai qua `buildFindCenterChallengeUrl`, giữ nguyên hình học/điểm khi mở lại, refresh, retry và cô lập hoàn toàn `localStorage` thường.

### 1.4 An toàn timeout G07 (`InvisibleBallController`)
- Sửa [InvisibleBallController.ts](file:///Users/rkhang7/Desktop/SourceCode/Test/AI/almost100/src/games/invisible-ball/InvisibleBallController.ts) để kiểm tra `ts >= timeoutAtMs` **ngay trong `handleInputTrigger`** (trước khi chấp nhận hoàn thành), đồng bộ với kiểm tra trong vòng lặp rAF.
- Bổ sung guard `suppressTrailingDocumentClickRef` trong [InvisibleBallGame.tsx](file:///Users/rkhang7/Desktop/SourceCode/Test/AI/almost100/src/app/vi/invisible-ball/InvisibleBallGame.tsx) ngăn `click` tổng hợp trên mobile touch sau khi `Dừng bóng` vô tình bấm `Chơi lại`.
- Kiểm thử đơn vị tại [invisible-ball-timeout.test.mjs](file:///Users/rkhang7/Desktop/SourceCode/Test/AI/almost100/tests/invisible-ball-timeout.test.mjs): trước timeout 1 ms (PASS hoàn thành), đúng tại timeout, sau timeout 1 ms, timeout trước rAF tiếp theo, rAF bị trễ, không lưu trùng và không ghi lịch sử sau timeout.

---

## 2. Xác minh Gameplay G07 & G08 trên trình duyệt

Đã bổ sung bộ test E2E tại [gate-a-regressions.spec.ts](file:///Users/rkhang7/Desktop/SourceCode/Test/AI/almost100/tests/e2e/sprint-04/gate-a-regressions.spec.ts) (PASS cả desktop & mobile):
- **G07 Quả bóng vô hình:** Bắt đầu, chuyển động nhìn thấy, khuất sau màn che, hủy khi nhấn sớm, hủy khi ẩn tab (`visibilitychange`), hủy khi hết timeout, hoàn thành hợp lệ bằng đồng hồ xác định, phát lại mô phỏng (không tạo bản ghi trùng), ẩn/hiện đường bóng, lịch sử gần nhất và so sánh lượt trước.
- **G08 Đổ đầy chính xác:** Nhấn giữ/thả chuột, chạm, bàn phím (`Space`), `pointercancel`, tự hoàn tất ở dung tích tối đa `100%` (`10.000 ms`), đổ thiếu/đổ dư, đủ 4 biên dạng bình (`cylinder`, `wide-mouth`, `narrow-neck`, `hourglass` — minh họa tại `g08-four-vessels.png`), Retry, không lưu trùng, lịch sử 3 lượt gần nhất và so sánh lượt trước.

---

## 3. Triển khai G09 — Pha màu (`src/games/color-match/`, `/vi/color-match/`)

- **Luật & giao diện:** Hai ô màu sRGB phẳng kích thước bằng nhau (không gradient, không opacity, không filter làm lệch màu), 3 thanh trượt RGB nguyên `0–255` hỗ trợ chuột/chạm/bàn phím, nhãn tiếng Việt truy cập được, nút xác nhận `Xác nhận màu` và Retry tức thì.
- **Chống lộ đáp án:** Không hiển thị mã HEX/RGB mục tiêu, không gợi ý ẩn trong DOM/aria/tooltip khi `PLAYING`, không snap, không dung sai điểm tuyệt đối.
- **Màn kết quả:** Hiện mã HEX & RGB của cả màu mẫu và màu đã chọn (tự chọn màu chữ tương phản cao theo độ chói WCAG cho cả màu sáng và tối), chênh lệch và hướng chỉnh từng kênh (`"Tăng đỏ X đơn vị."`, `"Giảm xanh lá X đơn vị."`, `"Kênh xanh dương đã chính xác."`), thông điệp khớp tuyệt đối (`"Màu sắc trùng khớp tuyệt đối!"` không kèm lời khuyên chỉnh sửa), tuyên bố ngắn gọn rằng đây là thử thách khớp mã màu RGB, không phải bài kiểm tra thị giác y khoa.
- **Thẻ PNG & chia sẻ:** Minh họa trực tiếp cặp ô màu mẫu/chọn sau khi hoàn thành trên thẻ 1080×1080.

---

## 4. Triển khai G10 — Ghi nhớ kích thước (`src/games/same-size/`, `/vi/same-size/`)

- **Pha nội bộ:** `READY` → `MEMORIZING` (`2.000 ms` theo đồng hồ đơn điệu, không đếm frame) → `ADJUSTING` → `COMPLETED` / `CANCELLED`.
- **Chống lộ đáp án & an toàn:**
  - Khi `MEMORIZING`: chỉ hiển thị hình tròn mẫu, không hiện bán kính số, không cho chỉnh, không hiện hình điều chỉnh.
  - Khi `ADJUSTING`: gỡ bỏ hoàn toàn hình tròn mẫu (không viền mờ, không rò rỉ trong DOM/aria/tooltip). Hỗ trợ thanh trượt, phím mũi tên `±1`, `Shift + mũi tên` `±10`, `Enter` xác nhận.
  - Tự hủy an toàn khi tab bị ẩn (`TAB_HIDDEN`) hoặc thay đổi kích thước khung vẽ (`ResizeObserver`, bỏ qua thông báo khởi tạo ban đầu để không hủy nhầm), dọn sạch timer/observer khi hủy, Retry và unmount.
- **Màn kết quả:** Chồng hình tròn bạn chọn (nét liền cam) với hình tròn mẫu gốc (nét đứt tím), nút bật/tắt vòng tham chiếu, mô tả văn bản dễ hiểu về độ lệch và hướng lớn/nhỏ hơn.

---

## 5. Xác minh Toán học

| Trò chơi | Công thức chuẩn (PRD) | Mẫu kiểm chứng thực tế | Kết quả |
| --- | --- | --- | --- |
| G09 Pha màu | `E = √(dR² + dG² + dB²)`, `S = 255√3` | Đen vs trắng → `0,00%`; trùng RGB → `100,00%`; lệch 1 kênh `1` → `< 100%`; lệch 2 kênh `1` → `99,68%`; từ chối `NaN`/`Infinity`/số lẻ/ngoài `[0,255]` | **PASS** ([color-match-rules.test.mjs](file:///Users/rkhang7/Desktop/SourceCode/Test/AI/almost100/tests/color-match-rules.test.mjs)) |
| G10 Ghi nhớ kích thước | `E = |selectedRadius − targetRadius|`, `S = targetRadius` | `200` vs `200` → `100,00%`; `200` vs `210` → `95,00%`; `200` vs `201` → `99,50%`; `80` vs `400` → `0,00%`; biên `1999 ms` vs `2000 ms` | **PASS** ([same-size-rules.test.mjs](file:///Users/rkhang7/Desktop/SourceCode/Test/AI/almost100/tests/same-size-rules.test.mjs)) |
| G07 Quả bóng vô hình | `E = |actualHiddenMs − targetHiddenMs|`, `S = targetHiddenMs` | `T = 2000`, `actual = 1900` → `95,00%`; kiểm tra trước/đúng/sau timeout | **PASS** ([invisible-ball-timeout.test.mjs](file:///Users/rkhang7/Desktop/SourceCode/Test/AI/almost100/tests/invisible-ball-timeout.test.mjs)) |

---

## 6. Trạng thái từng trò chơi & Danh sách 15 static routes (`out/`)

| Mã | Trò chơi | Route | Trạng thái |
| --- | --- | --- | --- |
| G01 | Vẽ vòng tròn | `/vi/perfect-circle/` | Đã triển khai & Kiểm thử PASS |
| G02 | Tìm tâm | `/vi/find-center/` | Đã triển khai & Kiểm thử PASS (kèm thử thách bạn bè `S02-06`) |
| G03 | Đếm 10 giây | `/vi/perfect-second/` | Đã triển khai & Kiểm thử PASS (đã sửa hồi quy mobile `INT-08`, `FEEDBACK-21..28`) |
| G04 | Chia đôi hình | `/vi/split-in-half/` | Đã triển khai & Kiểm thử PASS (đủ kết quả/lịch sử/so sánh/PNG) |
| G05 | Vẽ đường thẳng | `/vi/perfect-line/` | Đã triển khai & Kiểm thử PASS (`S02-03` vẽ nét hợp lệ desktop & mobile) |
| G06 | Ước lượng góc | `/vi/perfect-angle/` | Đã triển khai & Kiểm thử PASS (đủ kết quả/lịch sử/so sánh/PNG) |
| G07 | Quả bóng vô hình | `/vi/invisible-ball/` | Đã triển khai & Kiểm thử PASS (đã bổ sung an toàn timeout & E2E) |
| G08 | Đổ đầy chính xác | `/vi/perfect-fill/` | Đã triển khai & Kiểm thử PASS (4 bình & E2E) |
| G09 | Pha màu | `/vi/color-match/` | **Mới Sprint 04** — Đã triển khai & Kiểm thử PASS |
| G10 | Ghi nhớ kích thước | `/vi/same-size/` | **Mới Sprint 04** — Đã triển khai & Kiểm thử PASS |

Các route hệ thống khác đã xuất tĩnh: `/`, `/_not-found`, `/vi/about/`, `/vi/best/` (tổng **15** static pages trong Next.js build).

---

## 7. Toàn vẹn điểm số, lưu trữ & Tích hợp 10 trò chơi

- Giữ nguyên schema lưu trữ `almost100.playful.v2` và toàn bộ công thức G01–G08.
- Mở rộng lưới trang chủ sang bố cục **2 × 5** cân đối trên desktop (`>= 1180px`, không để lẻ 1 thẻ cuối), **5 × 2** trên tablet, **10 × 1** trên mobile.
- Bổ sung minh họa SVG gốc riêng cho G07, G08, G09, G10 tại [GameMascot.tsx](file:///Users/rkhang7/Desktop/SourceCode/Test/AI/almost100/src/components/site/GameMascot.tsx).
- Cập nhật mô tả SEO trang chủ ([page.tsx](file:///Users/rkhang7/Desktop/SourceCode/Test/AI/almost100/src/app/page.tsx)), trang Giới thiệu 10 trò ([about/page.tsx](file:///Users/rkhang7/Desktop/SourceCode/Test/AI/almost100/src/app/vi/about/page.tsx)), minh họa thẻ PNG cho cả 10 trò ([resultCardCanvas.ts](file:///Users/rkhang7/Desktop/SourceCode/Test/AI/almost100/src/lib/resultCardCanvas.ts)), và kiểm tra tải lười (`audit-static.mjs`) trên cả 10 route trò chơi.

---

## 8. Bằng chứng ảnh chụp (`docs/screenshots/sprint-04/` — 18 ảnh PNG)

- Trang chủ 10 trò chơi: `home-10games-desktop.png`, `home-10games-mobile.png`
- Kỷ lục cá nhân 10 trò: `records-10games.png`
- G05: `g05-completed-result.png`
- G07: `g07-visible-motion.png`, `g07-hidden-motion.png`, `g07-completed-result.png`
- G08: `g08-four-vessels.png` (4 bình riêng biệt ở cùng mức 48% thể tích), `g08-completed-result.png`
- G09: `g09-gameplay.png`, `g09-normal-result.png`, `g09-exact-match.png`, `g09-achievement-card.png`
- G10: `g10-memorizing.png`, `g10-adjusting.png`, `g10-completed-overlay.png`, `g10-resize-cancelled.png`, `g10-achievement-card.png`

---

## 9. Các tệp chính đã tạo mới & chỉnh sửa

### Tạo mới
- `src/games/color-match/` (`definition.ts`, `challenge.ts`, `rules.ts`, `feedback.ts`, `ColorMatchController.ts`, `index.ts`)
- `src/app/vi/color-match/` (`page.tsx`, `ColorMatchGame.tsx`, `ColorMatchGame.module.css`)
- `src/games/same-size/` (`definition.ts`, `challenge.ts`, `rules.ts`, `feedback.ts`, `renderer.ts`, `SameSizeController.ts`, `index.ts`)
- `src/app/vi/same-size/` (`page.tsx`, `SameSizeGame.tsx`, `SameSizeGame.module.css`)
- `src/components/game/RecentAttemptsList.tsx`
- `src/lib/attemptComparison.ts`
- `tests/invisible-ball-timeout.test.mjs`, `tests/color-match-rules.test.mjs`, `tests/same-size-rules.test.mjs`
- `tests/e2e/sprint-04/gate-a-regressions.spec.ts`, `tests/e2e/sprint-04/g09-g10-ten-games.spec.ts`
- `docs/testing/sprint-04/gate-a.log`, `docs/testing/sprint-04/check-release.log`, `docs/testing/sprint-04/exit-code.txt`
- `docs/screenshots/sprint-04/` (18 ảnh PNG)

### Chỉnh sửa chính
- `src/app/vi/perfect-second/PerfectSecondGame.tsx`
- `src/games/invisible-ball/InvisibleBallController.ts`, `src/app/vi/invisible-ball/InvisibleBallGame.tsx`
- `src/app/vi/split-in-half/SplitInHalfGame.tsx`, `src/games/split-in-half/feedback.ts`
- `src/app/vi/perfect-line/PerfectLineGame.tsx`, `src/app/vi/perfect-angle/PerfectAngleGame.tsx`, `src/app/vi/perfect-fill/PerfectFillGame.tsx`
- `src/components/game/GameShell.module.css`, `src/components/game/index.ts`
- `src/games/registry.ts`, `src/components/site/GameMascot.tsx`, `src/components/site/SiteNavigation.module.css`
- `src/app/page.tsx`, `src/app/vi/about/page.tsx`, `src/lib/resultCardCanvas.ts`
- `scripts/audit-static.mjs`
- `tests/game-registry.test.mjs`, `tests/website-integration.test.mjs`
- `tests/e2e/helpers/routes.ts`, `tests/e2e/perfect-second/helpers.ts`, `tests/e2e/sprint-02/sprint-02.spec.ts`, `tests/e2e/interaction/perfect-second-input-safety.spec.ts`, `tests/e2e/result-feedback/feedback-comparisons.spec.ts`, `tests/e2e/perfect-second/perfect-second-history-storage.spec.ts`, `tests/e2e/responsive-ui.spec.ts`, `tests/e2e/website/website-home-navigation.spec.ts`
- `tests/static/routes.spec.ts`, `tests/static/assets.spec.ts`, `tests/static/accessibility-responsive.spec.ts`, `tests/static/gameplay.spec.ts`

---

## 10. Kết quả kiểm thử đầy đủ (`npm run check:release`)

| Hạng mục | Kết quả |
| --- | --- |
| Focused G03 mobile 5× (`INT-08`, `FEEDBACK-21..28`) | **10/10 PASS** (20,1s) |
| Unit tests (`npm run test`, Node `v24.24.0`) | **839/839 PASS** (`0` fail, `0` skipped) |
| Production build (`npm run build`) | **15/15 static pages** xuất sạch |
| TypeScript (`npm run typecheck`) | **0 lỗi** |
| Development E2E (`npm run test:e2e`) | **490/490 PASS** (`15,8m`, `0` fail) |
| Static production E2E (`npm run test:static`) | **46/46 PASS** (`1,0m`, `0` fail) |
| Static audit (`npm run audit:static`) | `112` files, `1.847.540 B` raw (`572.831 B` gzip), `10` home req, median FCP `32 ms`, **`0` eager game chunks**, **`0` controller hits** |
| **Exit code thực tế (`docs/testing/sprint-04/exit-code.txt`)** | **`0`** |

---

## 11. Hạn chế còn lại & Sẵn sàng cho Sprint 05

- Kiểm thử tự động thực hiện trên Playwright Chromium headless (desktop & mobile emulation), chưa thay thế thử nghiệm trên thiết bị vật lý iOS Safari / Android Chrome.
- Do môi trường chưa có URL công khai, tính năng liên kết chia sẻ vẫn tự động ẩn `localhost` / `127.0.0.1` theo đúng quy tắc bảo mật S01-03.
- Chưa triển khai quảng cáo, xác thực tài khoản, backend, analytics, bảng xếp hạng toàn cầu hay deploy (đúng phạm vi Sprint 04).
- Dự án đã hoàn thành trọn vẹn MVP 10 trò chơi với `check:release` exit code **`0`** và **sẵn sàng cho Sprint 05**.
