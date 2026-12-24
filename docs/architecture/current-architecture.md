# Kiến trúc Hiện tại của Almost100 (Phase 3 — P3-08 Closure)

- **Dự án:** Almost100 (`almost100@0.2.0`)
- **Giai đoạn:** Phase 3 Closure (`P3-08`) + Phase 4 Gameplay Interaction & Input Safety (`P4-02.1`)
- **Ngày cập nhật:** 2026-12-24
- **Phạm vi:** Phản ánh kiến trúc mô-đun hoàn chỉnh của 3 trò chơi đầu, hệ thống lưu trữ V2 + di trú V1, static export `out/` gồm 6 route công khai, các quy tắc an toàn đầu vào & phân cấp nút hành động (`P4-02.1`), và hạ tầng kiểm thử dev + static production.

---

## 1. Cấu trúc Thư mục Dự án

*(Loại trừ `node_modules/`, `.next/`, `out/`, `.git/`, `test-results/`, `playwright-report/`)*

```text
Almost100/
├── .github/workflows/verify.yml          # CI workflow (Ubuntu, Node 24, Chromium)
├── .gitignore
├── AGENTS.md
├── next-env.d.ts
├── next.config.mjs                       # Static export + .dev.tsx isolation + dev watchOptions
├── package-lock.json
├── package.json                          # Script dev/build/preview/test/test:e2e/test:static/audit:static/check:release
├── playwright.config.ts                  # Dev + legacy fixture E2E config (portable Node launches)
├── playwright.static.config.ts           # Production out/ verification config (+ opt-in cross-browser)
├── postcss.config.mjs
├── README.md
├── tsconfig.json
├── public/
│   └── score-format.js                   # Unlinked legacy formatter kept for unit parity tests
├── scripts/
│   ├── audit-static.mjs                  # Static bundle/gzip & local route performance audit
│   ├── audit-static-lib.mjs              # JS escape decoding & eager-loading detector helpers
│   ├── normalize-export-segments.mjs     # CLI entrypoint normalizing Windows RSC segment files
│   ├── normalize-export-segments-lib.mjs # Pure/guarded RSC segment normalizer helpers
│   ├── run-static-tests.mjs              # Validates out/, manages ephemeral static server for test:static
│   ├── static-server.mjs                 # Local preview CLI (npm run preview)
│   └── static-server-lib.mjs             # Hardened Node built-in static HTTP server for out/
├── src/
│   ├── package.json                      # { "type": "module" } for native Node TS unit tests
│   ├── app/
│   │   ├── globals.css
│   │   ├── layout.tsx                    # HTML lang="vi", viewport zoom enabled
│   │   ├── page.tsx                      # Playful homepage (lazy-linked, zero eager game chunks)
│   │   ├── dev/engine-harness/page.dev.tsx # Dev-only harness (excluded from out/)
│   │   └── vi/
│   │       ├── about/                    # /vi/about/
│   │       ├── best/                     # /vi/best/ (noindex, nofollow)
│   │       ├── find-center/              # /vi/find-center/ (G02)
│   │       ├── perfect-circle/           # /vi/perfect-circle/ (G01)
│   │       └── perfect-second/           # /vi/perfect-second/ (G03)
│   ├── components/
│   │   ├── game/                         # GameShell, CanvasSurface, ResultPanel, CancelledPanel, GameHeader, StorageNotice
│   │   ├── layout/MobileMenu.tsx
│   │   └── site/                         # SiteHeader, SiteFooter, GameCard, GameCardBestSlot, GameMascot, GameNavigation, HomeStorageBanner, StorageBootstrap
│   ├── core/
│   │   ├── engine/                       # Pure GameEngine & GameSession state machine
│   │   ├── input/                        # Pure coordinate mapping & InputAdapter
│   │   ├── results/                      # Canonical GameResult & RecordComparator (BigInt tie-breaks)
│   │   ├── scoring/                      # ScoreCalculator & ScoreFormatter
│   │   └── storage/                      # StorageAdapter, LocalStorageAdapter, MemoryStorageAdapter, LegacyMigration, AppStorageSession
│   ├── games/
│   │   ├── registry.ts                   # Immutable GameRegistry driving routes, cards & cross-game nav
│   │   ├── perfect-circle/               # Pure G01 rules, validation, sampling, geometry, renderer, controller
│   │   ├── find-center/                  # Pure G02 rules, seeded challenge, geometry, renderer, controller
│   │   └── perfect-second/               # Pure G03 rules, feedback, controller
│   ├── hooks/                            # useGameEngine, useAppStorage
│   ├── lib/                              # gameNavigation, records, score facade
│   └── test-harness/                     # DemoGameController (dev-only)
├── tests/
│   ├── *.test.mjs                        # Node native unit test suites
│   ├── fixtures/legacy/                  # Isolated prototype.html, score-format.js & fixture server (127.0.0.1:3101)
│   ├── manual/                           # real-tab-switch.mjs manual probe
│   ├── e2e/                              # Dev + legacy fixture Playwright E2E suites & consolidated helpers
│   └── static/                           # Production static export verification suites (routes, assets, nav, gameplay, records, migration, a11y/responsive, cross-browser smoke)
└── docs/
    ├── Almost100-Phase-0-PRD.md
    ├── architecture/
    ├── reviews/
    ├── screenshots/
    └── testing/
        ├── manual-device-qa.md
        └── metrics/static-audit.json
```

---

## 2. Kiến trúc Phân tầng & Ranh giới

