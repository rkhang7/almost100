# Kế hoạch Di trú Kiến trúc Phase 3 — Almost100 (AUD-15)

- **Dự án:** Almost100 (`almost100@0.2.0`)
- **Giai đoạn chuẩn bị:** Phase 2 Closure → Phase 3 (Game Engine & Modular Games)
- **Ngày lập:** 2026-12-18
- **Mục tiêu dài hạn:** Kiến trúc TypeScript dạng module đủ sức mở rộng lên **50–100 mini game độc lập**, giữ nguyên Static Export (`out/`), SEO, Playful Design System và khả năng đa ngôn ngữ.

---

## 1. Mục tiêu Thiết kế Kiến trúc

1. **Hỗ trợ 50–100 mini game độc lập:** Mỗi game tự đóng gói luật chơi, cách tính sai số (`rawError`, `scale`, `unit`), hàm vẽ/tương tác và unit test riêng; không sửa mã lõi khi thêm game mới.
2. **Dùng chung hạ tầng cốt lõi:** Chấm điểm (`ScoreCalculator`, `ScoreFormatter`), vòng đời lượt chơi (`GameEngine`, `GameState`), lưu trữ (`StorageAdapter`), thu nhận thao tác (`InputAdapter`), và khung trình bày kết quả (`ResultPanel`).
3. **Lazy Loading theo từng game:** Trang chủ và từng trang game chỉ tải JS của đúng game đang mở (`next/dynamic` hoặc dynamic `import()`), tránh phình bundle chung khi đạt 100 game.
4. **Không phụ thuộc backend không cần thiết:** Vẫn chạy 100% client-side + Static Export (`output: 'export'`, `trailingSlash: true`) trên Nginx/static host; giữ sẵn ranh giới `/api` cho tương lai nếu cần bảng xếp hạng xác thực.
5. **Bảo toàn Playful Design, SEO & Đa ngôn ngữ:** Kế thừa token CSS Playful, Game Focus Mode, tách URL tĩnh cho từng game (`/games/[slug]/` hoặc `/[locale]/[slug]/`) và tách chuỗi văn bản khỏi logic.

---

## 2. Cấu trúc Thư mục Đề xuất

```text
src/
  app/
    layout.tsx                    # Root layout, metadata mặc định, viewport
    globals.css                   # Playful design tokens & shared styles
    page.tsx                      # Trang chủ danh mục game
    games/[slug]/page.tsx         # Route tĩnh sinh sẵn qua generateStaticParams()
    best/page.tsx                 # Trang kỷ lục cá nhân (đọc từ StorageAdapter)
    rank/page.tsx                 # Trang xếp hạng mẫu
  components/
    layout/
      Header.tsx                  # Dùng chung Desktop + MobileMenu
      MobileMenu.tsx              # Giữ nguyên hành vi a11y P2-04.3
      Footer.tsx
    game/
      GameShell.tsx               # Khung Game Focus Mode (Stage, Panel, Actions)
      GameStageCanvas.tsx         # Quản lý DPR/900x900/1000x1000 & rAF
      ResultPanel.tsx             # Hiển thị Score, rawError, Best, Thử lại / Trò tiếp / Sao chép
      CancelledPanel.tsx          # Hiển thị lý do hủy & nút Thử lại / Trang chủ
    ui/
      Button.tsx
      Card.tsx
  core/
    game/
      GameEngine.ts               # Máy trạng thái READY -> PLAYING -> COMPLETED | CANCELLED
      GameRegistry.ts             # Đăng ký metadata nhẹ + loader dynamic import()
      types.ts                    # GameDefinition, GameSession, GameState, GameResult
    scoring/
      ScoreCalculator.ts          # Hợp nhất từ src/lib/score.ts
      ScoreFormatter.ts           # Chuyển thể typed từ public/score-format.js
    storage/
      storage.types.ts            # Kiểu dữ liệu V2 & hợp đồng StorageAdapter
      StorageAdapter.ts           # RecordStore & kiểm tra tài liệu V2
      MemoryStorageAdapter.ts     # Bộ nhớ cô lập không phụ thuộc trình duyệt
      LocalStorageAdapter.ts      # Bảo vệ khóa V2, fallback bộ nhớ & kiểm tra trước ghi
      migration.types.ts          # Kiểu dữ liệu di trú tách biệt cho V1
      LegacyMigrationParser.ts    # Parser thuần xác thực bản ghi almost100.playful.v1
      LegacyMigration.ts          # Thực thi di trú tường minh, idempotent V1 -> V2
    input/
      InputAdapter.ts             # Chuẩn hóa pointerId, pointercapture, touch/mouse/keyboard
  games/
    perfect-circle/
      definition.ts               # Metadata nhẹ (id, slug, color, rulesVersion, loader)
      rules.ts                    # Hình học, kiểm tra hợp lệ, tính rawError & scale
      renderer.ts                 # Vẽ canvas G01
      index.ts                    # Export GameModule để lazy-load
      rules.test.ts               # Unit test thuần Node
    find-center/
      definition.ts
      rules.ts
      renderer.ts
      index.ts
      rules.test.ts
    perfect-second/
      definition.ts
      rules.ts
      renderer.ts
      index.ts
      rules.test.ts
  lib/
    score.ts                      # Re-export hoặc giữ tương thích ngược cho tests/score.test.mjs
  types/
    persistence.ts
  config/
    games.ts                      # Danh sách metadata tĩnh cho trang chủ & generateStaticParams
```

