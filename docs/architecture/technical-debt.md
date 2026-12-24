# Sổ theo dõi Nợ Kỹ thuật & Lỗi tồn đọng — Almost100 (AUD-14)

- **Dự án:** Almost100 (`almost100@0.2.0`)
- **Giai đoạn:** Phase 3 — Final Audit & Closure (`P3-08`)
- **Ngày cập nhật:** 2026-12-24
- **Nguyên tắc:** Trạng thái các mục nợ kỹ thuật được cập nhật trung thực theo bằng chứng mã nguồn và kết quả kiểm thử thực tế tại `P3-08`.

---

## 1. Tóm tắt Trạng thái Nợ Kỹ thuật & Sự cố Review

| ID | Tiêu đề | Mức độ | Trạng thái (`P3-07`) | Ghi chú xác minh |
|---|---|---|---|---|
| `BUG-01` | Xác minh chuyển tab trình duyệt thật (`document.hidden`) | Medium | **Partially Resolved / Manual QA Open** | Listener đã tích hợp vào `useGameEngine`; E2E tự động dùng `simulateVisibilityHidden()`, xác minh tab thật trên thiết bị thật đang `NOT RUN` trong `docs/testing/manual-device-qa.md`. |
| `BUG-03` | Schema `localStorage`, thiếu `rawError` & so sánh kỷ lục | High | **Closed** | Đã giải quyết qua `almost100.playful.v2`, `GameResult`, `RecordComparator`, `StorageAdapter`, `LegacyMigration` và trang `/vi/best/` (P3-01, P3-06, xác minh static P3-07). |
| `BUG-04` | Chênh lệch gameplay G01–G03 so với PRD | Medium | **Closed (G01–G03)** | Đã di trú G03 (`P3-03`), G02 (`P3-04`), G01 (`P3-05`) sang lưới `1000×1000`, kiểm tra `x²+y²=R²`, bán kính ngẫu nhiên `200–350`, bàn phím G02/G03, và minh họa sai lệch đầy đủ. (G04–G10 thuộc Phase 4). |
| `TD-05` | Trùng lặp helper kiểm thử & danh sách route E2E | Low | **Closed** | Đã gom về `tests/e2e/helpers/` (`routes.ts`, `runtime.ts`, `screenshots.ts`, `canvas.ts`, `interaction.ts`, `storage.ts`, `responsive.ts`), tách biệt helper legacy ở `gameplay.ts`. |
| `TD-06` | Lệnh Playwright `webServer` gắn cứng `npm.exe` | Medium | **Closed (Windows verified; POSIX by inspection / CI pending)** | `playwright.config.ts` chuyển sang `node ./node_modules/next/dist/bin/next dev ...` độc lập shell/NVM; `playwright.static.config.ts` dùng `node scripts/static-server.mjs`. Thực thi Linux/macOS chờ runner thực tế (`.github/workflows/verify.yml`). |
| `TD-07` | Cảnh báo Node `[MODULE_TYPELESS_PACKAGE_JSON]` | Low | **Closed** | Đã giải quyết tối thiểu bằng `src/package.json` (`{ "type": "module" }`), giữ nguyên tương thích CommonJS của `public/score-format.js` & legacy tests; `0` cảnh báo trong `npm run test` và không phát sinh tệp thừa trong `out/`. |
| `TD-08` | Trùng lặp logic tính điểm giữa `src/lib/score.ts` và `prototype.html` | High | **Closed** | Toàn bộ trò chơi dùng duy nhất `ScoreCalculator` qua `GameEngine.complete()` -> `createGameResult()`; `prototype.html` đã tách khỏi production `out/`. |
| `TD-09` | Kiểm tra nhất quán `activePointerId` trong pointer events G01 | Medium | **Closed** | `InputAdapter` kiểm tra nghiêm ngặt `isPrimary` và `activePointerId` cùng `setPointerCapture`/release an toàn. |
| `TD-10` | Kiến trúc nguyên khối `prototype.html` & trùng lặp CSS/Mascot | High | **Closed** | Đã tách thành `src/core/`, `src/games/`, `src/components/game/`, `src/components/site/` và gỡ `prototype.html` khỏi `public/`/`out/`. |
| `TD-11` | Tái tạo DOM toàn phần & vẽ lại canvas mọi `pointermove` | Medium | **Closed** | React component tách canvas khỏi panel điều khiển; `CanvasSurface` gom vẽ theo `requestAnimationFrame`. |
| `TD-12` | Hạn chế Accessibility trên `<canvas>` & nhất quán ngữ nghĩa Brand | Medium | **Partially Closed / Pointer Drawing Limitation Open** | Đã bổ sung `role="img"`, `aria-label`, `tabIndex={0}` + điều khiển phím cho G02/G03, `SiteHeader` đồng bộ, dialog focus trap, `input:focus-visible`. Hạn chế bản chất: G01 (`Vẽ vòng tròn`) vẫn yêu cầu thao tác vẽ pointer (`mouse`/`touch`/`pen`). |
| `TD-13` | Điều hướng query-string thiếu URL riêng & SEO/i18n đầy đủ | High | **Partially Closed (Phase 3 Routes Done; Phase 4 SEO/i18n Open)** | Đã tách 6 route tĩnh riêng biệt kèm title/meta tiếng Việt và `noindex` cho `/vi/best/`. Sitemap, `robots.txt`, `canonical`, Open Graph và song ngữ `/en/` thuộc Phase 4. |
| `TD-14` | Độ trễ cố định (`waitForTimeout`) và test phụ thuộc thời gian thực | Low | **Closed** | Đã thay 11/13 lệnh `waitForTimeout` tùy tiện bằng `waitForCanvasResizeSettlement`, `waitForAnimationFrames` và web-first assertions; chỉ giữ lại độ trễ bắt buộc cho smoke test thời gian thực G03 (`PS-E2E-02`, `G03-02`, `STATIC-XB-02`), settle gesture CDP (`150 ms` sau `touchEnd`/`touchCancel`), và script thủ công `tests/manual/real-tab-switch.mjs`. |
| `ISSUE-P3-10` | Static export normalizer xử lý tệp ngoài phạm vi RSC | Medium | **Closed** | Đã siết `scripts/normalize-export-segments-lib.mjs` chỉ nhận tệp văn bản RSC segment hợp lệ (`__PAGE__.txt`, `__DEFAULT__.txt`, `_tree.txt`, `_head.txt`, `_full.txt`), chặn asset ngoài RSC, bỏ qua symlink, phát hiện xung đột, giữ tính lũy đẳng và thêm 8 unit test. |
| `ISSUE-P3-11` | Thiếu script & bộ test xác minh production static `out/` trong review | High | **Closed** | Đã tạo `scripts/static-server.mjs`, `scripts/run-static-tests.mjs`, `playwright.static.config.ts`, `tests/static/*.spec.ts` (44 tests), và lệnh `npm run test:static` + `npm run check:release`. |
| `ISSUE-P3-12` | Tính di động hạ tầng test, helper & độ ổn định | Medium | **Closed (Local Win11 verified; POSIX/Firefox/WebKit pending)** | Đã loại bỏ phụ thuộc `npm.exe`, gom helper, chuẩn hóa timing, chạy `--repeat-each=3` đạt `132/132 PASS`, tạo `audit:static` và CI workflow `.github/workflows/verify.yml`. |
| `MED-P308-01` | Nguy cơ bỏ sót âm tính giả khi kiểm tra eager-loading (`OBS-P3-14`) | Medium | **Closed** | `scripts/audit-static-lib.mjs` giải mã escape `\xXX`/`\uXXXX` của SWC/Terser và kiểm tra chuỗi đặc thù của cả 3 game trên mọi JS chunk của `/`, kèm 3 unit test (`tests/audit-static.test.mjs`). |
| `OBS-P3-16` | Đường dẫn lỗi tải controller bất đồng bộ gán `controller = null` mà chưa có UI khôi phục rõ ràng (`useGameEngine.ts`) | Medium | **Open (Pending — Recorded in P4-01)** | Ở [src/hooks/useGameEngine.ts#L139-L158](file:///d:/SourceCode/Test/AI/Almost100/src/hooks/useGameEngine.ts#L139-L158), `.catch()` chỉ gọi `setController(null)` mà không đặt thông báo lỗi khôi phục hoặc nút thử tải lại. Ít tác động ở G01–G03 (hiện truyền đồng bộ `controllerFactory`), nhưng quan trọng khi mở rộng lazy-load cho G04–G10 / `/vi/[slug]/`. |

---

## 2. Hạn chế Còn tồn đọng Chuyển tiếp

1. **Kiểm thử trên thiết bị vật lý (`BUG-01`, `OBS-P3-15`, `docs/testing/manual-device-qa.md`):** Toàn bộ kiểm thử tự động thực hiện trên Chromium headless mô phỏng trên Windows 11. Windows Chrome/Edge, Android Chrome, iPhone Safari, stylus, chuyển tab thật và clipboard thực tế hiện ở trạng thái **`NOT RUN`**.
2. **Trình duyệt Firefox & WebKit:** Chưa được cài đặt trong môi trường Windows 11 cục bộ (`NOT RUN — ENVIRONMENT LIMITATION`). Bộ smoke test di động không dùng CDP (`tests/static/cross-browser-smoke.spec.ts`) đã sẵn sàng khi cài thêm binary.
3. **Thực thi CI Ubuntu từ xa (`OBS-P3-13`):** `.github/workflows/verify.yml` đã sẵn sàng nhưng chưa được chạy trên GitHub Actions runner thật.
4. **Mở rộng Phase 4:** G04–G10, SEO đầy đủ (`sitemap.xml`, `robots.txt`, canonical, Open Graph), và đa ngôn ngữ `/en/` chưa thuộc phạm vi Phase 3.
5. **Tệp `public/score-format.js`:** Vẫn giữ nguyên trong `public/` (không liên kết từ UI/HTML production) để duy trì nguyên vẹn các unit test parity hiện có (`tests/score-format.test.mjs`, `tests/scoring-formatter-parity.test.mjs`).
