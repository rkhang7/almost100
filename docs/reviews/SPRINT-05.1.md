# Báo cáo Nghiệm thu SPRINT 05.1 — Encoding Recovery, Complete Localization & Release Stabilization

- **Dự án:** Almost100 (`almost100@0.2.0`)
- **Môi trường:** Windows 11, PowerShell 5.1, NVM, Node.js `v24.24.0`, `npm.exe`
- **Trạng thái kiểm tra:**
  - `npm.exe run test`: **847/847 PASS** (bao gồm 3 unit test mới trong `tests/sprint-05-1-localization.test.mjs`)
  - `npm.exe run build`: **PASS** (**30/30 static pages**, normalized **27** Windows RSC segment files trong `out/`)
  - `npm.exe run check:encoding`: **PASS** (**396 file** bao gồm `out/*.html`, **0** lỗi mojibake/UTF-8)
  - `npm.exe run typecheck`: **PASS** (**0** lỗi TypeScript)
  - `npm.exe run test:static -- tests/static/sprint-05-1-localization.spec.ts tests/static/sprint-05-i18n-seo.spec.ts`: **12/12 PASS** (desktop & mobile Chromium, 13.3s)

---

## 1. Khôi phục mã nguồn lỗi encoding (Task 1)
- Đã quét toàn bộ repository (`src/`, `scripts/`, `tests/`) và xác nhận đúng **31 file** dưới `src/app/(vi)/...` bị lỗi mojibake (UTF-8 đọc sai thành CP1252/Latin1).
- Đã khôi phục sạch toàn bộ **31/31 file** từ lịch sử Git chuẩn UTF-8 (`78400f4`), giữ nguyên điều chỉnh import tương đối của Sprint 05:
  - `src/app/(vi)/dev/{circle-magnifier-harness,engine-harness}/page.dev.tsx`
  - `src/app/(vi)/vi/best/{EmptyRecords,LegacyHistorySection,PersonalBestSummary,PersonalRecords,RecentHistoryList,RecordGameCard,RecordGroupSelector,StorageStatusBanner}.tsx`
  - `src/app/(vi)/vi/color-match/ColorMatchGame.tsx`
  - `src/app/(vi)/vi/find-center/{CenterExpandedModal,CenterResult,CenterZoomDetail,FindCenterGame,RecentCenterAttempts}.tsx`
  - `src/app/(vi)/vi/invisible-ball/InvisibleBallGame.tsx`
  - `src/app/(vi)/vi/perfect-angle/PerfectAngleGame.tsx`
  - `src/app/(vi)/vi/perfect-circle/{CircleDeviationDetail,CircleExpandedModal,CircleMagnifierPanel,PerfectCircleGame,RecentCircleAttempts}.tsx`
  - `src/app/(vi)/vi/perfect-fill/PerfectFillGame.tsx`
  - `src/app/(vi)/vi/perfect-line/PerfectLineGame.tsx`
  - `src/app/(vi)/vi/perfect-second/{PerfectSecondGame,RecentAttempts,TimerSurface,TimingDeviation}.tsx`
  - `src/app/(vi)/vi/same-size/SameSizeGame.tsx`
  - `src/app/(vi)/vi/split-in-half/SplitInHalfGame.tsx`
- Đã tạo `scripts/check-encoding.mjs` và tích hợp `npm run check:encoding` vào `npm run check` (chạy sau `build` để kiểm tra cả mã nguồn và `out/*.html`).

## 2. Bản địa hóa UI dùng chung & trang Kỷ lục (Task 2)
- Chuyển đổi các component dùng chung sang `useLocale()` / `useDictionary()`:
  - `src/components/game/{CancelledPanel,ResultActions,ResultCardModal,ResultPanel,ResultScore}.tsx`
  - `src/app/(vi)/vi/best/{ClearHistoryDialog,EmptyRecords,PersonalBestSummary,PersonalRecords,RecentHistoryList,RecordGameCard,RecordGroupSelector,StorageStatusBanner}.tsx`
- Bảo toàn 1 implementation cho mỗi trò chơi, không thay đổi công thức chấm điểm, `GameEngine`, quy tắc `rawError === 0` mới đạt `100%`, hay cấu trúc `localStorage` (`almost100.playful.v2`).

## 3. Kiểm thử hồi quy mới (Task 3)
- `tests/sprint-05-1-localization.test.mjs`: Kiểm tra parity của dictionary `vi`/`en` cho cả 10 game, zero mojibake, và `ScoreFormatter` (`vi-VN` dấu phẩy vs `en-US` dấu chấm).
- `tests/static/sprint-05-1-localization.spec.ts`: Kiểm tra toàn bộ **26 route công khai** trả về HTTP 200, đúng `lang` (`vi` / `en`), không có ký tự mojibake, `/en/best/` và `/vi/best/` hiển thị đúng tiêu đề, và chuyển đổi ngôn ngữ trên cả 10 game.

## 4. Hạn chế còn lại & bước tiếp theo
- Chưa chạy toàn bộ suite `npm run check:release` (đã chạy xanh `test`, `build`, `check:encoding`, `typecheck` và bộ static localization/SEO mới; các suite E2E/static legacy cũ giả định 13 route và script chụp ảnh hàng loạt `docs/screenshots/sprint-05-1/` chưa được thực hiện trong lượt này).
- Một số chuỗi chi tiết bên trong riêng từng file `*Game.tsx` (10 game) và `resultCardCanvas.ts` có thể tiếp tục được bản địa hóa sâu hơn khi chuyển sang vòng release tiếp theo.
