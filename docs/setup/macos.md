# Hướng dẫn Thiết lập Dự án Almost100 trên macOS

## 1. Yêu cầu môi trường

- macOS 15.6+ (`arm64` / Apple Silicon đã được xác minh)
- Node.js `v24.24.0` (đã khai báo trong `.nvmrc`)
- npm `11.21.3`
- NVM
- Playwright Chromium

## 2. Cấu hình Node.js `v24.24.0` với NVM

Trong `zsh -i` (terminal tương tác), NVM kích hoạt `v24.24.0`. Với shell non-interactive, hệ thống đang trỏ về `/usr/local/bin/node` (`v22.13.1`).

### Cách tạm thời (chỉ trong phiên hiện tại)

```sh
export PATH="$HOME/.nvm/versions/node/v24.24.0/bin:$PATH"
node -v   # v24.24.0
npm -v    # 11.21.3
```

### Khắc phục cảnh báo `prefix` trong `~/.npmrc` (tùy chọn — người dùng tự chạy)

Tệp `~/.npmrc` hiện chứa `prefix=/Users/rkhang7/.npm-global`, khiến `nvm use` in cảnh báo. Nếu muốn xử lý vĩnh viễn:

```sh
# 1. Sao lưu ~/.npmrc
cp ~/.npmrc ~/.npmrc.bak

# 2. Xóa dòng prefix bằng NVM (khuyến nghị)
nvm use --delete-prefix v24.24.0 --silent

# 3. Rollback nếu cần khôi phục cấu hình cũ
mv ~/.npmrc.bak ~/.npmrc
```

## 3. Cài đặt dependencies & Playwright Chromium

```sh
npm ci
npx playwright install chromium
```

Binary native `darwin-arm64` đã được xác minh: `@next/swc-darwin-arm64`, `@tailwindcss/oxide-darwin-arm64`, `lightningcss-darwin-arm64`, `sharp` (`@img/sharp-darwin-arm64`, `@img/sharp-libvips-darwin-arm64`).

## 4. Các lệnh kiểm thử & xác minh

```sh
npm test                 # Unit tests (765 tests)
npm run build            # Static export build (8/8 pages)
npm run typecheck        # TypeScript check
npm run test:e2e         # Dev E2E tests (446 tests)
npm run test:static      # Static production E2E tests (46/46 PASS)
npm run audit:static     # Static bundle & FCP audit
npm run check:release    # Chạy toàn bộ pipeline
```

> **Lưu ý**: Đảm bảo không có tiến trình `next dev` nào khác đang chạy trong cùng thư mục dự án trước khi chạy `npm run test:e2e` hoặc `npm run check:release` (Next.js 16 dùng lockfile `.next/dev/lock`).

## 5. Trạng thái tương thích macOS (`MIG-01.1`)

- `STATIC-ROUTE-01` đã được khắc phục và đạt **10/10** (`desktop-chromium`) & **5/5** (`mobile-chromium`).
- Toàn bộ `npm run test:static` đạt **46/46 PASS**.
- `.github/workflows/verify.yml` đã hỗ trợ cả `main` và `master`.