1. **Lõi thuần TypeScript (`src/core/` & `src/games/*/`):**
   - Hoàn toàn độc lập với React/Next.js/DOM (chỉ `InputAdapter.ts` và `LocalStorageAdapter.ts` tương tác trình duyệt khi được gọi phía client).
   - `ScoreCalculator` bảo đảm bất biến duy nhất: `rawError === 0` mới đạt `100,00%`, mọi sai số dương kẹp tối đa `99,99%`.
   - `GameResult` + `RecordComparator` tách nhóm theo `(gameId, rulesVersion, scoringVersion, difficulty, inputType, unit)`, so sánh trực tiếp theo sai số chuẩn hóa gốc (kèm `BigInt` cross-multiplication khi underflow).
   - `StorageAdapter` lưu trữ có bảo vệ ở khóa `almost100.playful.v2` (tối đa 20 lượt/nhóm, kỷ lục độc lập, chống ghi đè dữ liệu hỏng/tương lai/xung đột tab, di trú idempotent từ `almost100.playful.v1` không làm mất dữ liệu cũ).

2. **Tách UI & Tối ưu Static Export (`src/components/`, `src/app/`):**
   - 6 route tĩnh thực tế: `/`, `/vi/perfect-circle/`, `/vi/find-center/`, `/vi/perfect-second/`, `/vi/best/`, `/vi/about/`.
   - Route `/dev/engine-harness/page.dev.tsx` chỉ tồn tại ở `PHASE_DEVELOPMENT_SERVER` (`next dev`), bị loại hoàn toàn khỏi `out/`.
   - `prototype.html` đã được gỡ khỏi `public/` và cô lập trong `tests/fixtures/legacy/` (cổng `3101`) cho kiểm thử đối chiếu.
   - Các `<Link prefetch={false}>` trên trang chủ/header/footer ngăn trình duyệt tải trước toàn bộ JS trò chơi khi chỉ mở `/`.

3. **Hạ tầng Build, Preview & Kiểm chứng Production (`scripts/` & `tests/static/`):**
   - `scripts/normalize-export-segments.mjs`: chỉ chuẩn hóa các tệp văn bản RSC segment hợp lệ (`__PAGE__.txt`, `__DEFAULT__.txt`, `_tree.txt`, `_head.txt`, `_full.txt`) bên trong thư mục `__next.*` trên Windows, từ chối asset không liên quan, không theo symlink ra ngoài `out/`, phát hiện xung đột và giữ tính lũy đẳng.
   - `scripts/static-server.mjs`: phục vụ cục bộ thư mục `out/` qua `127.0.0.1` bằng Node built-in (hỗ trợ ephemeral port, `index.html`, trailing slash, query string, chặn traversal/dotfile/`.env`/symlink).
   - `npm run test:static` kiểm chứng toàn diện chính thư mục `out/` qua HTTP tĩnh độc lập với `next dev`.
   - `npm run audit:static` đo dung lượng raw/gzip và thông số tải trang cục bộ ra `docs/testing/metrics/static-audit.json`.

---

## 3. Quy tắc Tương tác & An toàn Đầu vào (`P4-02.1`)

1. **Phân cấp nút `Hủy lượt` trong `GameShell` (`ISSUE-P4-01`):**
   - Nút `Hủy lượt` (`data-testid="cancel-round-btn"`) luôn sử dụng kiểu phụ `styles.secondaryBtn` (nền trắng `#fff`, chữ mực `#231a42`, vùng chạm tối thiểu `44×44 CSS px`) ở mọi trò chơi và mọi trạng thái (`READY` ở G01/G03, `PLAYING` ở G01/G02/G03).
   - Kiểu nút tím chính `styles.primaryBtn` chỉ dành cho các hành động chính hợp lệ: `Bắt đầu`, `Dừng`, `Chơi lại` và `Thử lại`.

2. **Chống kích hoạt đúp nhanh `< 150 ms` ở G03 Đếm 10 giây (`ISSUE-P4-02`):**
   - Tại `src/games/perfect-second/rules.ts` và `PerfectSecondController.ts`, hằng số `MIN_STOP_INTERVAL_MS = 150` được áp dụng tại điểm điều phối duy nhất `PerfectSecondController.handleInputTrigger()` khi `state === 'PLAYING'`.
   - Nếu lần kích hoạt dừng cùng phương thức nhập xảy ra với `elapsedMs = stopTime - startedAt < 150` (theo nguồn thời gian đơn điệu `GameClock.now()` / `performance.now()`), yêu cầu dừng bị bỏ qua (`return false`): bộ đếm tiếp tục từ `startedAt` gốc, không trừ `150 ms` khỏi kết quả cuối, không đặt `setTimeout` nhân tạo và không ghi kết quả hay cập nhật kỷ lục/lịch sử.
   - Các lần dừng hợp lệ với `elapsedMs >= 150` được chấm nguyên vẹn theo công thức chuẩn (`targetMs = 10.000 ms`, `100,00%` chỉ khi `rawError === 0`).
   - Đổi thiết bị nhập (`INPUT_CHANGED`), hủy lượt (`USER_CANCELLED`), ẩn tab (`TAB_HIDDEN`), mất tiêu điểm (`WINDOW_BLUR`), hủy pointer (`POINTER_CANCELLED`) và `controller.dispose()` vẫn có hiệu lực ngay cả trong khoảng `150 ms` đầu tiên.
   - Mỗi lần `retry()` hoặc `prepare()` tạo `roundId` và mốc `startedAt` mới với cửa sổ bảo vệ `150 ms` độc lập.
   - Bộ kiểm thử hồi quy tương ứng nằm tại `tests/perfect-second-input-guard.test.mjs` (`INPUT-01..15`) và `tests/e2e/interaction/` (`INT-01..18`).
