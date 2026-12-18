# Kiến trúc Hiện tại của Almost100 (Phase 2 Closure)

- **Dự án:** Almost100 (`almost100@0.2.0`)
- **Giai đoạn:** Phase 2 — Project Initialization (Task `P2-05`)
- **Ngày lập:** 2026-12-18
- **Phạm vi tài liệu:** Mô tả kiến trúc thực tế từ mã nguồn tại thời điểm kết thúc Phase 2 (`AUD-01`, `AUD-06`, `AUD-07`).

---

## 1. Cấu trúc Thư mục Dự án

*(Loại trừ `node_modules/`, `.next/`, `out/`, `.git/`, `test-results/`, `playwright-report/`)*

```text
Almost100/
├── .gitignore
├── AGENTS.md
├── next-env.d.ts
├── next.config.mjs
├── package-lock.json
├── package.json
├── playwright.config.ts
├── postcss.config.mjs
├── README.md
├── tsconfig.json
├── docs/
│   ├── Almost100-Phase-0-PRD.md
│   ├── Antigravity-P2.md
│   ├── reviews/
│   │   ├── P2-01.1.md
│   │   ├── P2-02.md
│   │   ├── P2-03.md
│   │   ├── P2-04.1.md
│   │   ├── P2-04.2.md
│   │   ├── P2-04.2.1.md
│   │   └── P2-04.3.md
│   └── screenshots/
│       ├── p2-02/ (12 ảnh)
│       ├── p2-03/ (18 ảnh)
│       ├── p2-04-1/ (12 ảnh)
│       ├── p2-04-2/ (12 ảnh)
│       └── p2-04-3/ (23 ảnh)
├── public/
│   ├── prototype.html
│   └── score-format.js
├── src/
│   ├── app/
│   │   ├── globals.css
│   │   ├── layout.tsx
│   │   └── page.tsx
│   ├── components/
│   │   └── layout/
│   │       └── MobileMenu.tsx
│   └── lib/
│       └── score.ts
└── tests/
    ├── score-format.test.mjs
    ├── score.test.mjs
    ├── manual/
    │   └── real-tab-switch.mjs
    └── e2e/
        ├── home.spec.ts
        ├── navigation.spec.ts
        ├── responsive-ui.spec.ts
        ├── responsive.spec.ts
        ├── runtime.spec.ts
        ├── gameplay/
        │   ├── cancellation.spec.ts
        │   ├── common.spec.ts
        │   ├── find-center.spec.ts
        │   ├── perfect-circle.spec.ts
        │   ├── perfect-second.spec.ts
        │   └── precision.spec.ts
        └── helpers/
            ├── gameplay.ts
            └── responsive.ts
```

---

## 2. Trách nhiệm Module & Ranh giới Thành phần

### 2.1. Ứng dụng Next.js (`src/`)

