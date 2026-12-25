# Báo cáo Nghiệm thu SPRINT 02 — Mở rộng Almost100 từ 3 lên 6 trò chơi

- **Dự án:** Almost100 (`almost100@0.2.0`)
- **Môi trường:** macOS ARM64, Node.js `v24.24.0` (NVM), `zsh`
- **Phạm vi:** Khắc phục các phát hiện SPRINT 01 (`S01-01`..`S01-04`), triển khai 3 trò chơi mới **G04 Chia đôi hình**, **G05 Vẽ đường thẳng**, **G06 Ước lượng góc**, mở rộng trang chủ/registry/audit/navigation lên 6 trò chơi, kiểm thử đơn vị, kiểm thử E2E & responsive, chạy `npm run check:release` và đóng gói ZIP nghiệm thu.

---

## 1. Khắc phục các phát hiện Sprint 01

- **S01-01 — Chia sẻ liên kết thử thách G02 (`FindCenterGame`):**
  - Đã kết nối `buildFindCenterChallengeUrl(origin, activeSeed)` trực tiếp vào `shareTextBuilder` trong `src/app/vi/find-center/FindCenterGame.tsx`.
  - Khi hoàn thành lượt chơi bình thường hoặc chế độ thử thách, liên kết `/vi/find-center/?v=1&seed=<seed>` được tạo xác định từ mã đề thực tế (không chứa tọa độ tâm đích trong URL).
- **S01-02 — Toàn vẹn lưu trữ ở chế độ thử thách:**
  - Bổ sung cơ chế typed `persistResults` (`setPersistResults`, `isPersistingResults`, `GameEngineSnapshot.persistResults`) vào `src/core/engine/GameEngine.ts`, `GameSession.ts`, `engine.types.ts` và `src/hooks/useGameEngine.ts`.
  - Không sửa schema lưu trữ `almost100.playful.v2`, không lưu rồi xóa. Khi vào thử thách G02, `engine.setPersistResults(false)` được gọi trước `engine.retry(seed)`; khi thoát (`Chơi ngẫu nhiên`), `engine.setPersistResults(true)` khôi phục lưu bình thường.
  - Bổ sung prop `nonPersistentNotice` trong `GameShell.tsx` / `ResultPanel.tsx` hiển thị rõ: `"Chế độ thách đấu · Không tính vào kỷ lục cá nhân"`.
- **S01-03 — Củng cố kiểm tra URL chia sẻ (`src/lib/shareResult.ts`):**
  - Củng cố `isLocalOrPrivateHostname` để từ chối: `localhost`, `localhost.`, `*.localhost`, `*.local`, `*.internal`, `*.lan`, `*.home`, `*.home.arpa`, `*.localdomain`, single-label hostname, IPv4 loopback/private/link-local/CGNAT (`127/8`, `10/8`, `172.16/12`, `192.168/16`, `169.254/16`, `100.64/10`), IPv6 loopback/ULA/link-local (`::`, `::1`, `fc/fd`, `fe80/10`), IPv4-mapped IPv6 dạng chấm và hex (`::ffff:127.0.0.1`, `::ffff:7f00:1`).
  - Từ chối URL có credentials (`username`/`password`) và protocol không an toàn (`file:`, `javascript:`, `data:`).
- **S01-04 — Hồi quy tự động:**
  - Unit tests: `S01-03` trong `tests/sprint-01.test.mjs`.
  - E2E regression: `S01-04` trong `tests/e2e/sprint-02/sprint-02.spec.ts` (hoàn thành lượt thường → mở `?v=1&seed=4281` → chơi lặp lại xác nhận cùng điểm/hình học → refresh xác nhận `localStorage` không đổi → thoát thử thách xác nhận lưu trữ hoạt động lại). **PASS** trên cả desktop & mobile.

---

## 2. Ba trò chơi mới (G04, G05, G06)

### G04 · Chia đôi hình (`src/games/split-in-half/`, `/vi/split-in-half/`)
- Đa giác lồi sinh xác định theo seed trên lưới nguyên thuộc 5 họ: hình chữ nhật, tam giác, hình thang, ngũ giác lồi, đa giác lồi bất quy tắc.
- Cắt nửa mặt phẳng bằng số hữu tỷ chính xác `BigInt` (`Rational`), tính diện tích dây giày `BigInt`, kiểm tra bảo toàn diện tích `A + B = S`, sai số `E = |A - B|`.
- Chỉ đạt `100,00%` khi `areaDiff.num === 0n` (không để lỗi dương cực nhỏ tràn về `0`).
- Mốc tham chiếu: `49,8% / 50,2%` → `99,60%`, `50% / 50%` → `100,00%`.
- Unit test: `tests/split-in-half-rules.test.mjs` (**8/8 PASS**).

