# MIG-01 — Báo cáo Di chuyển sang macOS & Xác minh Toàn vẹn Mã nguồn

## 1. Môi trường macOS

| Thông số | Giá trị thực tế |
| --- | --- |
| Hệ điều hành | macOS 15.6 (Build `24G84`) |
| Kiến trúc CPU / Node.js | `arm64` / `darwin` |
| Node.js (qua NVM) | `v24.24.0` (`$HOME/.nvm/versions/node/v24.24.0/bin/node`) |
| npm (qua NVM) | `11.21.3` (`$HOME/.nvm/versions/node/v24.24.0/bin/npm`) |
| Node.js mặc định của shell | `v22.13.1` (`/usr/local/bin/node`, `npm 10.9.2`) |
| Git branch | `master` |
| Git HEAD | `28dcccd` (`chore: add .nvmrc specifying Node.js version 24.24.0`) |
| `.nvmrc` | Có sẵn, nội dung `24.24.0` |

## 2. Xác minh Toàn vẹn Mã nguồn

Tất cả 6 tệp bắt buộc đều tồn tại và khớp với bản hoàn thành gần nhất từ Windows (`P4-02.4A.1`):

- `docs/reviews/P4-02.4A.1.md`
- `src/games/perfect-circle/visualAnalysis.ts`
- `src/games/perfect-circle/renderer.ts`
- `src/app/vi/perfect-circle/CircleMagnifierPanel.tsx`
- `tests/perfect-circle-auto-zoom.test.mjs`
- `tests/e2e/circle-visual/circle-auto-zoom.spec.ts`

Kiểm tra SHA-1 Git object:

```sh
git hash-object src/games/perfect-circle/visualAnalysis.ts
# f63b5b073f1cf8ef025b570ca21c76f7503479b4
```

Kết quả **khớp chính xác** với bản Windows tham chiếu (`f63b5b073f1cf8ef025b570ca21c76f7503479b4`), không có sai khác CRLF/LF hay nội dung.

Các thành phần Auto Zoom trong `src/games/perfect-circle/visualAnalysis.ts` đã được xác nhận:

- Chế độ `'auto'` (`CIRCLE_MAGNIFIER_DEFAULT_MODE = 'auto'`)
- Zoom tự động tối thiểu `0.25` (`CIRCLE_MAGNIFIER_MIN_AUTO_ZOOM = 0.25`)
- Zoom tự động tối đa `16384` (`CIRCLE_MAGNIFIER_MAX_AUTO_ZOOM = 16_384`)
- Midpoint framing giữa `actualPoint` và `referencePoint`
- Kiểm tra hiển thị điểm tham chiếu (`referenceInViewport`, `actualInViewport`, `bothMarkersInSafeViewport`, `visibilityStatus`)

## 3. Quét Tương thích Đa nền tảng & Native Dependencies

