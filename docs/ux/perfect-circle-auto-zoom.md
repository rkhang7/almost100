# Đặc tả Kỹ thuật Tự động Phóng đại (Auto Zoom) Kính lúp G01 — Almost100 (P4-02.4A.1)

- **Dự án:** Almost100 (`almost100@0.2.0`)
- **Giai đoạn:** `P4-02.4A.1` — Giải quyết `ISSUE-P4-14`
- **Phạm vi:** Chỉ sửa kính lúp và module hỗ trợ hiển thị hình học của **G01 Vẽ vòng tròn**.

---

## 1. Tái hiện Lỗi Gốc (`ISSUE-P4-14`)

Trước khi sửa, kính lúp cố định `logicalSpan = 240 / zoom` và đặt tâm nhìn đúng tại điểm người chơi vẽ lệch nhất (`actualPoint`):

- **Mẫu `64` đơn vị (`89,26%`, `radius = 260 + 32·cos(2θ)`, khung `160×160 CSS px`, `DPR 2`):**
  - `2×` → `referencePoint.y = 165,33 px` (ngoài khung `160 px`)
  - `8×` → `referencePoint.y = 421,33 px` (ngoài khung `160 px`)
  - `32×` → `referencePoint.y = 1.445,33 px` (ngoài khung `160 px`)
  - Cờ `isDeviationDistinguishable` cũ vẫn trả về **`true`**.
- **Mẫu suýt hoàn hảo `0,008` đơn vị (`99,99%`, `radius = 260 + 0,004·cos(2θ)`):**
  - `2×` → tách `0,011 CSS px`
  - `8×` → tách `0,043 CSS px`
  - `32×` → tách `0,171 CSS px`
  - Dải zoom thủ công cũ (`2×–32×`) không đủ để phân biệt bằng mắt.

---

## 2. Toán học Tự động Đóng khung (`Auto Zoom`)

Định nghĩa tại [visualAnalysis.ts](file:///d:/SourceCode/Test/AI/Almost100/src/games/perfect-circle/visualAnalysis.ts):

- **Tâm quan sát:** Luôn lấy trung điểm giữa hai điểm đo được:
  - `centerX = (actual.x + reference.x) / 2`
  - `centerY = (actual.y + reference.y) / 2`
- **Mục tiêu tách biệt:** `CIRCLE_MAGNIFIER_AUTO_TARGET_RATIO = 0,32` (32% cạnh nhỏ hơn của khung kính lúp) kèm vùng lề an toàn `CIRCLE_MAGNIFIER_MARKER_PADDING_PX = 16 CSS px`.
- **Biên zoom an toàn hữu hạn:** `[0,25×, 16.384×]` (`CIRCLE_MAGNIFIER_MIN_AUTO_ZOOM` .. `CIRCLE_MAGNIFIER_MAX_AUTO_ZOOM`).
  - Tại `16.384×` trên khung `160 px`: `logicalSpan ≈ 0,01465` đơn vị logic (`~10.923 px/đơn vị`), giúp tách rõ độ lệch `0,008` đơn vị thành khoảng `~51,2 px` (trong Auto mode ~32% khung, hoặc `~87,4 px` ở trần zoom an toàn).
- **Nhãn hiển thị trung thực (`formatMagnifierZoomLabel`):**
  - Dùng chuẩn số tiếng Việt: `"Tự động · 1,2×"`, `"Tự động · 8×"`, `"Tự động · 9.600×"`, `"32×"`.

---

## 3. Phân loại Hiển thị (`MagnifierVisibilityStatus`)

| Trạng thái | Ý nghĩa | Thông báo người dùng |
|---|---|---|
| `visible` | Cả 2 điểm nằm trong vùng an toàn và tách `>= 1,5 CSS px` | Không hiện cảnh báo |
| `reference-offscreen` / `actual-offscreen` | Zoom thủ công làm điểm chuẩn hoặc điểm vẽ ra khỏi khung | *"Điểm chuẩn nằm ngoài vùng phóng đại. Chọn Tự động để xem cả hai điểm."* + nút **`Về Tự động`** |
| `too-small` | Cả 2 điểm trong khung nhưng tách `< 1,5 CSS px` | *"Sai lệch quá nhỏ để phân biệt ở mức phóng đại này."* |
| `max-zoom-too-small` | Đã chạm trần `16.384×` mà vẫn `< 1,5 CSS px` | *"Đã đạt giới hạn phóng đại an toàn. Sai lệch quá nhỏ để phân biệt ở mức phóng đại này."* |
| `no-reference` / `coincident` | Thiếu điểm chiếu chuẩn hoặc hai điểm trùng nhau | Không bịa khoảng cách |

---

## 4. Ổn định Số học ở Zoom Cao (`renderer.ts`)

1. **Lưới tọa độ hữu hạn (`chooseMagnifierGridStep`):** Chọn bước `1, 2, 5 × 10^k` cho ~4–12 đường lưới mỗi trục ở mọi mức zoom, kèm chốt cứng `count < 32`.
2. **Cung tròn tham chiếu giới hạn cục bộ (`drawBoundedReferenceArc`):** Khi `radiusPx > 4096`, chỉ vẽ cung tròn nội suy chính xác **48 đoạn** quanh góc nhìn hiện tại qua `mapLogicalToMagnifierCss()` (cùng hệ biến đổi trừ tâm trước khi nhân tỷ lệ), tránh lỗi raster hóa cung cực lớn của Skia.
3. **Chỉ báo mép khung (`drawOffscreenEdgeIndicator`):** Khi zoom thủ công làm điểm chuẩn ra ngoài khung, vẽ mũi tên cam nhỏ ở biên khung chỉ đúng hướng tới điểm chuẩn mà không giả tạo chấm điểm chuẩn bên trong khung.
