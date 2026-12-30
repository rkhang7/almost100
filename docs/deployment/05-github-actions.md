# 05 — Thiết lập Deploy Thủ công qua GitHub Actions

Workflow `.github/workflows/deploy.yml` **chỉ chạy thủ công (`workflow_dispatch`)** và mặc định ở chế độ `dry_run: true` để tránh triển khai nhầm.

## 1. Tạo cặp SSH key dành riêng cho deploy

Chạy trên máy cá nhân (không phải trên repo):

```bash
ssh-keygen -t ed25519 -C "almost100-github-deploy" -f almost100_deploy
```

- Copy nội dung file `almost100_deploy.pub` vào `/home/<DEPLOY_USER>/.ssh/authorized_keys` trên VPS.
- Giữ bí mật nội dung file `almost100_deploy` (private key).

## 2. Lấy SSH host key để xác minh VPS

```bash
ssh-keyscan -p <VPS_PORT> <VPS_HOST>
```

- Lưu kết quả này để dùng cho secret `VPS_SSH_KNOWN_HOSTS` (giúp bật `StrictHostKeyChecking=yes`).

## 3. Khai báo GitHub Secrets

Vào **Repository → Settings → Secrets and variables → Actions** và thêm:

| Secret Name | Mô tả |
|-------------|-------|
| `NEXT_PUBLIC_SITE_ORIGIN` | Origin HTTPS chính thức (vd: `https://example-real-domain.vn`, không `/` cuối) |
| `VPS_HOST` | IP hoặc hostname của VPS |
| `VPS_PORT` | Cổng SSH (thường là `22`) |
| `VPS_USER` | User deploy không phải root |
| `VPS_SSH_KEY` | Nội dung private key `almost100_deploy` |
| `VPS_SSH_KNOWN_HOSTS` | Kết quả từ `ssh-keyscan` |

## 4. Chạy deploy

1. Vào tab **Actions** trên GitHub → chọn **Deploy Almost100 (Manual Template)**.
2. Bấm **Run workflow**.
3. Lần đầu giữ `dry_run = true` để kiểm tra build & SSH an toàn.
4. Khi đã sẵn sàng, chạy lại với `dry_run = false`.

## 5. Lỗi thường gặp

- **`ERROR: Required secret ... is not set`:** Deployment đang ở trạng thái tắt an toàn cho đến khi bạn thêm đủ 6 secrets trên.
- **`Host key verification failed`:** Kiểm tra lại `VPS_SSH_KNOWN_HOSTS` khớp với cổng và host của VPS.