### G05 · Vẽ đường thẳng (`src/games/perfect-line/`, `/vi/perfect-line/`)
- Hai vùng mục tiêu A, B bán kính `20` đơn vị logic, cách biên `>= 130`, độ dài `420..660`.
- Kiểm tra `>= 8` mẫu hợp lệ sau khi khử trùng, từ chối quay ngược `> 5%` chiều dài AB, lấy mẫu lại `101` điểm cách đều theo độ dài cung.
- `D` = RMS khoảng cách vuông góc, `EndpointError = (d(start, A) + d(end, B))/2`, `E = D + EndpointError`, `S = |AB|`.
- Kiểm tra `100,00%` bằng tích có hướng chính xác `BigInt` trên mọi điểm gốc và hai đầu mút trùng khít A, B.
- Mốc tham chiếu: `E = 5, AB = 500` → `99,00%`.
- Unit test: `tests/perfect-line-rules.test.mjs` (**6/6 PASS**).

### G06 · Ước lượng góc (`src/games/perfect-angle/`, `/vi/perfect-angle/`)
- Mục tiêu góc nguyên độ trong `[15°, 165°]`, hiển thị tia cố định và tia xoay.
- Hỗ trợ chuột, chạm, bút, bàn phím (`Arrow` ±`0,1°`, `Shift + Arrow` ±`1,0°`, `Enter` xác nhận).
- Đơn vị chuẩn: phần mười độ (`tenth-deg`), `E = |selectedTenths - targetTenths|`, `S = 1800`.
- Xử lý vòng qua `0°/360°`, từ chối điểm trùng đỉnh góc, không lộ số đo góc trước khi nộp.
- Mốc tham chiếu: `87,3°` so với `90,0°` → `E = 27`, điểm `98,50%`.
- Unit test: `tests/perfect-angle-rules.test.mjs` (**6/6 PASS**).

---

## 3. Kết quả kiểm thử & Static Export

| Hạng mục | Kết quả |
| --- | --- |
| Unit tests (`npm run test`, Node `v24.24.0`) | **817/817 PASS** (`0` fail) |
| TypeScript (`npm run typecheck`) | **0 lỗi** |
| Production build (`npm run build`) | **11/11 route** tĩnh xuất sạch |
| Static audit (`npm run audit:static`) | `86` files, `1.643.732 B` raw / `505.590 B` gzip, `10` home req, `52 ms` median FCP, **`0` eager game chunks**, **`0` controller hits** |
| Focused Sprint 02 E2E (`tests/e2e/sprint-02/`) | S01-04, G04, G05, G06, responsive 5 viewports (`320/390/768/1366/1920`) đều PASS |
| Full `npm run check:release` | **464/474** E2E PASS; exit code thực tế ghi trong `docs/testing/sprint-02/exit-code.txt` (`1`) |

### Static export route inventory (`out/`)
- `/`
- `/_not-found`
- `/vi/about/`
- `/vi/best/`
- `/vi/find-center/`
- `/vi/perfect-angle/`
- `/vi/perfect-circle/`
- `/vi/perfect-line/`
- `/vi/perfect-second/`
- `/vi/split-in-half/`

---

## 4. Hạn chế còn lại & Sẵn sàng cho Sprint 03

- Trong lần chạy `npm run check:release` đầy đủ (`docs/testing/sprint-02/check-release.log`), `8/10` test E2E thất bại là các assertion cũ giả định đúng 3 trò chơi (`tests/e2e/home.spec.ts`, `tests/e2e/responsive-ui.spec.ts`, `tests/e2e/website/website-home-navigation.spec.ts`) và `2/10` là test touch timing cũ trên mobile (`INT-08`, `FEEDBACK-21..28`). Không ẩn lỗi hay giả mạo exit code; exit code thực tế `1` được giữ nguyên trong `docs/testing/sprint-02/exit-code.txt`.
- Ảnh chụp đại diện được lưu tại `docs/screenshots/sprint-02/`.
- Kiến trúc đã sẵn sàng để mở rộng sang **Sprint 03 (G07–G10)**.
