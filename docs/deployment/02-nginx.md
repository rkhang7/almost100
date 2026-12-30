# 02 — Cấu hình Nginx cho Next.js Static Export

Almost100 sử dụng template Nginx có sẵn trong `deploy/nginx/`:
- `almost100-http.conf.template`: Dùng cho giai đoạn thiết lập ban đầu và cấp chứng chỉ SSL.
- `almost100-https.conf.template`: Dùng sau khi đã có chứng chỉ Let's Encrypt.

## 1. Sao chép và thay thế domain

Thay `<YOUR_DOMAIN>` bằng tên miền thật của bạn (không có `https://`, không có dấu `/` cuối):

```bash
sudo cp deploy/nginx/almost100-http.conf.template /etc/nginx/sites-available/almost100
sudo sed -i 's/__DOMAIN__/<YOUR_DOMAIN>/g' /etc/nginx/sites-available/almost100
```

- **Giải thích:** Lệnh `sed` thay toàn bộ placeholder `__DOMAIN__` bằng tên miền thật.

## 2. Kích hoạt cấu hình

```bash
sudo ln -sfn /etc/nginx/sites-available/almost100 /etc/nginx/sites-enabled/almost100
sudo rm -f /etc/nginx/sites-enabled/default
sudo nginx -t
sudo systemctl reload nginx
```

- **Kết quả mong đợi:** `nginx -t` báo `syntax is ok` và `test is successful`.

## 3. Kiểm tra hoạt động

```bash
curl -I http://<YOUR_DOMAIN>/
curl -I http://<YOUR_DOMAIN>/khong-ton-tai/
```

- Trang chủ phải trả về `HTTP/1.1 200 OK`.
- Đường dẫn không tồn tại phải trả về `HTTP/1.1 404 Not Found` (real 404, không trả 200).

## 4. Lỗi thường gặp

- **`500 Internal Server Error` hoặc `403 Forbidden`:** Kiểm tra symlink `/var/www/almost100/current` đã tồn tại và trỏ tới thư mục có `index.html`.
- **`nginx -t` báo lỗi duplicate default server:** Đảm bảo đã xóa `/etc/nginx/sites-enabled/default`.
