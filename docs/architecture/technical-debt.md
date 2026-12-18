# Sổ theo dõi Nợ Kỹ thuật & Lỗi tồn đọng — Almost100 (AUD-14)

- **Dự án:** Almost100 (`almost100@0.2.0`)
- **Giai đoạn:** Phase 2 — Project Initialization (Task `P2-05`)
- **Ngày cập nhật:** 2026-12-18
- **Nguyên tắc:** Mọi mục đều được đối chiếu trực tiếp với mã nguồn hiện hành tại thời điểm `P2-05`. Các lỗi đã đóng ở các task trước (`BUG-02`, `BUG-05`, `BUG-06`, `TD-02`, `TD-03`) không bị mở lại.

---

## 1. Tóm tắt Trạng thái Các mục Nợ Kỹ thuật Trước đó & Phát hiện Mới

| ID | Tiêu đề | Mức độ | Trạng thái | Giai đoạn mục tiêu | Chặn Phase 3? |
|---|---|---|---|---|---|
| `BUG-01` | Xác minh chuyển tab trình duyệt thật (`document.hidden`) | Medium | Partially Resolved / Open Verification | Phase 3 | Không (Non-blocking) |
| `BUG-03` | Schema `localStorage`, thiếu `rawError` & so sánh kỷ lục | High | Open | Phase 3 | Không (Non-blocking để bắt đầu Phase 3; **Bắt buộc** giải quyết trong Phase 3) |
| `BUG-04` | Chênh lệch tính năng gameplay G01–G03 so với PRD | Medium | Open | Phase 3 / Phase 4 | Không (Non-blocking) |
| `TD-05` | Trùng lặp helper kiểm thử & danh sách route E2E | Low | Open | Phase 3 | Không (Non-blocking) |
| `TD-06` | Lệnh Playwright `webServer` gắn cứng `npm.exe` cho Windows | Medium | Open | Phase 3 | Không (Non-blocking cho local Win11; **Bắt buộc** trước CI Linux) |
| `TD-07` | Cảnh báo Node `[MODULE_TYPELESS_PACKAGE_JSON]` khi chạy unit test | Low | Open | Phase 3 | Không (Non-blocking) |
| `TD-08` | Trùng lặp logic tính điểm giữa `src/lib/score.ts` và `prototype.html` | High | Open | Phase 3 | Không (Non-blocking để bắt đầu; **Bắt buộc** hợp nhất trong Phase 3) |
| `TD-09` | Kiểm tra nhất quán `activePointerId` trong pointer events G01 | Medium | Open | Phase 3 | Không (Non-blocking) |
| `TD-10` | Kiến trúc nguyên khối `prototype.html` & trùng lặp CSS/Mascot | High | Open (Mới) | Phase 3 | Không (Là mục tiêu chính của Phase 3) |
| `TD-11` | Tái tạo DOM toàn phần & vẽ lại canvas mọi `pointermove` | Medium | Open (Mới) | Phase 3 | Không (Non-blocking) |
| `TD-12` | Hạn chế Accessibility trên `<canvas>` & nhất quán ngữ nghĩa `Brand` | Medium | Open (Mới) | Phase 3 / Phase 4 | Không (Non-blocking) |
| `TD-13` | Điều hướng query-string thiếu URL riêng & metadata SEO | High | Open (Mới) | Phase 3 / Phase 4 | Không (Non-blocking cho local; **Bắt buộc** trước khi public) |
| `TD-14` | Độ trễ cố định (`waitForTimeout`) và test phụ thuộc thời gian thực | Low | Open (Mới) | Phase 3 | Không (Non-blocking) |

---

## 2. Chi tiết Sổ Nợ Kỹ thuật (Technical Debt Register)

