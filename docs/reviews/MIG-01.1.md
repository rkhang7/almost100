# MIG-01.1 — Báo cáo Sửa Tương thích macOS & Xác minh Static Production

## 1. Tóm tắt điều hành

Đã xử lý triệt để lỗi `STATIC-ROUTE-01` trên macOS mà không làm yếu bất kỳ assertion nào của `STATIC-NAV-01`, đã xác thực cú pháp YAML của `.github/workflows/verify.yml` cho cả nhánh `main` và `master`, và đã hoàn tất chẩn đoán môi trường NVM / `~/.npmrc`. Bộ kiểm thử static production đạt **46/46 PASS** (`STATIC-ROUTE-01` 10/10 desktop, 5/5 mobile).

## 2. Môi trường macOS hiện tại

- Hệ điều hành: macOS 15.6 (Build `24G84`), `arm64` (`darwin`)
- Node.js mặc định (non-interactive shell): `v22.13.1` (`/usr/local/bin/node`, `npm 10.9.2`)
- Node.js trong interactive `zsh -i` (NVM): `v24.24.0` (`/Users/rkhang7/.nvm/versions/node/v24.24.0/bin/node`, `npm 11.21.3`)
- `.nvmrc`: `24.24.0`
- Git branch: `master`, HEAD: `28dcccd`

## 3. Tổng hợp các vấn đề

### `MIG-ISSUE-01` — `STATIC-ROUTE-01` (`net::ERR_ABORTED`)
- **Trạng thái**: Đã sửa & xác minh
- **Nguyên nhân gốc**: `<Link href="/">` trong `src/components/game/GameHeader.tsx` kích hoạt request prefetch RSC tự động (`rsc: 1`, `next-router-prefetch: 1`) đến `/__next.__PAGE__.txt?_rsc=...`, bị `page.reload()` hủy ngay sau đó. Khi tắt `prefetch={false}` cả trên `GameHeader.tsx`, `STATIC-NAV-01` thất bại vì không còn request `__next.*.txt` để kiểm tra hồi quy `ISSUE-P3-10`.
- **Cách khắc phục**:
  - Thêm `prefetch={false}` cho `GameNavigation.tsx`, `ResultPanel.tsx`, `CancelledPanel.tsx`.
  - Giữ nguyên `GameHeader.tsx` để bảo toàn kiểm tra RSC thật của `STATIC-NAV-01`.
  - Phân loại hẹp `isSpeculativePrefetchAbort` trong `tests/e2e/helpers/runtime.ts` (chỉ khi `reason === 'net::ERR_ABORTED'` && `next-router-prefetch === '1'` && `rsc === '1'`).
- **Bằng chứng**: `docs/testing/mig-01-1/network-diagnostics.md`; `STATIC-ROUTE-01` đạt **10/10** (`desktop-chromium`) và **5/5** (`mobile-chromium`); `npm run test:static` đạt **46/46**.

### `MIG-ISSUE-02` — Xung đột NVM & `~/.npmrc`
- **Trạng thái**: Đã chẩn đoán — cần người dùng tự quyết định nếu muốn chỉnh cấu hình global
- **Nguyên nhân gốc**: Tệp `~/.npmrc` chứa `prefix=/Users/rkhang7/.npm-global`, khiến NVM cảnh báo khi kích hoạt Node `v24.24.0`. Shell non-interactive vẫn trỏ về `/usr/local/bin/node` (`v22.13.1`), trong khi `zsh -i` đã kích hoạt đúng `v24.24.0`.
- **Cách khắc phục**: Không tự ý sửa `~/.npmrc`, `~/.zshrc` hay gỡ Node hệ thống. Đã ghi hướng dẫn sao lưu, sửa và rollback chi tiết trong `docs/setup/macos.md`.
- **Bằng chứng**: `zsh -i -c 'node -v'` trả về `v24.24.0`.

### `MIG-ISSUE-03` — GitHub Actions nhánh `master`
- **Trạng thái**: Đã cập nhật & xác thực YAML cục bộ (chưa chạy CI từ xa)
- **Nguyên nhân gốc**: Workflow trước đó chỉ lắng nghe nhánh `main`, trong khi nhánh hiện tại là `master`.
- **Cách khắc phục**: `.github/workflows/verify.yml` đã lắng nghe cả `main` và `master` cho `push` và `pull_request`, đồng thời giữ nguyên `workflow_dispatch`, quyền `contents: read`, `concurrency` và toàn bộ bước kiểm thử.
- **Bằng chứng**: `ruby -ryaml` trả về `YAML OK`.

## 4. Tệp đã tạo / chỉnh sửa

- `src/components/site/GameNavigation.tsx` (+`prefetch={false}`)
- `src/components/game/ResultPanel.tsx` (+`prefetch={false}`)
- `src/components/game/CancelledPanel.tsx` (+`prefetch={false}`)
- `tests/e2e/helpers/runtime.ts` (phân loại hẹp `isSpeculativePrefetchAbort`)
- `.github/workflows/verify.yml` (thêm `master` cho `push` & `pull_request`)
- `docs/testing/mig-01-1/network-diagnostics.md`
- `docs/screenshots/mig-01-1/*.png` (7 ảnh)
- `docs/reviews/MIG-01.1.md`
- `docs/setup/macos.md`

## 5. Kết quả kiểm thử

- `STATIC-ROUTE-01` (`desktop-chromium` × 10): **10/10 PASS** (10,3s)
- `STATIC-ROUTE-01` (`mobile-chromium` × 5): **5/5 PASS** (4,8s)
- `npm run test` (Node.js `v24.24.0`, `arm64`): **765/765 PASS**, `0 fail`, `0 skipped` (1,75s, `exit code 0`)
- `npm run test:static`: **46/46 PASS** (45,8s, `exit code 0`)
- `npm run audit:static`: **PASS** (`exit code 0`, 0 eager game chunks)
- `npm run check:release` tổng thể sẽ được chạy và ghi nhận đầy đủ ở bước cuối của `P4-02.4B` sau khi hoàn tất mã nguồn và kiểm thử mới.

## 6. Hạn chế còn lại & Sẵn sàng cho `P4-02.4B`

- CI từ xa trên GitHub Actions chưa được kích hoạt (không commit/push trong task này).
- Người dùng có thể tùy chọn xóa dòng `prefix=` trong `~/.npmrc` theo hướng dẫn trong `docs/setup/macos.md` để bỏ cảnh báo của NVM.
- Dự án **sẵn sàng cho `P4-02.4B`**.