---

## 3. Trách nhiệm & Interface TypeScript Cốt lõi

```ts
export type GameState = 'READY' | 'PLAYING' | 'COMPLETED' | 'CANCELLED';

export type CancelReason =
  | 'USER_CANCELLED'
  | 'TAB_HIDDEN'
  | 'POINTER_CANCELLED'
  | 'RESIZE_INVALIDATED';

export type InputType = 'mouse' | 'touch' | 'pen' | 'keyboard' | 'unknown';

export interface ScoreCalculationResult {
  score: number;              // [0, 100]; chỉ 100 khi rawError === 0
  rawError: number;           // >= 0
  normalizedError: number;    // rawError / scale
  scale: number;              // > 0
}

export interface ScoreCalculator {
  calculate(rawError: number, scale: number): ScoreCalculationResult;
}

export interface ScoreFormatter {
  formatScore(scoreValue: number, rawError?: number, opts?: { includePercent?: boolean }): string;
  formatPercentError(percentValue: number): string;
  formatMilliseconds(msValue: number): string;
  formatSeconds(secondsValue: number, rawErrorMs?: number): string;
  formatTimeDeviation(deltaMs: number): string;
  formatSignedUnit(value: number): string;
}

export interface GameResult {
  gameId: string;
  rulesVersion: number;
  score: number;
  rawError: number;
  normalizedError: number;
  scale: number;
  unit: string;
  inputType: InputType;
  seed?: string | number;
  playedAt: string;           // ISO 8601
  summaryText: string;        // Mô tả chi tiết đã định dạng qua ScoreFormatter
  meta?: Record<string, unknown>;
}

export interface GameSession {
  roundId: number;
  gameId: string;
  rulesVersion: number;
  state: GameState;
  cancelReason: CancelReason | null;
  startedAt: number | null;   // performance.now()
  seed?: string | number;
  result: GameResult | null;
}

export interface GameModuleContext {
  complete(payload: {
    rawError: number;
    scale: number;
    unit: string;
    inputType: InputType;
    summaryText: string;
    meta?: Record<string, unknown>;
  }): void;
  invalidateToReady(feedbackText: string): void;
  cancel(reason: CancelReason): void;
  requestRender(): void;
}

export interface GameDefinition {
  id: string;                 // 'perfect-circle' | 'find-center' | 'perfect-second'
  legacyIndex?: number;       // 0 | 1 | 2 để ánh xạ dữ liệu cũ & prototype
  slug: string;
  rulesVersion: number;
  initialState: 'READY' | 'PLAYING'; // G01/G03: READY; G02: PLAYING
  accentColor: string;
  loadModule: () => Promise<{
    createController(ctx: GameModuleContext): {
      prepare(seed?: string | number): void;
      render(canvas: HTMLCanvasElement, session: GameSession): void;
      onPointerDown?(point: [number, number], inputType: InputType): void;
      onPointerMove?(point: [number, number]): void;
      onPointerUp?(point: [number, number]): void;
      onKeyDown?(key: string, repeat: boolean): void;
      onAction?(): void;      // Dùng cho nút Bắt đầu / Dừng của G03
      dispose(): void;
    };
  }>;
}

export interface GameEngine {
  getSession(): Readonly<GameSession>;
  start(): void;
  retry(): void;
  cancel(reason: CancelReason): void;
  subscribe(listener: (session: Readonly<GameSession>) => void): () => void;
  destroy(): void;
}

export interface StorageAdapter {
  isPersistent(): boolean;
  loadRecords(gameId: string, rulesVersion: number): RoundRecord[];
  loadPersonalBest(gameId: string, rulesVersion: number, inputGroup?: string): PersonalBestEntry | null;
  saveRound(record: RoundRecord): { savedToDisk: boolean; personalBestUpdated: boolean };
  clearGameData(gameId?: string): void;
}

export interface InputAdapter {
  attach(canvas: HTMLCanvasElement, handlers: {
    onStart: (pt: [number, number], inputType: InputType, pointerId: number) => void;
    onMove: (pt: [number, number], pointerId: number) => void;
    onEnd: (pt: [number, number], pointerId: number) => void;
    onCancel: (pointerId: number) => void;
  }): () => void; // Trả về hàm cleanup, kiểm tra nghiêm ngặt activePointerId
}

export interface GameRegistry {
  listMetadata(): readonly GameDefinition[];
  getBySlug(slug: string): GameDefinition | undefined;
  getByLegacyIndex(index: number): GameDefinition | undefined;
}
```