### `BUG-01` — Xác minh chuyển tab trình duyệt thật (`document.hidden`)
- **ID:** `BUG-01`
- **Title:** Xác minh chuyển tab trình duyệt thật (`document.hidden`) chưa thể thực thi tự động
- **Category:** Testing / Environment Limitation (State Management Verification)
- **Description:** Lỗi chuyển hướng về `./` khi `visibilitychange` trước đây đã được sửa trong `P2-04.1` (chuyển sang `cancelRound(CANCEL_REASON.TAB_HIDDEN)` giữ nguyên trang game). Tuy nhiên, cả headless Chromium lẫn headed Chromium tự động hóa bằng `secondTab.bringToFront()` trên Windows 11 đều không kích hoạt `document.hidden = true`. Vì vậy, hành vi khi chuyển tab thật trên trình duyệt người dùng cuối chưa được xác nhận bằng thực nghiệm tự động.
- **Evidence:** Chạy `tests/manual/real-tab-switch.mjs` trong `P2-04.1` ghi nhận `{ "hidden": false, "visibilityState": "visible" }` (exit code 2); bộ E2E hiện dùng `simulateVisibilityHidden()` trong `tests/e2e/helpers/gameplay.ts` để mô phỏng sự kiện.
- **Affected file and relevant line:** [public/prototype.html](file:///d:/SourceCode/Test/AI/Almost100/public/prototype.html#L217), [tests/manual/real-tab-switch.mjs](file:///d:/SourceCode/Test/AI/Almost100/tests/manual/real-tab-switch.mjs#L15-L45), [tests/e2e/helpers/gameplay.ts](file:///d:/SourceCode/Test/AI/Almost100/tests/e2e/helpers/gameplay.ts#L66-L95)
- **Severity:** Medium
- **Impact:** Có rủi ro nhỏ về khác biệt hành vi `visibilitychange` trên trình duyệt thực tế (Chrome/Edge Windows, Safari iOS, Chrome Android) nếu chưa kiểm tra thủ công.
- **Recommendation:** Thực hiện checklist kiểm thử thủ công trên Chrome/Edge thật và thiết bị di động thật trước khi phát hành công khai; giữ `simulateVisibilityHidden()` cho kiểm thử hồi quy tự động.
- **Target phase:** Phase 3 (khi đưa listener vào `GameEngine`) / trước bản Public
- **Blocking or non-blocking:** Non-blocking
- **Status:** Partially Resolved (Code fixed in `P2-04.1`; Real browser verification Open / `NOT VERIFIED`)

---

### `BUG-03` — Schema `localStorage`, thiếu `rawError` và so sánh kỷ lục chưa chuẩn
- **ID:** `BUG-03`
- **Title:** Lưu trữ `almost100.playful.v1` thiếu metadata, không giới hạn lịch sử, thiếu validate bản ghi và không lưu `rawError`
- **Category:** Data Persistence / Score Integrity
- **Description:** `prototype.html` chỉ lưu mảng `{ g, n }` vào `localStorage` mà không kiểm tra cấu trúc mảng/kiểu phần tử khi đọc, không giới hạn 20 lượt/game, không lưu `rawError`/`rulesVersion`/`inputType`/`unit`/`seed`/`playedAt`, không có nút xóa dữ liệu, dùng `Math.max(...h.map(a => a.n))` có nguy cơ tràn call stack khi mảng rất lớn, và không phân biệt được hai lượt cùng có điểm lưu `99.99` nhưng `rawError` khác nhau.
- **Evidence:** Kiểm tra mã nguồn `prototype.html` dòng 130, 170, 199.
- **Affected file and relevant line:** [public/prototype.html](file:///d:/SourceCode/Test/AI/Almost100/public/prototype.html#L130), [L170](file:///d:/SourceCode/Test/AI/Almost100/public/prototype.html#L170), [L199](file:///d:/SourceCode/Test/AI/Almost100/public/prototype.html#L199)
- **Severity:** High
- **Impact:** Không thể so sánh kỷ lục chính xác ở vùng `99,99%`, không tương thích khi thêm game mới hoặc thay đổi luật (`rulesVersion`), và dữ liệu hỏng trong `localStorage` có thể gây lỗi runtime trong `render()`.
- **Recommendation:** Triển khai `StorageAdapter` ở Phase 3 với schema mới có `rawError`, giới hạn 20 lượt gần nhất, lưu Personal Best riêng, hỗ trợ xóa lịch sử, fallback in-memory, và di trú an toàn dữ liệu `almost100.playful.v1` (gán `rawError: null`, không tự bịa sai số).
- **Target phase:** Phase 3
- **Blocking or non-blocking:** Non-blocking để bắt đầu Phase 3; Bắt buộc hoàn thành trong Phase 3
- **Status:** Open

---

### `BUG-04` — Chênh lệch tính năng Gameplay G01–G03 so với PRD
- **ID:** `BUG-04`
- **Title:** Một số quy tắc và tính năng phụ trợ của G01, G02, G03 chưa khớp hoàn toàn đặc tả PRD Phase 0
- **Category:** Gameplay / Functional Completeness
- **Description:** Đối chiếu [docs/Almost100-Phase-0-PRD.md](file:///d:/SourceCode/Test/AI/Almost100/docs/Almost100-Phase-0-PRD.md#L66-L87) với [public/prototype.html](file:///d:/SourceCode/Test/AI/Almost100/public/prototype.html):
  - **G01:** Dùng hệ tọa độ `900×900` (`r ∈ [162, 378]`) thay vì chuẩn `1.000×1.000` (`R ∈ [180, 420]`); góc hợp lệ `[6, 6.56]` rad (`~343.8°–375.9°`) và `total <= 7.2` rad (`~412.5°`) hơi lệch so với `345–375°` và `≤ 410°`; chưa từ chối nét đi qua tâm O ngoài bước nhảy góc `> π/6`; chưa kiểm tra `E = 0` bằng `x² + y² = R²` tránh căn bậc hai; chưa tô đậm đoạn lệch nhiều nhất và chưa có nút ẩn lớp giải thích.
  - **G02:** Bán kính cố định `310` (trên 900) thay vì ngẫu nhiên `200–350` (trên 1.000); chấm ngay khi `pointerdown` thay vì kéo ngắm rồi thả; thiếu điều khiển phím mũi tên + `Enter` và chưa tách kỷ lục dùng phím; chưa vẽ đoạn nối hai điểm và chưa cho ẩn lớp giải thích.
  - **G03:** Chưa hiển thị 3 lượt gần nhất; chưa hỗ trợ phím tắt bắt đầu/dừng kèm chặn `event.repeat`; chưa hủy khi đổi thiết bị nhập.
- **Evidence:** Kiểm tra mã nguồn `prototype.html` dòng 135, 187, 192, 195–197, 207–215 và đối chiếu PRD mục 5.
- **Affected file and relevant line:** [public/prototype.html](file:///d:/SourceCode/Test/AI/Almost100/public/prototype.html#L135), [L187](file:///d:/SourceCode/Test/AI/Almost100/public/prototype.html#L187), [L192](file:///d:/SourceCode/Test/AI/Almost100/public/prototype.html#L192), [L195-L197](file:///d:/SourceCode/Test/AI/Almost100/public/prototype.html#L195-L197), [L207-L215](file:///d:/SourceCode/Test/AI/Almost100/public/prototype.html#L207-L215)
- **Severity:** Medium
- **Impact:** Trải nghiệm bàn phím (accessibility) ở G02/G03 bị thiếu và các giá trị tham số hình học chưa đồng bộ với chuẩn `1.000×1.000` để tái sử dụng cho G04–G10.
- **Recommendation:** Chuẩn hóa từng game thành module riêng trong `src/games/` ở Phase 3/Phase 4, hoàn thiện hệ tọa độ `1.000×1.000`, phím điều khiển và phản hồi trực quan theo PRD.
- **Target phase:** Phase 3 (lõi & bàn phím G02/G03) & Phase 4 (tinh chỉnh phản hồi & G04–G10)
- **Blocking or non-blocking:** Non-blocking
- **Status:** Open

---

### `TD-05` — Trùng lặp helper kiểm thử và cấu hình danh sách route E2E
- **ID:** `TD-05`
- **Title:** Danh sách `routes` và hàm chụp ảnh bằng chứng bị trùng lặp giữa nhiều tệp test E2E
- **Category:** Testing Quality / Maintainability
- **Description:** Mảng `routes` (6 route: `/`, `view=0|1|2|best|rank`) được khai báo giống hệt nhau ở cả `responsive.spec.ts` và `runtime.spec.ts`. Đồng thời logic tạo thư mục và chụp screenshot (`saveEvidenceScreenshot`, `saveP2041Screenshot`, `saveP2042Screenshot`, `saveP2043Screenshot`) lặp lại tại 3 tệp khác nhau.
- **Evidence:** Đọc mã nguồn `tests/e2e/responsive.spec.ts:11-58`, `tests/e2e/runtime.spec.ts:9-56`, `tests/e2e/helpers/gameplay.ts:34-64`, `tests/e2e/gameplay/precision.spec.ts:17-31`, `tests/e2e/helpers/responsive.ts:89-102`.
- **Affected file and relevant line:** [tests/e2e/responsive.spec.ts](file:///d:/SourceCode/Test/AI/Almost100/tests/e2e/responsive.spec.ts#L11-L58), [tests/e2e/runtime.spec.ts](file:///d:/SourceCode/Test/AI/Almost100/tests/e2e/runtime.spec.ts#L9-L56), [tests/e2e/helpers/gameplay.ts](file:///d:/SourceCode/Test/AI/Almost100/tests/e2e/helpers/gameplay.ts#L34-L64), [tests/e2e/gameplay/precision.spec.ts](file:///d:/SourceCode/Test/AI/Almost100/tests/e2e/gameplay/precision.spec.ts#L17-L31)
- **Severity:** Low
- **Impact:** Khi thay đổi URL từ `prototype.html?view=...` sang route riêng (`/vi/perfect-circle/`) ở Phase 3, phải sửa nhiều bản sao của `routes` và helper.
- **Recommendation:** Gom `routes` và một hàm `saveScreenshot(page, dir, fileName, opts)` dùng chung vào `tests/e2e/helpers/` trong Phase 3.
- **Target phase:** Phase 3
- **Blocking or non-blocking:** Non-blocking
- **Status:** Open

---

### `TD-06` — Lệnh Playwright `webServer` gắn cứng `npm.exe` (Không tương thích Linux / CI)
- **ID:** `TD-06`
- **Title:** `playwright.config.ts` chỉ định trực tiếp `npm.exe`, không chạy được trên Linux/macOS/GitHub Actions Ubuntu
- **Category:** Portability / CI-CD Readiness
- **Description:** `webServer.command` dùng `'npm.exe run dev -- --hostname 127.0.0.1 --port 3100'` để thích ứng với Author Software NVM trên Windows 11. Tên thực thi `.exe` không tồn tại trên Linux/macOS. Ngoài ra `webServer` dùng `next dev` thay vì phục vụ thư mục static export `out/` như môi trường production thực tế.
- **Evidence:** Đọc trực tiếp `playwright.config.ts` dòng 40.
- **Affected file and relevant line:** [playwright.config.ts](file:///d:/SourceCode/Test/AI/Almost100/playwright.config.ts#L39-L44)
- **Severity:** Medium
- **Impact:** Chạy E2E trên GitHub Actions (`ubuntu-latest`) hoặc máy Linux/macOS sẽ thất bại ngay khi khởi động `webServer` nếu không cấu hình theo hệ điều hành.
- **Recommendation:** Sử dụng biểu thức kiểm tra `process.platform === 'win32' ? 'npm.exe' : 'npm'` (hoặc biến môi trường / gọi trực tiếp `node ./node_modules/next/dist/bin/next ...`), và cân nhắc bổ sung profile test trên static build `out/`.
- **Target phase:** Phase 3 (trước khi thiết lập CI Linux)
- **Blocking or non-blocking:** Non-blocking trên Windows 11 local; Blocking cho CI Linux
- **Status:** Open

---

### `TD-07` — Cảnh báo Node.js `[MODULE_TYPELESS_PACKAGE_JSON]`
- **ID:** `TD-07`
- **Title:** Node.js phát sinh cảnh báo `MODULE_TYPELESS_PACKAGE_JSON` khi nạp `src/lib/score.ts` trong unit test
- **Category:** Tooling / Module Configuration
- **Description:** `package.json` không khai báo `"type": "module"`, nên khi `tests/score.test.mjs` import `../src/lib/score.ts`, Node 24 phải tự phát hiện cú pháp ESM và reparse file, sinh cảnh báo stderr `[MODULE_TYPELESS_PACKAGE_JSON]`.
- **Evidence:** Quan sát trực tiếp trong output `npm.exe run check` tại `P2-05`.
- **Affected file and relevant line:** [package.json](file:///d:/SourceCode/Test/AI/Almost100/package.json#L1), [tests/score.test.mjs](file:///d:/SourceCode/Test/AI/Almost100/tests/score.test.mjs#L3), [src/lib/score.ts](file:///d:/SourceCode/Test/AI/Almost100/src/lib/score.ts#L1-L7)
- **Severity:** Low
- **Impact:** Gây nhiễu log test và chi phí reparse nhỏ mỗi lần chạy Node test; có thể che lấp các cảnh báo quan trọng khác.
- **Recommendation:** Xem xét chuẩn hóa cấu hình module (`"type": "module"` sau khi kiểm tra tương thích với `next.config.mjs`, `postcss.config.mjs`, và `public/score-format.js` qua `.cjs` hoặc chuyển hẳn sang ESM/TypeScript runner ở Phase 3).
- **Target phase:** Phase 3
- **Blocking or non-blocking:** Non-blocking
- **Status:** Open

---

### `TD-08` — Trùng lặp logic tính điểm & thiếu guard ở `finish()`
- **ID:** `TD-08`
- **Title:** Logic tính điểm bị nhân đôi giữa `src/lib/score.ts` và `public/prototype.html`
- **Category:** Score Integrity / Code Duplication
- **Description:** `src/lib/score.ts` được kiểm thử đơn vị (8 tests) nhưng không được `prototype.html` sử dụng. Thay vào đó, `prototype.html` tự tính `let n=e===0?100:Math.min(99.99,Math.max(0,100*(1-e)))` tại hàm `finish()` và **thiếu guard** kiểm tra `!Number.isFinite(e) || e < 0` trước khi tính.
- **Evidence:** Đọc trực tiếp `src/lib/score.ts:2-7` và `public/prototype.html:199`.
- **Affected file and relevant line:** [src/lib/score.ts](file:///d:/SourceCode/Test/AI/Almost100/src/lib/score.ts#L2-L7), [public/prototype.html](file:///d:/SourceCode/Test/AI/Almost100/public/prototype.html#L199)
- **Severity:** High
- **Impact:** Có nguy cơ lệch công thức chấm điểm giữa unit test và game thực tế; nếu `e` trở thành `NaN` hoặc âm do lỗi ở một game mới, `finish()` sẽ lưu `NaN` hoặc `99.99` sai vào lịch sử trước khi `ScoreFormat` kịp chặn hiển thị.
- **Recommendation:** Hợp nhất vào một `ScoreCalculator` duy nhất trong `src/core/scoring/` ở Phase 3, để toàn bộ game gọi qua `GameEngine`.
- **Target phase:** Phase 3
- **Blocking or non-blocking:** Non-blocking để bắt đầu Phase 3; Bắt buộc hợp nhất trong Phase 3
- **Status:** Open

---

### `TD-09` — Thiếu kiểm tra khớp `activePointerId` ở `pointermove` / `pointerup` / `pointercancel`
- **ID:** `TD-09`
- **Title:** Các sự kiện pointer của G01 chỉ kiểm tra `e.isPrimary`, chưa đối chiếu `e.pointerId === activePointerId`
- **Category:** Input Handling / State Consistency
- **Description:** Khi bắt đầu vẽ ở G01 (`onpointerdown`), mã nguồn lưu `activePointerId = e.pointerId` và gọi `setPointerCapture`. Tuy nhiên, các hàm `onpointermove`, `onpointercancel`, `onpointerup` chỉ kiểm tra `e.isPrimary` mà không xác minh `activePointerId === null || e.pointerId === activePointerId`.
- **Evidence:** Đọc trực tiếp `public/prototype.html` dòng 192–195.
- **Affected file and relevant line:** [public/prototype.html](file:///d:/SourceCode/Test/AI/Almost100/public/prototype.html#L192-L195)
- **Severity:** Medium
- **Impact:** Trên thiết bị hỗ trợ cảm ứng kết hợp bút stylus hoặc sự kiện tổng hợp có `isPrimary: true` với `pointerId` khác, thao tác phụ có thể chen vào hoặc kết thúc sớm nét vẽ đang hoạt động.
- **Recommendation:** Thêm kiểm tra `if (activePointerId !== null && e.pointerId !== activePointerId) return;` vào `InputAdapter` dùng chung ở Phase 3 (đồng thời lưu ý khả năng tương thích với test CDP/synthetic events nếu `pointerId` mặc định khác nhau).
- **Target phase:** Phase 3
- **Blocking or non-blocking:** Non-blocking
- **Status:** Open

---

### `TD-10` — Kiến trúc nguyên khối `prototype.html` & trùng lặp CSS/Mascot
- **ID:** `TD-10`
- **Title:** Toàn bộ game runtime dồn vào 1 tệp `public/prototype.html`, lặp lại CSS và đồ họa Mascot với Next.js
- **Category:** Architecture / Scalability
- **Description:** `public/prototype.html` chứa 222 dòng (24.181 bytes) gộp cả CSS, routing, 17 biến toàn cục mutable, logic 3 game, vẽ canvas, chấm điểm và lưu trữ. CSS Playful lặp lại giữa `src/app/globals.css` và `prototype.html`. Mascot lặp lại giữa JSX SVG (`src/app/page.tsx`) và Canvas 2D (`prototype.html`).
- **Evidence:** Đọc mã nguồn `public/prototype.html`, `src/app/globals.css`, `src/app/page.tsx`.
- **Affected file and relevant line:** [public/prototype.html](file:///d:/SourceCode/Test/AI/Almost100/public/prototype.html#L1-L222), [src/app/globals.css](file:///d:/SourceCode/Test/AI/Almost100/src/app/globals.css#L1-L466), [src/app/page.tsx](file:///d:/SourceCode/Test/AI/Almost100/src/app/page.tsx#L9-L44)
- **Severity:** High
- **Impact:** Không thể mở rộng lên 50–100 game mà không gây phình bundle, xung đột biến toàn cục và chi phí bảo trì CSS/UI nhân đôi.
- **Recommendation:** Thực hiện kế hoạch tách module tại [docs/architecture/phase-3-migration-plan.md](file:///d:/SourceCode/Test/AI/Almost100/docs/architecture/phase-3-migration-plan.md).
- **Target phase:** Phase 3
- **Blocking or non-blocking:** Non-blocking (mục tiêu chính của Phase 3)
- **Status:** Open

---

### `TD-11` — Tái tạo DOM toàn phần & vẽ lại Canvas mỗi `pointermove`
- **ID:** `TD-11`
- **Title:** `render()` xóa và dựng lại toàn bộ `<main>` và `<nav>`; G01 gọi `draw()` đồng bộ trên mỗi `pointermove`
- **Category:** Performance
- **Description:** Mỗi lần đổi trạng thái (kể cả khi bấm `Bắt đầu` ở G03), `render()` gọi `main.replaceChildren()` tạo mới cả `<canvas>` và toàn bộ panel, gây mất focus phần tử đang nhấn nếu không quản lý. Ở G01, `onpointermove` đẩy điểm vào `pts` không giới hạn số lượng và gọi `draw()` vẽ lại toàn bộ đường từ đầu tới cuối mỗi sự kiện (độ phức tạp O(N) mỗi frame, tổng O(N²) cho 1 nét vẽ).
- **Evidence:** Đọc mã nguồn `public/prototype.html` dòng 162–193, 211–215.
- **Affected file and relevant line:** [public/prototype.html](file:///d:/SourceCode/Test/AI/Almost100/public/prototype.html#L162-L193), [L211-L215](file:///d:/SourceCode/Test/AI/Almost100/public/prototype.html#L211-L215)
- **Severity:** Medium
- **Impact:** Trên màn hình tần số quét cao (120Hz/240Hz) hoặc thiết bị di động yếu, vẽ nét dài có thể gây giật khung hình hoặc tốn pin; tái tạo DOM liên tục có thể làm trình đọc màn hình mất ngữ cảnh focus.
- **Recommendation:** Trong Phase 3 dùng React/component tách riêng phần canvas khỏi panel nút điều khiển, gom vẽ theo `requestAnimationFrame` hoặc vẽ tăng dần đoạn mới (`lineTo` từ điểm trước) và lọc trùng điểm đầu vào có khoảng cách quá nhỏ.
- **Target phase:** Phase 3
- **Blocking or non-blocking:** Non-blocking
- **Status:** Open

---

### `TD-12` — Thiếu mô tả tiếp cận cho `<canvas>` & không đồng bộ thẻ `<button>` / `<div>` của Brand
- **ID:** `TD-12`
- **Title:** `<canvas>` vùng chơi thiếu nhãn ARIA / văn bản thay thế cho trình đọc màn hình; nhãn thương hiệu không đồng nhất ngữ nghĩa
- **Category:** Accessibility
- **Description:** `<canvas width="900" height="900">` trong `prototype.html` không có `role="img"`, `aria-label` hay nội dung fallback bên trong thẻ `<canvas>...</canvas>`. Nút `Brand` ở `prototype.html:121` là `<button class="brand">` (không có `aria-label` phân biệt "Về trang chủ Almost100") trong khi ở `src/app/page.tsx:50` là `<div class="brand">` không bấm được. Đồng thời các nút ở G01/G02 phụ thuộc hoàn toàn vào thao tác chuột/cảm ứng trên canvas, chưa có giải pháp bàn phím thay thế.
- **Evidence:** Đọc mã nguồn `public/prototype.html:121, 178` và `src/app/page.tsx:50-53`.
- **Affected file and relevant line:** [public/prototype.html](file:///d:/SourceCode/Test/AI/Almost100/public/prototype.html#L121), [L178](file:///d:/SourceCode/Test/AI/Almost100/public/prototype.html#L178), [src/app/page.tsx](file:///d:/SourceCode/Test/AI/Almost100/src/app/page.tsx#L50-L53)
- **Severity:** Medium
- **Impact:** Người dùng trình đọc màn hình hoặc bàn phím thuần túy chưa nắm được trạng thái trực quan của vùng canvas và không thể hoàn thành G02.
- **Recommendation:** Bổ sung `aria-label` mô tả mục tiêu trò chơi trên canvas, hỗ trợ bàn phím cho G02/G03 theo PRD, và đồng nhất thành phần Header dùng chung trong `src/components/layout/`.
- **Target phase:** Phase 3 / Phase 4
- **Blocking or non-blocking:** Non-blocking
- **Status:** Open

---

### `TD-13` — Thiếu URL riêng cho từng game, chưa có Canonical / Sitemap / Robots / OG / i18n
- **ID:** `TD-13`
- **Title:** Điều hướng qua `prototype.html?view=...` ngăn cản index SEO theo từng game và thiếu toàn bộ hạ tầng SEO cơ bản
- **Category:** SEO / Routing Architecture
- **Description:** Hiện tại chỉ có `/` (`out/index.html`) là trang Next.js thực sự; toàn bộ 3 game, trang Kỷ lục, Xếp hạng và Quy chuẩn dùng chung một file tĩnh `public/prototype.html` với query string (`?view=0|1|2|best|rank|design`) và cùng một `<title>` tĩnh. Chưa có `sitemap.xml`, `robots.txt`, `alternates.canonical`, `openGraph`, `hreflang`, hay cấu trúc `/en/...` và `/vi/...`.
- **Evidence:** Đọc `src/app/layout.tsx:5-8`, `src/app/page.tsx:55-84`, `public/prototype.html:1`, kiểm tra danh sách file `out/`.
- **Affected file and relevant line:** [src/app/layout.tsx](file:///d:/SourceCode/Test/AI/Almost100/src/app/layout.tsx#L5-L8), [src/app/page.tsx](file:///d:/SourceCode/Test/AI/Almost100/src/app/page.tsx#L55-L84), [public/prototype.html](file:///d:/SourceCode/Test/AI/Almost100/public/prototype.html#L1)
- **Severity:** High (đối với mục tiêu SEO & Public)
- **Impact:** Công cụ tìm kiếm không thể lập chỉ mục trang đích riêng cho từng trò chơi (`perfect-circle`, `find-center`, `perfect-second`), và chia sẻ link không có thẻ Open Graph theo từng trò.
- **Recommendation:** Chuyển sang route tĩnh theo từng game trong Next.js App Router (Phase 3), sau đó bổ sung metadata/canonical/sitemap/robots/OG và song ngữ `/vi/` + `/en/` trước khi triển khai công khai (Phase 4/Public).
- **Target phase:** Phase 3 (Route từng game) & Phase 4 (SEO/i18n đầy đủ)
- **Blocking or non-blocking:** Non-blocking cho Phase 3 nội bộ; Blocking cho bản công khai SEO
- **Status:** Open

---

### `TD-14` — Độ trễ cố định (`waitForTimeout`) và kiểm thử E2E phụ thuộc thời gian thực
- **ID:** `TD-14`
- **Title:** Còn dùng `waitForTimeout(350)` cho CDP touch và `waitForTimeout(600)` cho test G03-02 thời gian thực
- **Category:** Testing Quality / Determinism
- **Description:** `drawStroke` và `startPartialStroke` trong `tests/e2e/helpers/gameplay.ts` dùng `await page.waitForTimeout(350)` sau `touchEnd`/`touchCancel` để chờ Chromium kết thúc nhận diện gesture; `G03-02` trong `perfect-second.spec.ts` dùng `await page.waitForTimeout(600)` theo đồng hồ thực để kiểm tra dừng sớm trước 10 giây (không ảnh hưởng kết quả nếu chậm dưới ~8s nhưng làm tăng thời gian chạy suite và có rủi ro trễ CPU).
- **Evidence:** Đọc trực tiếp `tests/e2e/helpers/gameplay.ts:138, 151, 260` và `tests/e2e/gameplay/perfect-second.spec.ts:39`.
- **Affected file and relevant line:** [tests/e2e/helpers/gameplay.ts](file:///d:/SourceCode/Test/AI/Almost100/tests/e2e/helpers/gameplay.ts#L138), [L151](file:///d:/SourceCode/Test/AI/Almost100/tests/e2e/helpers/gameplay.ts#L151), [L260](file:///d:/SourceCode/Test/AI/Almost100/tests/e2e/helpers/gameplay.ts#L260), [tests/e2e/gameplay/perfect-second.spec.ts](file:///d:/SourceCode/Test/AI/Almost100/tests/e2e/gameplay/perfect-second.spec.ts#L39)
- **Severity:** Low
- **Impact:** Tăng nhẹ thời gian thực thi suite E2E trên mobile và tiềm ẩn dao động khi chạy trên máy CI tải cao.
- **Recommendation:** Giữ một test khói thời gian thực tối thiểu cho G03, và dùng Playwright Clock hoặc chờ trạng thái DOM cụ thể thay cho sleep cố định khi tái cấu trúc bộ test ở Phase 3.
- **Target phase:** Phase 3
- **Blocking or non-blocking:** Non-blocking
- **Status:** Open

---

## 3. Tham chiếu Các hạng mục Đã Đóng trong Phase 2

Các mục sau đã được xử lý và xác nhận PASS qua các báo cáo trước, không nằm trong danh sách nợ mở:
- **`TD-02` (Header mobile links dính sát nhau):** Đã đóng tại `P2-04.3` bằng `MobileMenu.tsx`.
- **`TD-03` (Game layout tràn màn hình trên mobile):** Đã đóng tại `P2-04.3` bằng Game Focus Mode (`body.game-focus`).
- **`BUG-02` (Sai số nhỏ G01 hiển thị `0.00%` khi điểm `99,99%`):** Đã đóng tại `P2-04.2` bằng `public/score-format.js`.
- **`BUG-05` (`Hủy lượt` chuyển hướng về trang chủ):** Đã đóng tại `P2-04.1` bằng `cancelRound(USER_CANCELLED)`.
- **`BUG-06` (`formatScore` nhận giá trị ngoài `[0, 100]`):** Đã đóng tại `P2-04.2.1` với 12 unit test bổ sung.
