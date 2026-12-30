# 03 — Cấu hình Tên miền (Domain) & DNS

## 1. Bản ghi DNS cần tạo

Tại nhà cung cấp tên miền (Cloudflare, Namecheap, Tenten, v.v.), tạo 2 bản ghi `A`:

| Type | Name | Value | TTL |
|------|------|-------|-----|
| `A` | `@` | `<VPS_IP>` | Auto / 300 |
| `A` | `www` | `<VPS_IP>` | Auto / 300 |

*(Nếu VPS có IPv6, có thể thêm bản ghi `AAAA` tương ứng.)*

## 2. Kiểm tra DNS đã trỏ đúng chưa

```bash
dig +short <YOUR_DOMAIN>
dig +short www.<YOUR_DOMAIN>
```

- **Kết quả mong đợi:** Cả hai lệnh đều trả về đúng `<VPS_IP>`.

## 3. Lưu ý với Cloudflare

Nếu dùng Cloudflare, nên tạm thời chọn **DNS only** (đám mây xám) trong lúc xin chứng chỉ Let's Encrypt lần đầu bằng Certbot HTTP-01.

## 4. Lỗi thường gặp

- **Certbot báo không xác minh được domain:** Chờ DNS lan truyền (thường 5–30 phút) rồi kiểm tra lại bằng `dig +short`.