---

## 4. Phân tách: Cần Làm Ngay vs. Trì hoãn (Tránh Over-Engineering)

| Thành phần | Quyết định | Lý do |
|---|---|---|
| `ScoreCalculator` & `ScoreFormatter` | **Cần ngay (Stage 1)** | Giải quyết `TD-08` & `BUG-03`, dùng chung cho mọi game và unit test. |
| `GameEngine` (State Machine + `roundId`) | **Cần ngay (Stage 2)** | Chuẩn hóa vòng đời `READY/PLAYING/COMPLETED/CANCELLED` và chống rò rỉ callback. |
| `StorageAdapter` + Migration `v1 -> v2` | **Cần ngay (Stage 2)** | Đáp ứng giới hạn 20 lượt, tách Personal Best, lưu `rawError`, nút xóa dữ liệu. |
| `InputAdapter` (Pointer ID + Capture) | **Cần ngay (Stage 3)** | Giải quyết `TD-09` trước khi viết các game vẽ/kéo mới (G04, G05, G06). |
| `GameRegistry` với `loadModule` dynamic import | **Cần ngay (Stage 3)** | Nhẹ (~40 dòng), tạo ranh giới lazy-load ngay từ 3 game đầu để sẵn sàng cho 50–100 game. |
| Hệ thống Seed / Replay Challenge URL (`/vi/.../?seed=`) | **Trì hoãn cuối Phase 3 / Phase 4** | 3 game đầu chỉ cần `seed` tùy chọn ở G02; chưa cần engine chia sẻ replay phức tạp ngay lập tức. |
| Đa ngôn ngữ đầy đủ (`/en/` & `/vi/` i18n dictionary) | **Trì hoãn sang Phase 4 (MVP 10 game)** | Hiện chỉ cần không gắn cứng logic vào chuỗi tiếng Việt; việc dựng router đa ngôn ngữ nên làm đồng bộ khi chuẩn bị SEO công khai. |
| Backend Go API / Leaderboard thật | **Trì hoãn (Sau MVP)** | Theo PRD, chỉ xây khi có nhu cầu thực tế và cơ chế chống giả mạo phía server. |

---

## 5. Thứ tự Di trú Từng Bước (Incremental Migration — Không Rewrite Một Lần)

