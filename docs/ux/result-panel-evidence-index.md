# Chỉ mục Bằng chứng Ảnh chụp Before / After — P4-02.2 (Result Panel Redesign)

- **Dự án:** Almost100 (`almost100@0.2.0`)
- **Ngày tạo:** 2026-12-24
- **Tệp số đo kèm theo:** [result-panel-viewport-metrics.json](file:///d:/SourceCode/Test/AI/Almost100/docs/ux/result-panel-viewport-metrics.json)
- **Tổng số ảnh baseline (`before/`):** **`18`** tệp PNG (`3 game × 3 viewport × {viewport, full}`)
- **Tổng số ảnh sau thiết kế (`after/`):** **`33`** tệp PNG (`18` ảnh đối chiếu trực tiếp + `15` ảnh trạng thái đặc biệt)

---

## 1. Đối chiếu Trực tiếp Before / After (Cùng điều kiện đầu vào)

| Trò chơi | Viewport | Loại | Ảnh Before (`docs/screenshots/p4-02-2/before/`) | Ảnh After (`docs/screenshots/p4-02-2/after/`) |
|---|---|---|---|---|
| **G01 Vẽ vòng tròn** | `1366×768` | Viewport | `g01-circle-1366x768-viewport.png` (87.827 B) | `g01-circle-1366x768-viewport.png` (89.317 B) |
| **G01 Vẽ vòng tròn** | `1366×768` | Full-page | `g01-circle-1366x768-full.png` (91.576 B) | `g01-circle-1366x768-full.png` (95.617 B) |
| **G01 Vẽ vòng tròn** | `390×844` | Viewport | `g01-circle-390x844-viewport.png` (53.392 B) | `g01-circle-390x844-viewport.png` (54.932 B) |
| **G01 Vẽ vòng tròn** | `390×844` | Full-page | `g01-circle-390x844-full.png` (62.990 B) | `g01-circle-390x844-full.png` (62.058 B) |
| **G01 Vẽ vòng tròn** | `320×568` | Viewport | `g01-circle-320x568-viewport.png` (37.338 B) | `g01-circle-320x568-viewport.png` (38.273 B) |
| **G01 Vẽ vòng tròn** | `320×568` | Full-page | `g01-circle-320x568-full.png` (56.152 B) | `g01-circle-320x568-full.png` (51.413 B) |
| **G02 Tìm tâm** | `1366×768` | Viewport | `g02-center-1366x768-viewport.png` (99.885 B) | `g02-center-1366x768-viewport.png` (100.608 B) |
| **G02 Tìm tâm** | `1366×768` | Full-page | `g02-center-1366x768-full.png` (118.040 B) | `g02-center-1366x768-full.png` (118.983 B) |
| **G02 Tìm tâm** | `390×844` | Viewport | `g02-center-390x844-viewport.png` (57.640 B) | `g02-center-390x844-viewport.png` (57.351 B) |
| **G02 Tìm tâm** | `390×844` | Full-page | `g02-center-390x844-full.png` (79.918 B) | `g02-center-390x844-full.png` (74.445 B) |
| **G02 Tìm tâm** | `320×568` | Viewport | `g02-center-320x568-viewport.png` (38.620 B) | `g02-center-320x568-viewport.png` (39.200 B) |
| **G02 Tìm tâm** | `320×568` | Full-page | `g02-center-320x568-full.png` (69.121 B) | `g02-center-320x568-full.png` (62.299 B) |
| **G03 Đếm 10 giây** | `1366×768` | Viewport | `g03-second-1366x768-viewport.png` (139.190 B) | `g03-second-1366x768-viewport.png` (139.646 B) |
| **G03 Đếm 10 giây** | `1366×768` | Full-page | `g03-second-1366x768-full.png` (139.236 B) | `g03-second-1366x768-full.png` (139.646 B) |
| **G03 Đếm 10 giây** | `390×844` | Viewport | `g03-second-390x844-viewport.png` (79.693 B) | `g03-second-390x844-viewport.png` (74.405 B) |
| **G03 Đếm 10 giây** | `390×844` | Full-page | `g03-second-390x844-full.png` (83.127 B) | `g03-second-390x844-full.png` (74.405 B) |
| **G03 Đếm 10 giây** | `320×568` | Viewport | `g03-second-320x568-viewport.png` (58.240 B) | `g03-second-320x568-viewport.png` (51.205 B) |
| **G03 Đếm 10 giây** | `320×568` | Full-page | `g03-second-320x568-full.png` (69.212 B) | `g03-second-320x568-full.png` (56.990 B) |

---

## 2. Ảnh Trạng thái Đặc biệt (Chỉ `after/`, từ bộ test `tests/e2e/result-panel/`)

| Tệp ảnh | Trò chơi | Thiết bị | Trạng thái minh chứng |
|---|---|---|---|
| `desktop-g01-expanded-details.png` (117.745 B) | G01 | Desktop `1366×768` | Mở rộng `<details>` `Phân tích chi tiết` qua phím `Enter` |
| `mobile-g01-expanded-details.png` (82.425 B) | G01 | Mobile `390×844` | Mở rộng `<details>` `Phân tích chi tiết` trên mobile |
| `desktop-g01-near-perfect.png` (113.538 B) | G01 | Desktop `1366×768` | Sai số siêu nhỏ `< 0,01` không còn chuỗi `−< 0,01 đơn vị` |
| `mobile-g01-near-perfect.png` (79.282 B) | G01 | Mobile `390×844` | Sai số siêu nhỏ `< 0,01` trên mobile |
| `desktop-g02-exact-100.png` (117.191 B) | G02 | Desktop `1366×768` | Đúng tâm tuyệt đối `100,00%`, không hiện hướng lệch sai |
| `mobile-g02-exact-100.png` (74.049 B) | G02 | Mobile `390×844` | Đúng tâm tuyệt đối `100,00%` trên mobile |
| `desktop-g02-near-perfect-pb.png` (121.667 B) | G02 | Desktop `1366×768` | Suýt đạt + `Kỷ lục mới!` + `Cận cảnh vùng tâm` dưới cụm hành động |
| `mobile-g02-near-perfect-pb.png` (80.628 B) | G02 | Mobile `390×844` | Suýt đạt + `Kỷ lục mới!` + `Cận cảnh vùng tâm` trên mobile |
| `desktop-g03-exact-100.png` (161.106 B) | G03 | Desktop `1366×768` | Chính xác `10,000 s` (`100,00%`) kèm badge hoàn hảo |
| `mobile-g03-exact-100.png` (91.450 B) | G03 | Mobile `390×844` | Chính xác `10,000 s` (`100,00%`) trên mobile |
| `desktop-g03-near-perfect.png` (147.488 B) | G03 | Desktop `1366×768` | Sai số `0,1 ms` (`99,99%`, `≈ 10,000 s`, `▲ Sớm 0,1 ms`) |
| `mobile-g03-near-perfect.png` (80.665 B) | G03 | Mobile `390×844` | Sai số `0,1 ms` trên mobile |
| `desktop-g03-pb-three-attempts.png` (157.446 B) | G03 | Desktop `1366×768` | `Kỷ lục mới!` + `3 lượt gần nhất` + gợi ý xu hướng |
| `mobile-g03-pb-three-attempts.png` (90.065 B) | G03 | Mobile `390×844` | `Kỷ lục mới!` + `3 lượt gần nhất` + gợi ý xu hướng trên mobile |
| `g03-compact-320x568-viewport.png` (52.044 B) | G03 | Mobile `320×568` | Bố cục siêu gọn `320×568` hiển thị đủ đồng hồ, điểm, sai số và `Chơi lại` |
