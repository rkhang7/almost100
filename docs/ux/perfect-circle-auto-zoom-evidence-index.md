# Chỉ mục Bằng chứng Ảnh Chụp — G01 Auto Zoom (P4-02.4A.1)

- **Thư mục `before/`:** `docs/screenshots/p4-02-4a-1/before/` (**3** ảnh PNG)
- **Thư mục `after/`:** `docs/screenshots/p4-02-4a-1/after/` (**10** ảnh PNG)
- **Tổng cộng:** **13** ảnh PNG

## 1. Ảnh `before/` (Chơi thật trên `out/` cũ trước khi sửa)

| Tệp | Loại bằng chứng | Mô tả |
|---|---|---|
| `desktop-large-deviation-before-8x.png` | Chơi thật (`89,26%`, 64 đơn vị) | Zoom `8×` mặc định cũ đẩy điểm chuẩn ra ngoài khung (`421,33 px`) |
| `desktop-large-deviation-before-2x.png` | Chơi thật (`89,26%`, 64 đơn vị) | Zoom `2×` cũ vẫn đẩy điểm chuẩn ra ngoài khung (`165,33 px`) |
| `mobile-large-deviation-before-8x.png` | Chơi thật mobile (`89,26%`) | Lỗi tương tự trên `390×844` (`DPR 2`) |

## 2. Ảnh `after/` (Chơi thật + Fixture test-only tách biệt rõ ràng)

| Tệp | Loại bằng chứng | Mô tả |
|---|---|---|
| `desktop-large-deviation-auto.png` | **Chơi thật** (`89,26%`) | Chế độ `Tự động` mặc định đóng khung đầy đủ cả 2 điểm |
| `desktop-large-deviation-manual-offscreen.png` | **Chơi thật** (`89,26%`) | Zoom thủ công `32×` báo rõ điểm chuẩn ngoài khung + nút `Về Tự động` |
| `desktop-overlay-hidden.png` | **Chơi thật** (`89,26%`) | Tắt lớp gợi ý đồng bộ cả bảng chính lẫn kính lúp |
| `mobile-large-deviation-auto.png` | **Chơi thật mobile** (`89,26%`) | Chế độ `Tự động` trên `390×844` |
| `mobile-large-deviation-manual-offscreen.png` | **Chơi thật mobile** (`89,26%`) | Zoom thủ công `32×` kèm nút `Về Tự động` trên mobile |
| `mobile-overlay-hidden.png` | **Chơi thật mobile** (`89,26%`) | Ẩn gợi ý trên mobile |
| `desktop-fixture-near-perfect-auto.png` | **Fixture test-only** (`/dev/circle-magnifier-harness/`, `99,99%`, `0,008` đơn vị) | Chế độ `Tự động` tách rõ 2 điểm ở mức phóng đại thích ứng |
| `desktop-fixture-near-perfect-32x-warning.png` | **Fixture test-only** (`99,99%`, `0,008` đơn vị) | Zoom thủ công `32×` cảnh báo trung thực sai số quá nhỏ |
| `mobile-fixture-near-perfect-auto.png` | **Fixture test-only mobile** (`99,99%`) | Chế độ `Tự động` tách rõ `0,008` đơn vị trên mobile |
| `mobile-fixture-near-perfect-32x-warning.png` | **Fixture test-only mobile** (`99,99%`) | Zoom thủ công `32×` cảnh báo trung thực trên mobile |