### Giai đoạn M1 — Hợp nhất Lõi Chấm điểm & Lưu trữ Thuần (Zero UI Risk)
- **Mục tiêu:** Xây `src/core/scoring/` (`ScoreCalculator`, `ScoreFormatter`) và `src/core/storage/` (`StorageAdapter`, `migration.ts`) kèm unit test Node đầy đủ.
- **Tương thích:** Giữ `src/lib/score.ts` làm re-export (hoặc facade) để `tests/score.test.mjs` tiếp tục chạy; giữ `public/prototype.html` hoạt động bình thường.
- **Definition of Done (DoD):** Unit test lõi đạt 100%, kiểm tra đầy đủ ca biên (`0`, `<0.01`, `99.995`, `NaN`, `Infinity`, `-0`, di trú `v1 -> v2` với `rawError: null`, giới hạn 20 lượt, fallback khi `localStorage` bị chặn).

### Giai đoạn M2 — Xây `GameEngine`, `InputAdapter` & Khung UI `GameShell`
- **Mục tiêu:** Xây máy trạng thái `GameEngine`, `InputAdapter` (siết `activePointerId`), và bộ component `GameShell` / `ResultPanel` / `CancelledPanel` tái tạo chính xác Playful UI & Game Focus Mode.
- **DoD:** Unit test chuyển trạng thái `GameEngine` đạt 100% (bao gồm `TAB_HIDDEN`, `POINTER_CANCELLED`, bảo vệ `roundId`); `tsc --noEmit` & `next build` PASS.

### Giai đoạn M3 — Di trú Từng Game theo Thứ tự Rủi ro Tăng dần (`G03 → G02 → G01`)
Theo đúng khuyến nghị trong PRD mục 9 (dễ đến khó):
1. **Di trú `G03 — Đếm 10 giây`** (`src/games/perfect-second/`): Không phụ thuộc tọa độ canvas phức tạp; kiểm chứng `GameEngine` + `ScoreCalculator` + phím tắt (có chặn `repeat`) + 3 lượt gần nhất.
2. **Di trú `G02 — Tìm tâm`** (`src/games/find-center/`): Kiểm chứng `InputAdapter`, hệ tọa độ chuẩn `1.000×1.000`, kéo-thả & phím mũi tên + `Enter`, bán kính ngẫu nhiên `200–350`.
3. **Di trú `G01 — Vẽ vòng tròn`** (`src/games/perfect-circle/`): Kiểm chứng `requestAnimationFrame` vẽ mượt, lọc trùng điểm, kiểm tra `x² + y² = R²`, tô đoạn lệch nhất và giới hạn hình học theo PRD.
- **DoD cho mỗi game:** Có bộ unit test `rules.test.ts` riêng, có route `/games/<slug>/` trong Next.js, và pass toàn bộ kịch bản E2E tương đương của game đó.

### Giai đoạn M4 — Chuyển Trỏ Điều hướng & Xử lý Tương thích Ngược `prototype.html`
- **Mục tiêu:** Chuyển các liên kết trên `src/app/page.tsx` và `MobileMenu.tsx` sang route mới (`/games/perfect-circle/`, `/games/find-center/`, `/games/perfect-second/`, `/best/`, `/rank/`).
- **Tương thích `public/prototype.html`:** Trong Phase 3 không xóa ngay đột ngột nếu còn test/bookmark cũ; có thể giữ redirect nhẹ từ `prototype.html?view=...` sang route mới hoặc đánh dấu deprecated trong một release chuyển tiếp trước khi gỡ bỏ hoàn toàn ở cuối Phase 3 / đầu Phase 4.
- **DoD:** Toàn bộ 158+ E2E test được cập nhật sang route mới (hoặc chạy song song trong giai đoạn chuyển tiếp) đều PASS; sửa `TD-05` (gom helper) và `TD-06` (Playwright cross-platform `npm` command).

---

## 6. Chiến lược Hoàn tác, Kiểm thử Hồi quy & Di trú Dữ liệu

### 6.1. Chiến lược Hoàn tác (Rollback Strategy)
- Vì M1–M3 xây dựng mã mới song song trong `src/core/`, `src/games/`, `src/components/game/` mà **không phá vỡ `public/prototype.html`**, nếu một game mới di trú gặp lỗi nghiêm trọng khi kiểm thử, chỉ cần trỏ link của riêng game đó trên `src/app/page.tsx` quay lại `prototype.html?view=<k>` (hoặc giữ feature flag theo từng `slug`) trong lúc sửa lỗi.
- Giữ ranh giới đọc `almost100.playful.v1` theo chế độ **chỉ đọc khi migrate** (không xóa ngay dữ liệu cũ ở bước đầu Phase 3) để nếu rollback về `prototype.html`, người dùng vẫn còn dữ liệu cũ.

