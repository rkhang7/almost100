# 01 — Thiết lập Ubuntu VPS cho Almost100

Hướng dẫn này dành cho người mới bắt đầu triển khai ứng dụng tĩnh Almost100 lên **Ubuntu VPS**.
Almost100 chỉ phục vụ file tĩnh (HTML/CSS/JS) qua **Nginx**, không cần Node.js, PM2 hay cơ sở dữ liệu trên VPS.

## 1. Quy ước placeholder

Thay thế các giá trị sau bằng thông tin thật của bạn:
- `<VPS_IP>`: Địa chỉ IP công khai của VPS.
- `<DEPLOY_USER>`: Tên user deploy riêng (ví dụ: `deploy`). Không dùng `root` cho triển khai hằng ngày.

## 2. Cập nhật hệ thống & cài đặt công cụ cơ bản

```bash
sudo apt update && sudo apt upgrade -y
sudo apt install -y nginx ufw curl ca-certificates
```

- **Giải thích:** Cập nhật danh sách gói, nâng cấp bản vá bảo mật, cài Nginx, tường lửa UFW và `curl`.
- **Kết quả mong đợi:** Không báo lỗi; lệnh `nginx -v` hiển thị phiên bản Nginx.

## 3. Tạo user deploy không phải root

```bash
sudo adduser --disabled-password --gecos "" <DEPLOY_USER>
sudo mkdir -p /home/<DEPLOY_USER>/.ssh
sudo chmod 700 /home/<DEPLOY_USER>/.ssh
sudo chown -R <DEPLOY_USER>:<DEPLOY_USER> /home/<DEPLOY_USER>/.ssh
```

- **Giải thích:** Tạo tài khoản riêng để GitHub Actions upload bản build an toàn.

## 4. Tạo thư mục triển khai tĩnh

```bash
sudo mkdir -p /var/www/almost100/releases
sudo chown -R <DEPLOY_USER>:www-data /var/www/almost100
sudo chmod -R 755 /var/www/almost100
```

- **Cấu trúc chuẩn:**
  - `/var/www/almost100/releases/` — chứa từng bản phát hành theo timestamp.
  - `/var/www/almost100/current` — symlink trỏ tới bản phát hành đang hoạt động.

## 5. Bật tường lửa UFW

```bash
sudo ufw allow OpenSSH
sudo ufw allow 'Nginx Full'
sudo ufw enable
sudo ufw status
```

- **Kiểm tra:** `ufw status` phải hiển thị `OpenSSH` và `Nginx Full` ở trạng thái `ALLOW`.

## 6. Lỗi thường gặp

- **Không kết nối được SSH:** Kiểm tra security group/firewall của nhà cung cấp VPS đã mở cổng SSH (mặc định 22).
- **Lỗi quyền truy cập thư mục:** Kiểm tra lại `chown -R <DEPLOY_USER>:www-data /var/www/almost100`.
