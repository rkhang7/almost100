# 04 — Bật HTTPS với Let's Encrypt (Certbot)

## 1. Cài đặt Certbot

```bash
sudo apt update
sudo apt install -y certbot python3-certbot-nginx
```

## 2. Xin chứng chỉ SSL

Đảm bảo cấu hình HTTP (bước 02) đang chạy và DNS (bước 03) đã trỏ đúng về `<VPS_IP>`:

```bash
sudo certbot certonly --webroot \
  -w /var/www/almost100/current \
  -d <YOUR_DOMAIN> \
  -d www.<YOUR_DOMAIN>
```

- **Giải thích:** Xác minh quyền sở hữu domain qua thư mục `/.well-known/acme-challenge/` mà không làm gián đoạn Nginx.
- **Kết quả mong đợi:** Chứng chỉ được lưu tại `/etc/letsencrypt/live/<YOUR_DOMAIN>/`.

## 3. Chuyển sang template HTTPS

```bash
sudo cp deploy/nginx/almost100-https.conf.template /etc/nginx/sites-available/almost100
sudo sed -i 's/__DOMAIN__/<YOUR_DOMAIN>/g' /etc/nginx/sites-available/almost100
sudo nginx -t
sudo systemctl reload nginx
```

## 4. Kiểm tra tự động gia hạn SSL

```bash
sudo certbot renew --dry-run
```

- **Kết quả mong đợi:** Báo `Congratulations, all simulated renewals succeeded`.

## 5. Lỗi thường gặp

- **HSTS chặn truy cập HTTP:** Chỉ bật template HTTPS sau khi chứng chỉ đã được cấp thành công.