### 6.2. Chiến lược Kiểm thử Hồi quy & Danh sách Test Cần Giữ lại
- **Unit tests bắt buộc giữ lại & mở rộng:**
  - Toàn bộ 8 test trong [tests/score.test.mjs](file:///d:/SourceCode/Test/AI/Almost100/tests/score.test.mjs) (chứng minh bất biến toán học `score(error, scale)`).
  - Toàn bộ 32 test `FORMAT-01` → `FORMAT-32` trong [tests/score-format.test.mjs](file:///d:/SourceCode/Test/AI/Almost100/tests/score-format.test.mjs) (bảo vệ định dạng `vi-VN`, `< 0,01%`, chặn giá trị ngoài `[0, 100]`, xử lý `NaN`/`Infinity`/`-0`).
- **Playwright E2E tests bắt buộc giữ lại (cập nhật URL khi bỏ `prototype.html` ở M4):**
  - `UI-01..UI-12` (trang chủ, tiêu đề, điều hướng, lỗi runtime/console/network).
  - `CANCEL-01..CANCEL-12` (máy trạng thái hủy lượt, `TAB_HIDDEN`, `POINTER_CANCELLED`, bảo vệ `roundId` với late `pointerup`, không ghi đè kỷ lục).
  - `PRECISION-01..PRECISION-08` (tính chính xác điểm số, `100,00%` chỉ khi `E=0`, `99,63%` ở ±37 ms, không `NaN`/`-0,00`).
  - `RESP-01..RESP-16` (ma trận 8 viewport, vùng chạm `>= 44×44`, không tràn ngang, Game Focus Mode, `MobileMenu` Escape focus).

### 6.3. Chiến lược Di trú `localStorage` (`almost100.playful.v1` → `v2`) — Thiết kế Đã Chốt (`P3-01.5`)
1. **Thực thi tường minh & không phá hủy:** Di trú được gọi tường minh qua `migrateLegacyV1()` (không tự chạy khi import module và chưa nối vào `prototype.html`/UI). Khóa nguồn `almost100.playful.v1` chỉ được đọc trong luồng di trú, tuyệt đối không sửa hay xóa; mọi thao tác ghi chỉ hướng tới `almost100.playful.v2`.
2. **Xác thực & phân tích thuần (`LegacyMigrationParser`):**
   - Kiểm tra root phải là mảng JSON hợp lệ (từ chối JSON lỗi, `null`, object, primitive).
   - Xác thực từng phần tử độc lập theo thứ tự lưu (cũ → mới) không ép kiểu ngầm: plain object có thuộc tính riêng `g` (số nguyên `0 | 1 | 2` ánh xạ `perfect-circle`, `find-center`, `perfect-second`) và `n` (số hữu hạn trong `[0, 100]`, chuẩn hóa `-0 → +0`). Bỏ qua phần tử lỗi nhưng giữ nguyên `sourceIndex` gốc của các bản ghi hợp lệ.
3. **Tách biệt mô hình dữ liệu Legacy khỏi `GameResult` hiện đại:**
   - Lưu bản ghi lịch sử cũ dưới dạng `LegacyScoreRecord` (`{ gameId, score, sourceIndex, source: 'legacy-v1' }`) trong phần `legacy` tùy chọn của tài liệu V2 (`{ schemaVersion: 2, groups, legacy }`), tách biệt hoàn toàn khỏi `groups` (`GameResult` / `RecordGroup`).
   - Không bao giờ suy ngược hay bịa đặt `rawError`, `normalizedError`, `scale`, `inputType`, `difficulty`, `rulesVersion`, `scoringVersion`, `playedAt`, hay `seed`; điểm `100` từ V1 được giữ như điểm lịch sử chưa xác minh, không chuyển thành `isPerfect: true` và không đưa qua `createGameResult` / `evaluateRecord` / `compareGameResults`.
4. **Quy tắc giữ lịch sử & kỷ lục cá nhân Legacy:**
   - Tính `best` từ **toàn bộ** bản ghi hợp lệ của từng game trước khi cắt lịch sử; khi bằng điểm nhau, giữ lần xuất hiện sớm nhất (`sourceIndex` nhỏ nhất).
   - Giữ tối đa `20` lần thử hợp lệ mới nhất theo từng game, sắp xếp mới nhất trước (`sourceIndex` giảm dần), giữ nguyên các lần trùng điểm hợp lệ và lưu `best` độc lập với cửa sổ `20` lượt.
5. **Tính lũy đẳng (Idempotency), Bảo vệ Đích & Chống tái nhập sau khi xóa:**
   - Dữ liệu di trú và dấu hoàn tất (`status: 'completed'`) được ghi nguyên khối trong cùng một lần ghi `almost100.playful.v2`; không đánh dấu hoàn tất khi nguồn thiếu/hỏng/rỗng hoặc khi ghi thất bại. Di trú thành công là nhập một lần từ snapshot V1 tại thời điểm di trú — các thay đổi V1 về sau không được nhập lại.
   - Bảo vệ các tài liệu có `schemaVersion !== 2`, `legacy.migrationVersion !== 1`, `legacy.sourceVersion !== 1`, hoặc metadata `legacy` không hợp lệ (`protected-target`); đọc lại đích trước khi commit để phát hiện thay đổi đồng thời (`conflict`, lưu ý `localStorage` không có compare-and-swap giao dịch giữa các tab).
   - Dữ liệu legacy sống sót qua `saveResult` và `clearGroup` hiện đại. Khi người dùng xóa dữ liệu legacy (`clearLegacyHistory()` hoặc `clearAll()` trên tài liệu đã di trú), hệ thống giữ lại dấu triệt tiêu tối thiểu (`status: 'cleared'`, `games: []`, `importedCount: 0`, `skippedCount: 0`) trong V2 để không tự động tái nhập từ V1 sau khi tải lại trang. Đọc dữ liệu legacy qua `getLegacyHistory(gameId)`, `getLegacyBest(gameId)`, `getMigrationStatus()` luôn trả về bản sao phòng vệ.

---

## 7. Đề xuất Chia Nhiệm vụ Phase 3

| Mã Task | Tên nhiệm vụ đề xuất | Phạm vi chính | Nợ kỹ thuật được đóng |
|---|---|---|---|
| `P3-01` | Core Scoring & Storage Foundation | `ScoreCalculator`, `ScoreFormatter`, `StorageAdapter`, migration `v1->v2`, unit test | `TD-07`, `TD-08`, `BUG-03` |
| `P3-02` | Core GameEngine, InputAdapter & Shared Shell | `GameEngine`, `InputAdapter`, `GameShell`, `ResultPanel`, `CancelledPanel` | `TD-09`, `TD-11` (DOM), `TD-12` (một phần) |
| `P3-03` | Migrate G03 (`perfect-second`) | Module `src/games/perfect-second/`, phím tắt + `repeat` guard, 3 lượt gần nhất | `BUG-04` (G03) |
| `P3-04` | Migrate G02 (`find-center`) | Module `src/games/find-center/`, lưới `1.000×1.000`, R `200–350`, kéo-thả & phím mũi tên | `BUG-04` (G02) |
| `P3-05` | Migrate G01 (`perfect-circle`) | Module `src/games/perfect-circle/`, `x²+y²=R²`, `rAF` canvas, tô đoạn lệch nhất | `BUG-04` (G01), `TD-11` (Canvas) |
| `P3-06` | Routing, Lazy Loading & Legacy Cutover | `/games/[slug]/`, `/best/`, `/rank/`, `GameRegistry`, gỡ phụ thuộc `prototype.html` | `TD-10`, `TD-13` (URL) |
| `P3-07` | Test Infrastructure & CI Portability Cleanup | Gom helper E2E, `playwright.config.ts` cross-platform, xác minh regression toàn bộ | `TD-05`, `TD-06`, `TD-14` |
