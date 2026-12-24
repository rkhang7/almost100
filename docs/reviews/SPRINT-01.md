# Báo cáo Nghiệm thu SPRINT 01 — Hoàn thiện Core Gameplay UX & Sharing

- **Dự án:** Almost100 (`almost100@0.2.0`)
- **Môi trường:** macOS ARM64, Node.js `v24.24.0` (NVM), `zsh`
- **Phạm vi:** Xác minh G02 còn lại, biểu đồ độ lệch thời gian G03, hiệu ứng kết quả dùng chung, tinh chỉnh UX cả 3 game, hệ thống chia sẻ & thẻ PNG 1080×1080, liên kết thử thách bạn bè G02 (`?v=1&seed=...`), kiểm thử tự động và kiểm tra responsive.

---

## 1. Tính năng đã hoàn thành

1. **Xác minh G02 Tìm tâm (`find-center`)**
   - Đã chạy toàn bộ `73` unit tests G02 (`find-center-controller`, `find-center-rules`, `find-center-visual-analysis`) → **73/73 PASS**.
   - Đã chạy bộ Playwright G02 (`tests/e2e/find-center/` + `tests/e2e/center-visual/`): `54/56` pass ngay lần đầu; phát hiện `FC-E2E-06` giữ assertion cũ `'Phóng đại'` trước khi `P4-02.4B` đổi nhãn sang `'Tự động · 8×'`. Đã cập nhật assertion phù hợp UX mới.

2. **Biểu đồ độ lệch thời gian G03 (`TimingDeviation`)**
   - Module thuần `src/games/perfect-second/timingChart.ts` (`buildTimingChartModel`, `selectTimingChartRangeMs`): tâm là mốc `10,000 s` (`0.5`), sớm bên trái (`< 0.5`), muộn bên phải (`> 0.5`), thang đối xứng thích ứng (`10 ms` → `10 s` và bội số `5 s` cho sai số rất lớn), không phóng đại sai số giả.
   - SVG responsive, gọn nhẹ, có `role="img"` và `aria-label` tiếng Việt, chỉ hiển thị sau khi `COMPLETED` (không rò rỉ thông tin khi `PLAYING`).

3. **Hiệu ứng kết quả dùng chung**
   - `src/components/game/resultAnimations.ts`: phân tầng `'normal' | 'personal-best' | 'high-score' | 'near-perfect' | 'perfect'`. **Bảo toàn bất biến:** chỉ trả về `'perfect'` khi `result.isPerfect === true && result.rawError === 0`.
   - `src/components/game/PerfectConfetti.tsx`: confetti Canvas nhẹ (~1,4s), `pointer-events: none`, tự dọn `requestAnimationFrame`, tắt hoàn toàn khi `prefers-reduced-motion: reduce`.
   - CSS animations ngắn trong `GameShell.module.css` có `@media (prefers-reduced-motion: reduce)` và gắn `key={animationKey}` ổn định để không phát lại khi sao chép hay re-render.

4. **Tinh chỉnh UX cho cả 3 game**
   - Cải thiện thông điệp phản hồi G03 dưới `90%` (`rawError >= 1000 ms`) có hướng dẫn sớm/muộn rõ ràng.
   - Giữ nút `Chơi lại` là hành động chính, vùng chạm tối thiểu `44×44 CSS px`, phân biệt kỷ lục cá nhân và lượt liền trước.

5. **Chia sẻ kết quả & Thẻ thành tích PNG 1080×1080**
   - `src/lib/shareResult.ts`: kiểm tra hostname an toàn (từ chối `localhost`, `127.0.0.1`, `::1`, LAN riêng, `file:`, credentials), định dạng văn bản tiếng Việt chuẩn, hỗ trợ Web Share API + xử lý `AbortError` nhẹ nhàng + fallback Clipboard / sao chép thủ công.
   - `src/lib/resultCardLayout.ts` & `src/lib/resultCardCanvas.ts`: vẽ thẻ PNG `1080×1080` bằng Canvas thuần trình duyệt theo phong cách Playful, xử lý tràn dòng tiếng Việt, minh họa G01/G02 (không lộ tọa độ tâm thử thách)/G03.
   - `src/components/game/ResultCardModal.tsx`: tải lười bằng dynamic `import()` khi người dùng mở dialog nên không làm tăng JS eager trên trang chủ (`0` eager game chunks).