| Tệp | Loại | Trách nhiệm | Phụ thuộc |
|---|---|---|---|
| [src/app/layout.tsx](file:///d:/SourceCode/Test/AI/Almost100/src/app/layout.tsx) | Server Component | Khai báo `metadata` (`title`, `description`), `viewport` (`device-width`, `initialScale: 1`, `viewportFit: 'cover'`), khung HTML `lang="vi"` và nạp `globals.css`. | `next`, `./globals.css` |
| [src/app/page.tsx](file:///d:/SourceCode/Test/AI/Almost100/src/app/page.tsx) | Server Component | Render trang chủ tĩnh: header thương hiệu `Almost100`, `.desktop-nav`, `<MobileMenu />`, 3 thẻ trò chơi (`Vẽ vòng tròn`, `Tìm tâm`, `Đếm 10 giây`) kèm SVG `Mascot`, liên kết `<a href="prototype.html?view=...">`, và footer. | `../components/layout/MobileMenu` |
| [src/components/layout/MobileMenu.tsx](file:///d:/SourceCode/Test/AI/Almost100/src/components/layout/MobileMenu.tsx) | Client Component (`'use client'`) | Quản lý menu hamburger cho màn hình `<= 768px`, xử lý click toggle, đóng khi click ngoài (`pointerdown`), đóng bằng `Escape` và trả focus về nút toggle, cập nhật `aria-expanded`. | `react` |
| [src/app/globals.css](file:///d:/SourceCode/Test/AI/Almost100/src/app/globals.css) | Stylesheet | Token màu/viền/bóng Playful (`--ink`, `--purple`, `--paper`, `--pink`, `--mint`, `--lilac`), bố cục lưới 3/2/1 cột, responsive header/nav, safe-area và `prefers-reduced-motion`. | `@import "tailwindcss"` |
| [src/lib/score.ts](file:///d:/SourceCode/Test/AI/Almost100/src/lib/score.ts) | Pure Module | Hàm chuẩn hóa điểm `score(error, scale)` cho Phase 3 (`RangeError` khi dữ liệu sai, `0 => 100`, `>0 => min(99.99, max(0, 100*(1 - error/scale)))`). **Hiện chưa được giao diện/game sử dụng.** | Không |

### 2.2. Lớp Chạy Trò chơi Chuyển tiếp (`public/`)

| Tệp | Loại | Trách nhiệm | Phụ thuộc |
|---|---|---|---|
| [public/prototype.html](file:///d:/SourceCode/Test/AI/Almost100/public/prototype.html) | Standalone HTML/CSS/JS SPA | Đóng vai trò toàn bộ game runtime của Phase 2: định tuyến theo query `?view=0\|1\|2\|best\|rank\|design`, CSS riêng (bao gồm `body.game-focus`), máy trạng thái `ROUND_STATE`, logic 3 game G01/G02/G03, vẽ Canvas `900×900`, tính điểm nội bộ trong `finish()`, đọc/ghi `localStorage` (`almost100.playful.v1`), lắng nghe `visibilitychange` và pointer events. | `./score-format.js`, Browser APIs (`Canvas`, `localStorage`, `performance.now`, `navigator.clipboard`) |
| [public/score-format.js](file:///d:/SourceCode/Test/AI/Almost100/public/score-format.js) | Pure UMD Module | Định dạng số chuẩn `vi-VN` (`Intl.NumberFormat`), kiểm tra miền giá trị và trả `'—'` khi không hợp lệ (`formatScore`, `formatPercentError`, `formatMilliseconds`, `formatSeconds`, `formatTimeDeviation`, `formatSignedUnit`). Chạy được trên cả browser (`globalThis.ScoreFormat`) và Node.js (`module.exports`). | Không |

---

## 3. Sơ đồ Kiến trúc Hiện tại

```mermaid
flowchart TD
    User["Người chơi (Desktop / Mobile Browser)"]
    NextHome["Next.js Static Page: / (src/app/page.tsx + layout.tsx)"]
    MobileMenu["Client Component: MobileMenu.tsx"]
    Proto["public/prototype.html (SPA chuyển tiếp)"]
    ScoreFmt["public/score-format.js (globalThis.ScoreFormat)"]
    Storage[("localStorage: almost100.playful.v1")]
    ScoreLib["src/lib/score.ts (Chưa kết nối UI)"]
    UnitTests["Unit Tests: tests/*.test.mjs"]
    E2ETests["Playwright E2E: tests/e2e/**/*.spec.ts"]

    User -->|"Truy cập /"| NextHome
    NextHome -->|"Render menu di động"| MobileMenu
    NextHome -->|"Link HTML thường: prototype.html?view=..."| Proto
    MobileMenu -->|"Link HTML thường: prototype.html?view=best|rank"| Proto
    Proto -->|"Script tag ./score-format.js"| ScoreFmt
    Proto -->|"Đọc / ghi lịch sử {g, n}"| Storage
    Proto -->|"Nút Thoát / Trang chủ: location.assign('./')"| NextHome

    UnitTests -->|"Import trực tiếp"| ScoreLib
    UnitTests -->|"require() trực tiếp"| ScoreFmt
    E2ETests -->|"Kiểm thử trên http://127.0.0.1:3100"| NextHome
    E2ETests -->|"Kiểm thử gameplay & responsive"| Proto
```

---

## 4. Các Luồng Hoạt động Chính

### 4.1. Luồng Điều hướng (Navigation Flow)
1. Người dùng vào `/` (trang HTML tĩnh sinh từ Next.js App Router).
2. Nhấp `Chơi ngay`, `Kỷ lục`, `Xếp hạng mẫu` hoặc `Quy chuẩn giao diện` sẽ thực hiện **full page navigation** sang `prototype.html?view=<id>` (không dùng Next.js `<Link>` hay client router).
3. Bên trong `prototype.html`:
   - Khi khởi chạy (`prototype.html:218-221`), đọc `new URLSearchParams(location.search).get('view')`.
   - Nếu `view` thuộc `['0','1','2']`: gọi `openGame(Number(entry))`.
   - Nếu `view` thuộc `['best','rank','design']`: gọi `go(entry)` (chỉ đổi biến `page` trong bộ nhớ, **không** cập nhật `location.search` bằng `history.pushState`).
   - Nút `Thoát` hoặc `Trang chủ` gọi `go('home')` → `location.assign('./')` quay về `/`.
   - Nút `Trò tiếp` chuyển game nội bộ bằng `openGame((g + 1) % 3)` (URL vẫn giữ query cũ).

### 4.2. Luồng Dữ liệu & Render (Data & Rendering Flow)
- **Trang chủ (`/`):** Server Component render HTML tĩnh ngay lúc `next build`, chỉ `MobileMenu` hydrate phía client để xử lý đóng/mở menu.
- **Màn hình game (`prototype.html`):** Sử dụng mô hình **destructive DOM re-render**. Mỗi lần gọi `render()` (`prototype.html:162`):
  - Bật/tắt `body.game-focus` theo `page === 'game'`.
  - Thay mới toàn bộ nút trong `<nav id="menu">` bằng `nav.replaceChildren(...)`.
  - Xóa trắng `<main>` bằng `main.replaceChildren()`, tính lại mảng `best` từ toàn bộ `historyList`, rồi dựng lại `<section class="stage">` (gồm `<canvas width="900" height="900">` mới và `.panel`) bằng `innerHTML` + `createElement`.
  - Vẽ lại toàn bộ canvas qua `draw(cv, i)` và gắn lại các handler `cv.onpointerdown`, `cv.onpointermove`, `cv.onpointerup`, `cv.onpointercancel`.

### 4.3. Luồng Chấm điểm & Lưu trữ (Scoring & Persistence Flow)
1. Mỗi game tự tính sai số chuẩn hóa `e` theo công thức nội bộ:
   - **G01:** `e = (0.8 * err + 0.2 * gap) / r`.
   - **G02:** `e = Math.hypot(dx, dy) * 0.9 / 310`.
   - **G03:** `e = Math.abs(elapsedMs - 10000) / 10000`.
2. Gọi `finish(e, msg, expectedRoundId, meta)` (`prototype.html:199`):
   - Kiểm tra điều kiện bảo vệ (`page === 'game'`, `roundState === 'PLAYING'`, khớp `roundId`).
   - Tính điểm `n = e === 0 ? 100 : Math.min(99.99, Math.max(0, 100 * (1 - e)))`.
   - Định dạng hiển thị qua `ScoreFormat.formatScore(n, e, { includePercent: false })`.
   - Đẩy `{ g, n }` vào `historyList` và ghi đè toàn bộ mảng lên `localStorage.setItem("almost100.playful.v1", JSON.stringify(historyList))`.
   - Tính lại `best[g]` từ `Math.max(...h.map(a => a.n))` và gọi `render()`.

---

## 5. Đánh giá Điểm yếu Kiến trúc (AUD-01)

| Vấn đề | Chi tiết xác minh trong mã nguồn | Mức độ ảnh hưởng khi mở rộng 50–100 game |
|---|---|---|
| **Tight Coupling (Ghép nối chặt)** | Toàn bộ định tuyến, UI, 3 game, vẽ canvas, chấm điểm và lưu trữ nằm chung trong 1 thẻ `<script>` của `public/prototype.html` (dòng 124–222). Thêm game mới đòi hỏi sửa trực tiếp mảng `games`, `colors`, `info` và rẽ nhánh `if (g === ...)` trong `prepareGameRound`, `render`, `draw`. | **Rất cao** — Không thể chia tách bundle hoặc lazy-load theo game. |
| **Duplicated Responsibilities (Trùng lặp trách nhiệm)** | 1) Công thức điểm tồn tại ở cả `src/lib/score.ts:5-6` và `public/prototype.html:199`.<br>2) Token CSS Playful trùng giữa `src/app/globals.css:3-466` và `public/prototype.html:3-120`.<br>3) Mascot 3 game vẽ 2 lần: SVG trong `src/app/page.tsx:9-44` và Canvas 2D trong `public/prototype.html:149-161`. | **Cao** — Dễ lệch giao diện và lệch logic chấm điểm khi bảo trì. |
| **Global Mutable State** | 17 biến trạng thái dùng chung ở phạm vi script toàn cục (`prototype.html:129`: `page`, `historyList`, `theme`, `g`, `roundState`, `cancelReason`, `roundId`, `activePointerId`, `activeCanvas`, `pts`, `start`, `actual`, `marks`, `best`, `center`, `sample`, `drag`). | **Cao** — Khó cô lập vòng đời từng phiên chơi và dễ rò rỉ trạng thái nếu mở rộng nhiều game. |
| **Mixed Presentation & Business Logic** | `render()` (`prototype.html:162-198`) vừa dựng DOM (`innerHTML`), vừa tính toán tọa độ G02 (`line 192`), lọc hình học G01 (`line 195-197`), đo thời gian G03 (`line 187`), và gọi `finish()`. | **Cao** — Không thể tái sử dụng logic game độc lập với DOM. |
| **Không thể Unit Test Độc lập** | Logic 3 game, bộ lọc nét vẽ G01, bộ sinh tâm G02 và máy trạng thái nằm nội tuyến trong `prototype.html`, không export module nên chỉ test được qua Playwright E2E, không test được bằng `node --test`. | **Trung bình–Cao** — Phản hồi kiểm thử chậm khi số game tăng. |

### Các phần nên giữ nguyên khi chuyển sang Phase 3
- Hệ thống thiết kế Playful (`--ink: #231a42`, `--purple: #6434dc`, `--paper: #fff4cd`, viền `3px`, bóng cứng `5px 6px`, nút tối thiểu `44×44` CSS px, `prefers-reduced-motion`).
- Luật bất biến toán học trong [src/lib/score.ts](file:///d:/SourceCode/Test/AI/Almost100/src/lib/score.ts) (chỉ `error === 0` đạt `100`, `error > 0` kẹp `<= 99.99`, ném lỗi với đầu vào không hợp lệ).
- Bộ định dạng tiếng Việt [public/score-format.js](file:///d:/SourceCode/Test/AI/Almost100/public/score-format.js) (chuyển sang TypeScript hoặc bọc typed wrapper trong `src/core/scoring/`).
- Ngữ nghĩa máy trạng thái `ROUND_STATE` và `CANCEL_REASON` (đã xác minh ổn định ở `P2-04.1`).
- Component [src/components/layout/MobileMenu.tsx](file:///d:/SourceCode/Test/AI/Almost100/src/components/layout/MobileMenu.tsx) và cấu hình static export (`output: 'export'`, `trailingSlash: true`).

---

## 6. Quản lý Trạng thái Lượt chơi (AUD-06)

Máy trạng thái lượt chơi được định nghĩa tại [public/prototype.html](file:///d:/SourceCode/Test/AI/Almost100/public/prototype.html#L126-L148):
- `ROUND_STATE`: `READY`, `PLAYING`, `COMPLETED`, `CANCELLED`
- `CANCEL_REASON`: `USER_CANCELLED`, `TAB_HIDDEN`, `POINTER_CANCELLED`

### 6.1. Sơ đồ Chuyển trạng thái

```mermaid
stateDiagram-v2
    [*] --> READY: "openGame(0|2) / retryRound(0|2)"
    [*] --> PLAYING: "openGame(1) / retryRound(1) (G02 sẵn sàng nhận chạm)"

    READY --> PLAYING: "G01: onpointerdown (isPrimary)\nG03: bấm Bắt đầu"
    READY --> CANCELLED: "Bấm Hủy lượt (USER_CANCELLED)"

    PLAYING --> READY: "G01: onpointerup nét không hợp lệ\n(báo vẽ lại, không ghi lịch sử)"
    PLAYING --> COMPLETED: "G01: onpointerup hợp lệ -> finish()\nG02: onpointerdown -> finish()\nG03: bấm Dừng -> finish()"
    PLAYING --> CANCELLED: "Hủy lượt (USER_CANCELLED)\nvisibilitychange hidden (TAB_HIDDEN)\nG01 pointercancel (POINTER_CANCELLED)"

    COMPLETED --> READY: "Bấm Thử lại (G01/G03) hoặc Trò tiếp"
    COMPLETED --> PLAYING: "Bấm Thử lại (G02) hoặc Trò tiếp sang G02"
    CANCELLED --> READY: "Bấm Thử lại (G01/G03)"
    CANCELLED --> PLAYING: "Bấm Thử lại (G02)"
```

### 6.2. Phân tích Chi tiết Hành vi & Bảo vệ Chuyển trạng thái

- **Chuyển trạng thái không hợp lệ bị chặn:**
  - `COMPLETED → CANCELLED` và `CANCELLED → CANCELLED`: bị chặn ở dòng 140 (`if (roundState === COMPLETED || roundState === CANCELLED) return;`).
  - `READY → CANCELLED` bởi `TAB_HIDDEN`: bị chặn ở dòng 141 (`if (reason === TAB_HIDDEN && roundState !== PLAYING) return;`), bảo vệ G01 và G03 khi người chơi chưa bắt đầu lượt.
  - Ngược lại, **G02 khởi tạo thẳng ở `PLAYING`** (`prepareGameRound()`, dòng 135) nên `visibilitychange` khi đang mở G02 sẽ kích hoạt `TAB_HIDDEN` ngay (đã được xác minh bởi `CANCEL-11`).
- **Bảo vệ `roundId` và late callbacks:**
  - `roundId` tăng ở `reset()` (dòng 132) và `cancelRound()` (dòng 142).
  - Các callback hành động (`G03` nút `Bắt đầu`/`Dừng` dòng 187, `G02` `onpointerdown` dòng 192, `G01` `onpointerup` dòng 195) đều chụp `actionRoundId`/`myRoundId` và truyền vào `finish(..., expectedRoundId)` (dòng 199). Nếu lượt đã reset hoặc hủy, `finish()` bỏ qua callback trễ.
- **Giải phóng Pointer Capture & Tính nhất quán `activePointerId`:**
  - `onpointerdown` (G01, dòng 192) gán `activePointerId = e.pointerId; activeCanvas = cv;` và gọi `cv.setPointerCapture(e.pointerId)`.
  - `releaseActivePointer()` (dòng 131) kiểm tra `hasPointerCapture` và giải phóng an toàn trong `try/catch`, đồng thời xóa về `null`.
  - **Lỗ hổng xác nhận (`TD-09`):** `onpointermove` (dòng 193), `onpointercancel` (dòng 194) và `onpointerup` (dòng 195) chỉ kiểm tra `e.isPrimary` và `drag`, **không kiểm tra `activePointerId === null || e.pointerId === activePointerId`**. Nếu có thao tác đa chạm/bút phức tạp hoặc sự kiện tổng hợp có `pointerId` khác nhưng vẫn mang `isPrimary: true`, sự kiện đó có thể chen vào nét vẽ đang chạy.
- **Dọn dẹp Event Listener & Bộ nhớ:**
  - `visibilitychange` đăng ký 1 lần ở cấp module (`prototype.html:217`) — không bị nhân bản khi `retryRound()`.
  - `cv.onpointer*` gắn bằng property assignment trực tiếp trên phần tử `<canvas>` mới tạo trong mỗi lần `render()`; khi `main.replaceChildren()` chạy, canvas cũ bị gỡ khỏi DOM.
  - `MobileMenu.tsx:10-35` đăng ký `keydown` và `pointerdown` trên `document` chỉ khi `open === true` và luôn gỡ sạch trong hàm cleanup của `useEffect`.
- **Trách nhiệm State Machine tái sử dụng cho Game Engine tương lai:**
  1. Tách `RoundStateMachine` thuần TypeScript quản lý `READY | PLAYING | COMPLETED | CANCELLED` và `roundId` độc lập với UI.
  2. Chuẩn hóa danh sách `CancelReason` (`USER_CANCELLED`, `TAB_HIDDEN`, `POINTER_CANCELLED`, thêm `RESIZE_INVALIDATED` cho các game nhạy kích thước như G10 trong PRD).
  3. Cung cấp guard `canTransition(from, to, reason)` và token `roundId` cho mọi async/timer/pointer callback.
  4. Quản lý vòng đời input adapter (`bind()`, `unbind()`, kiểm tra `activePointerId`, `releasePointerCapture`).

---

## 7. Lưu trữ Dữ liệu Cục bộ — `localStorage` (AUD-07)

### 7.1. Đánh giá Hiện trạng (`almost100.playful.v1`)

- **Schema hiện tại:** Mảng JSON các đối tượng `{ g: number, n: number }` lưu dưới khóa `almost100.playful.v1` ([prototype.html:130, 199](file:///d:/SourceCode/Test/AI/Almost100/public/prototype.html#L130)).
  - `g`: chỉ số game (`0`, `1`, `2`).
  - `n`: điểm số sau kẹp `[0, 100]` (`number` float chưa làm tròn chuỗi).
- **Thao tác đọc (`prototype.html:130`):**
  ```js
  try{historyList=JSON.parse(localStorage.getItem('almost100.playful.v1')||'[]')}catch{}
  ```
  - Nếu `localStorage` bị vô hiệu hóa hoặc JSON lỗi cú pháp, `catch` nuốt lỗi và giữ `historyList = []`.
  - **Lỗ hổng xác thực bản ghi:** Không kiểm tra `Array.isArray(parsed)` và không kiểm tra từng phần tử `{ g, n }`. Nếu dữ liệu bị hỏng thành object `{}` hoặc phần tử chứa `n: "abc"` / `n: null` / `n: 150`, lệnh `historyList.filter(...)` ở dòng 170 có thể gây `TypeError` làm sập toàn bộ hàm `render()`, hoặc hiển thị sai điểm kỷ lục.
- **Thao tác ghi (`prototype.html:199`):**
  - Đẩy `{ g, n }` vào `historyList` rồi ghi đè toàn bộ mảng bằng `JSON.stringify(historyList)`.
  - Nếu vượt hạn mức (`QuotaExceededError`), `try/catch` nuốt lỗi im lặng; `historyList` vẫn tiếp tục tồn tại trong RAM trong phiên nhưng người chơi không nhận được cảnh báo giới hạn lưu trữ như yêu cầu PRD mục 3.4.
- **So sánh Personal Best (`prototype.html:170, 199`):**
  - Tính `Math.max(...h.map(a => a.n))` trên tập điểm `n` đã bị kẹp ở `99.99` (khi `e > 0`).
  - Hậu quả: không lưu `rawError`, không phân biệt được hai lượt cùng đạt `99.99%` nhưng có sai số gốc khác nhau, và dùng toán tử spread `...h.map(...)` có rủi ro `RangeError: Maximum call stack size exceeded` nếu mảng tăng quá lớn (~hàng chục nghìn phần tử).
- **Tăng trưởng lịch sử & Cô lập:**
  - Mảng `historyList` **tăng vô hạn** (chưa giới hạn 20 lượt/game như PRD mục 3.4).
  - Đã cô lập giữa 3 game bằng trường `g` (`0, 1, 2`), nhưng **chưa cô lập theo `rulesVersion` và `inputType`** (chuột/cảm ứng vs bàn phím).
  - Chưa có nút **Xóa dữ liệu** trong giao diện.
  - Khóa `almost100.playful.v1` chưa có trường version trong cấu trúc object nên không thể di trú an toàn nếu chỉ giữ nguyên dạng mảng phẳng.

### 7.2. Đề xuất Schema Tương lai (Cho Phase 3)

Lưu trữ bằng hai cấu trúc tách biệt dưới tiền tố phiên bản rõ ràng (ví dụ `almost100.v2.records` và `almost100.v2.history`, hoặc một envelope `{ schemaVersion: 2, bests: {...}, history: {...} }`):

```ts
export type InputType = 'mouse' | 'touch' | 'pen' | 'keyboard' | 'unknown';

export interface RoundRecord {
  gameId: string;          // vd: 'perfect-circle', 'find-center', 'perfect-second'
  rulesVersion: number;    // vd: 1
  score: number;           // [0, 100] tính từ ScoreCalculator
  rawError: number | null; // sai số thô chưa làm tròn (null cho bản ghi legacy không có rawError)
  normalizedError: number | null; // E / S (null cho bản ghi legacy)
  unit: string;            // vd: 'px-rms-gap', 'grid-unit', 'ms'
  inputType: InputType;
  seed?: string | number;
  playedAt: string;        // ISO 8601 timestamp
}

export interface PersonalBestEntry {
  gameId: string;
  rulesVersion: number;
  inputTypeGroup: 'pointer' | 'keyboard' | 'all'; // hỗ trợ tách kỷ lục phím theo PRD G02
  bestScore: number;
  bestRawError: number | null; // ưu tiên so sánh bằng rawError nhỏ nhất
  unit: string;
  achievedAt: string;
  seed?: string | number;
}
```

**Các quy tắc bắt buộc cho cài đặt tương lai (Phase 3):**
1. **Giới hạn lịch sử:** Giữ tối đa **20 lượt hợp lệ gần nhất** cho mỗi nhóm `(gameId, rulesVersion)` (cắt bỏ lượt cũ nhất khi thêm lượt mới).
2. **Tách Personal Best riêng biệt:** Lưu riêng kỷ lục tốt nhất để không bị mất khi lịch sử 20 lượt gần nhất bị đẩy ra (FIFO). So sánh kỷ lục theo thứ tự ưu tiên: nếu cả hai có `rawError` hữu hạn → chọn `rawError` nhỏ hơn; nếu không → chọn `score` cao hơn (bản ghi có `rawError === 0` luôn thắng `rawError > 0`).
3. **Di trú dữ liệu cũ an toàn:** Đọc `almost100.playful.v1` (chỉ đọc một lần khi chưa có `v2`), ánh xạ `g: 0|1|2` sang `gameId` tương ứng với `rulesVersion: 0` (hoặc đánh dấu legacy), bảo toàn `score = n`, đặt **`rawError: null`** và **`normalizedError: null`** — **tuyệt đối không tự suy diễn/bịa đặt `rawError` từ `n`**.
4. **Hỗ trợ xóa dữ liệu:** Cung cấp chức năng xóa lịch sử và/hoặc xóa toàn bộ kỷ lục cục bộ có xác nhận rõ ràng trong trang Kỷ lục.
5. **Fallback khi Storage không khả dụng:** Khi `localStorage` bị chặn (`SecurityError`) hoặc đầy (`QuotaExceededError`), chuyển tự động sang **in-memory adapter** cho phiên hiện tại và hiển thị thông báo nhẹ trên UI rằng dữ liệu chỉ lưu tạm trong phiên.