- Không phát hiện `npm.exe`, `npm.cmd`, PowerShell (`pwsh`/`powershell`), `cmd.exe`, hay đường dẫn Windows cứng trong `src/`, `scripts/`, `tests/`, `package.json`, `playwright*.ts`, `next.config.mjs`.
- Các script trong `scripts/` đã xử lý cả `/` và `\` an toàn.
- `npm ci` hoàn tất trong 6 giây (52 packages, 0 vulnerabilities).
- Tất cả binary native `darwin-arm64` đã được cài đặt đúng kiến trúc:
  - `@next/swc-darwin-arm64`
  - `@tailwindcss/oxide-darwin-arm64` (và `@tailwindcss/oxide-wasm32-wasi`)
  - `lightningcss-darwin-arm64`
  - `sharp` (`@img/sharp-darwin-arm64`, `@img/sharp-libvips-darwin-arm64`)

## 4. Lệnh cài đặt đã sử dụng

```sh
export PATH="$HOME/.nvm/versions/node/v24.24.0/bin:$PATH"
npm ci
npx playwright install chromium
npm run check:release
npm run audit:static
```

## 5. So sánh Kết quả Kiểm thử Windows vs macOS

| Giai đoạn | Windows (tham chiếu) | macOS (`arm64`) | Trạng thái |
| --- | --- | --- | --- |
| Unit tests (`npm test`) | 765 pass | **765 pass / 0 fail** (1,49s) | Khớp |
| Static build (`next build --webpack`) | 8/8 pages | **8/8 pages** | Khớp |
| TypeScript (`tsc --noEmit`) | 0 errors | **0 errors** | Khớp |
| Dev E2E (`playwright test`) | 446 pass | **446 pass / 0 fail** (14,0m) | Khớp |
| Static E2E (`npm run test:static`) | 46 pass | **45 pass / 1 fail** (47,0s) | Xem ghi chú bên dưới |
| Static audit (`npm run audit:static`) | Pass | **Pass** (65 files, 1.458.389 B raw, 444.821 B gzip, median FCP 36 ms, 0 eager game chunks) | Khớp |

### Vấn đề tương thích ghi nhận

1. **NVM & `~/.npmrc`**: Tệp `~/.npmrc` của người dùng có cấu hình `prefix`/`globalconfig` khiến lệnh `nvm use` báo cảnh báo. Không tự ý sửa `~/.npmrc` hay shell profile; sử dụng `PATH="$HOME/.nvm/versions/node/v24.24.0/bin:$PATH"` cho các lệnh trong phiên.
2. **Next.js 16 dev server lockfile**: Khi một tiến trình `next dev` khác đang chạy trong cùng thư mục dự án (cổng 3000), `playwright test` không thể khởi động dev server thứ hai (cổng 3100). Đã dừng tiến trình cũ (PID 16572) trước khi chạy `npm run check:release`.
3. **`STATIC-ROUTE-01` (`desktop-chromium`)**: Thất bại lặp lại 2 lần liên tiếp với lỗi `net::ERR_ABORTED` trên một request prefetch RSC (`/__next.__PAGE__.txt?_rsc=...`). Không làm yếu assertion hay tăng retry. Các bài kiểm tra static E2E còn lại (45/46) đều đạt.

## 6. Xác minh Gameplay & Ảnh chụp Màn hình

Đã chụp ảnh màn hình xác minh dưới `docs/screenshots/mig-01/`:

- `desktop-home.png`, `mobile-home.png`
- `desktop-perfect-circle.png`, `mobile-perfect-circle.png`
- `desktop-find-center.png`
- `desktop-perfect-second.png`
- `desktop-best.png`
- `desktop-about.png`

Các kiểm thử E2E của Perfect Circle (bao gồm fixture 89,26% và 99,99%, Auto Zoom, zoom thủ công, mở rộng kính lúp, thử lại, lưu lịch sử) đều đạt trong bộ 446/446 dev E2E.

## 7. Tệp đã tạo mới / chỉnh sửa

Không chỉnh sửa mã nguồn gameplay, chấm điểm, storage schema, UI hay dependencies. Các tệp tạo mới trong task `MIG-01`:

- `docs/reviews/MIG-01.md`
- `docs/setup/macos.md`
- `docs/screenshots/mig-01/*.png`

## 8. Hạn chế còn lại & Sẵn sàng cho `P4-02.4B`

- Cần theo dõi và xử lý riêng hiện tượng `net::ERR_ABORTED` trên prefetch RSC trong `STATIC-ROUTE-01` trên macOS Chromium nếu muốn `npm run test:static` đạt 46/46.
- Người dùng nên chạy `nvm use --delete-prefix v24.24.0 --silent` (hoặc cấu hình PATH) khi mở terminal mới để tránh dùng nhầm Node `v22.13.1`.
- Ngoài ghi chú trên, môi trường macOS `arm64`, mã nguồn `P4-02.4A.1`, 765 unit tests, 446 dev E2E tests, build 8/8 pages, typecheck và static audit đều hoạt động ổn định và **sẵn sàng cho `P4-02.4B`**.