6. **Liên kết thử thách bạn bè G02**
   - `src/games/find-center/challengeLink.ts`: phân tích và kiểm tra nghiêm ngặt `?v=1&seed=<seed>` (từ chối version lạ, trùng tham số, seed rỗng / quá 32 ký tự / ký tự lạ), không bao giờ chứa tọa độ tâm thật trong URL.
   - Tích hợp trong `FindCenterGame.tsx`: hiển thị banner `Thử thách bạn bè · Mã đề #<seed>`, giữ cùng mã đề khi `Chơi lại`, có nút `Chơi ngẫu nhiên` xóa query param, và thông báo tiếng Việt lịch sự khi gặp liên kết lỗi.

---

## 2. Tệp tạo mới & chỉnh sửa

### Tạo mới
- `src/games/perfect-second/timingChart.ts`
- `src/components/game/resultAnimations.ts`
- `src/components/game/PerfectConfetti.tsx`
- `src/components/game/ResultCardModal.tsx`
- `src/lib/shareResult.ts`
- `src/lib/resultCardLayout.ts`
- `src/lib/resultCardCanvas.ts`
- `src/games/find-center/challengeLink.ts`
- `tests/sprint-01.test.mjs`
- `tests/e2e/sprint-01/sprint-01.spec.ts`
- `docs/screenshots/sprint-01/` (`g03-result-timing-chart.png`, `sample-card-g03-1080x1080.png`, `g02-challenge-mode.png`)

### Chỉnh sửa
- `src/games/perfect-second/index.ts`, `src/games/perfect-second/feedback.ts`
- `src/app/vi/perfect-second/TimingDeviation.tsx`, `src/app/vi/perfect-second/PerfectSecondGame.tsx`, `src/app/vi/perfect-second/PerfectSecondGame.module.css`
- `src/games/find-center/index.ts`, `src/app/vi/find-center/FindCenterGame.tsx`
- `src/components/game/index.ts`, `src/components/game/GameShell.tsx`, `src/components/game/ResultPanel.tsx`, `src/components/game/ResultScore.tsx`, `src/components/game/ResultActions.tsx`, `src/components/game/GameShell.module.css`
- `tests/perfect-second-rules.test.mjs` (cập nhật `PS-RULES-07` theo thông điệp G03 mới dưới 90%)
- `tests/e2e/find-center/find-center-gameplay.spec.ts` (cập nhật `FC-E2E-06` theo nhãn zoom `'Tự động · 8×'` từ `P4-02.4B`)

---

## 3. Kết quả kiểm thử thực tế

| Hạng mục | Kết quả | Exit code |
| --- | --- | --- |
| Unit tests (`npm run test`, Node `v24.24.0`) | **796/796 PASS** (`0` fail, `0` skipped, `1,66s`) | `0` |
| TypeScript (`npm run typecheck`) | **0 lỗi** | `0` |
| Focused Sprint 01 E2E (`tests/e2e/sprint-01/`) | **8/8 PASS** (`13,5s`) | `0` |
| Production build (`npm run build`) | **8/8 trang** tĩnh xuất sạch | `0` |
| Static production E2E (`npm run test:static`) | **46/46 PASS** (`47,8s`) | `0` |
| Static audit (`npm run audit:static`) | `67` files, `1.498.621 B` raw / `457.017 B` gzip, `10` home req, `36 ms` median FCP, **`0` eager chunks** | `0` |

---

## 4. Hạn chế còn lại & Sẵn sàng cho Sprint 02

- Kiểm thử tự động dùng Chromium (Playwright), chưa thay thế kiểm thử trên thiết bị vật lý iOS Safari / Android Chrome.
- Do môi trường `~/.npmrc` có dòng `prefix=` cũ (cảnh báo NVM đã ghi nhận từ `MIG-01.1`), các lệnh kiểm thử chạy trực tiếp bằng binary Node `v24.24.0` của NVM mà không chỉnh sửa cấu hình global của macOS.
- Dự án **sẵn sàng cho Sprint 02**.
