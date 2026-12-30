# 06 — Quy trình Rollback (Quay lại phiên bản cũ)

Nhờ cấu trúc symlink `/var/www/almost100/current` và giữ lại các bản release cũ trong `/var/www/almost100/releases/`, việc rollback diễn ra tức thì (atomic).

## 1. Xem danh sách các bản release hiện có

```bash
ls -lt /var/www/almost100/releases/
readlink -f /var/www/almost100/current
```

## 2. Chạy thử Rollback (Dry Run)

```bash
bash deploy/scripts/rollback-release.sh --dry-run
```

- **Giải thích:** Script tự tìm bản release gần nhất khác với bản đang chạy mà không thay đổi hệ thống.

## 3. Thực hiện Rollback ngay

Quay lại bản liền trước:
```bash
bash deploy/scripts/rollback-release.sh
```

Hoặc chỉ định đúng tên thư mục release:
```bash
bash deploy/scripts/rollback-release.sh <RELEASE_TIMESTAMP>
```

## 4. Xác minh sau rollback

```bash
readlink -f /var/www/almost100/current
curl -I https://<YOUR_DOMAIN>/
```

- **Kết quả mong đợi:** Symlink trỏ về đúng release cũ và trang trả về `HTTP/2 200` (hoặc `HTTP/1.1 200 OK`).

## 5. Lưu ý an toàn

- Script rollback kiểm tra đường dẫn và từ chối tên chứa `..` hoặc `/`.
- Không xóa thủ công thư mục release đang được symlink `current` trỏ tới.
