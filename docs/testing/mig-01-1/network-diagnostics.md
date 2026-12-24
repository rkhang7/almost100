# Chẩn đoán Mạng & So sánh Trước/Sau (`MIG-01.1`)

## 1. Tóm tắt tái hiện lỗi

- **Bài test**: `STATIC-ROUTE-01` (`desktop-chromium`)
- **Lỗi trước khi sửa** (lặp lại 2/2 lần trong `MIG-01`):
  - `net::ERR_ABORTED` trên `/__next.__PAGE__.txt?_rsc=...`
  - `isNavigationAbort: false`
- **Kiểm tra trực tiếp tài nguyên RSC**:
  - `GET /__next.__PAGE__.txt` -> **HTTP 200**, `content-type: text/plain; charset=utf-8`
  - Xác nhận tệp RSC tồn tại và được static server phục vụ hợp lệ.

## 2. Nguyên nhân gốc

Trong toàn bộ `src/`, chỉ còn 4 component dùng `next/link` chưa khai báo `prefetch={false}`:
- `src/components/game/GameHeader.tsx` (`href="/"`)
- `src/components/site/GameNavigation.tsx` (`href={getGamePath(nextGame.slug)}`)
- `src/components/game/ResultPanel.tsx` (`href="/"`)
- `src/components/game/CancelledPanel.tsx` (`href="/"`)

Khi `STATIC-ROUTE-01` mở một trang game và gọi `page.reload()`, `<Link href="/">` trong `GameHeader.tsx` kích hoạt request prefetch RSC tự động (`rsc: 1`, `next-router-prefetch: 1`). Việc reload ngay sau đó hủy request prefetch này (`net::ERR_ABORTED`).

Đồng thời, `STATIC-NAV-01` (kiểm tra hồi quy `ISSUE-P3-10`) yêu cầu `collector.rscResponses.length > 0` từ chính các request RSC của `GameHeader.tsx`.

## 3. So sánh trước / sau khi sửa

| Hạng mục | Trước (`MIG-01`) | Thử nghiệm A (tắt prefetch cả `GameHeader.tsx`) | Sau (`MIG-01.1` — Phương án B) |
| --- | --- | --- | --- |
| `STATIC-ROUTE-01` (`desktop-chromium` × 10) | Fail 2/2 | Pass 10/10 | **Pass 10/10** (10,3s) |
| `STATIC-ROUTE-01` (`mobile-chromium` × 5) | Pass | Pass 5/5 | **Pass 5/5** (4,8s) |
| `STATIC-NAV-01` (`desktop` + `mobile`) | Pass | Fail 2/2 (`rscResponses.length === 0`) | **Pass 2/2** |
| Toàn bộ `npm run test:static` | 45/46 | 44/46 | **46/46** (45,0s) |

## 4. Thay đổi áp dụng

- Giữ `prefetch={false}` trên `GameNavigation.tsx`, `ResultPanel.tsx`, `CancelledPanel.tsx`.
- Giữ nguyên `GameHeader.tsx` (không tắt prefetch) để `STATIC-NAV-01` tiếp tục xác minh các request `__next.*.txt` thật.
- Phân loại hẹp trong `tests/e2e/helpers/runtime.ts`: chỉ coi là `isSpeculativePrefetchAbort` khi **cả 3** điều kiện đúng:
  - `reason === 'net::ERR_ABORTED'`
  - `headers['next-router-prefetch'] === '1'`
  - `headers['rsc'] === '1'`
- Giữ nguyên mọi kiểm tra HTTP >= 400, console error, hydration warning, page error và mọi lỗi request không phải prefetch.
