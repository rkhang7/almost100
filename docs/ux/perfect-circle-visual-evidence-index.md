# Chỉ mục Bằng chứng Ảnh Chụp — G01 Phân tích Trực quan (P4-02.4A)

- **Thư mục `before/`:** `docs/screenshots/p4-02-4a/before/` (**18** ảnh PNG)
- **Thư mục `after/`:** `docs/screenshots/p4-02-4a/after/` (**48** ảnh PNG)
- **Tổng số:** **66** ảnh PNG thực tế chụp bằng Playwright Chromium trên bản build tĩnh `out/` và dev test suite.

## 1. Cặp Đối chiếu `before/` vs `after/` (18 cặp = 36 ảnh)

6 kịch bản chuẩn giống hệt nhau trên 3 viewport (`320×568`, `390×844`, `1366×768`):
- `ordinary` (`94,19%`)
- `high-accuracy` (`99,24%`)
- `near-perfect` (`99,91%`)
- `closure-gap` (`95,47%`)
- `inward` (`97,13%`)
- `outward` (`97,13%`)

| Viewport | Tệp (`before/` & `after/`) | Điểm khác biệt quan trọng |
|---|---|---|
| `320×568` (`DPR 2`) | `320x568-{ordinary,high-accuracy,near-perfect,closure-gap,inward,outward}.png` | `after` lộ rõ vòng chuẩn xanh ở `99,24%`/`99,91%`, phân màu xanh dương (lõm vào) / đỏ (lệch ra), chú giải thu gọn, thêm thanh công cụ phụ mà vẫn giữ `Chơi lại` trong màn hình đầu |
| `390×844` (`DPR 3`) | `390x844-{ordinary,high-accuracy,near-perfect,closure-gap,inward,outward}.png` | Như trên với độ sắc nét cao ở `DPR 3` |
| `1366×768` (`DPR 1`) | `1366x768-{ordinary,high-accuracy,near-perfect,closure-gap,inward,outward}.png` | So sánh trực quan rõ rệt giữa `before` (nét tím che khuất hoàn toàn vòng xanh) và `after` (vòng xanh nét đứt nổi sắc nét trên nét tím) |

## 2. Ảnh Chức năng Bổ sung `after/` (30 ảnh)

- **Desktop (`14` ảnh):**
  - `desktop-overlay-visible.png`, `desktop-overlay-hidden.png`
  - `desktop-worst-inward.png`, `desktop-worst-outward.png`
  - `desktop-near-perfect.png`, `desktop-closure-gap.png`
  - `desktop-magnifier-2x.png`, `desktop-magnifier-8x.png`, `desktop-magnifier-32x.png`
  - `desktop-expanded-overlay-visible.png`, `desktop-expanded-overlay-hidden.png`
  - `desktop-retry-reset.png`, `desktop-invalid-state.png`, `desktop-cancelled-state.png`
- **Mobile (`14` ảnh):**
  - `mobile-overlay-visible.png`, `mobile-overlay-hidden.png`
  - `mobile-worst-inward.png`, `mobile-worst-outward.png`
  - `mobile-near-perfect.png`, `mobile-closure-gap.png`
  - `mobile-magnifier-2x.png`, `mobile-magnifier-8x.png`, `mobile-magnifier-32x.png`
  - `mobile-expanded-overlay-visible.png`, `mobile-expanded-overlay-hidden.png`
  - `mobile-retry-reset.png`, `mobile-invalid-state.png`, `mobile-cancelled-state.png`
- **Viewport-only (`2` ảnh):**
  - `vp-320x568-g01-visual.png`
  - `vp-390x844-g01-visual.png`

## 3. Trạng thái Không Tái tạo qua Đầu vào Trình duyệt Hợp lệ

- **`100,00%` tuyệt đối trên G01 qua pointer trình duyệt:** Phép quy đổi CSS pixel → tọa độ thực `1.000 × 1.000` sinh sai số dấu phẩy động IEEE-754 khi kiểm tra `x² + y² === R²` trên toàn bộ `>= 24` điểm. Đã kiểm chứng toàn vẹn nhánh `isExactPerfect === true` (không vẽ bất kỳ dấu lỗi nào) bằng unit test **`VIS-UNIT-17`** với tập điểm lưới nguyên chính xác `R = 325`. Không giả tạo trạng thái `100,00%` trong giao diện production.
