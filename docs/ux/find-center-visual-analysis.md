# Phân tích Trực quan G02 Tìm tâm — Almost100 (`P4-02.4B`)

## 1. Quy ước tọa độ và vector điều chỉnh

Hệ tọa độ logic của G02 là lưới `1.000 × 1.000` (gốc `(0, 0)` ở góc trên trái, trục `+Y` hướng xuống dưới).

- Điểm tâm thật: `(centerX, centerY)`
- Điểm người chơi chọn: `(selectedX, selectedY)`
- Độ lệch vị trí chọn: `offsetX = selectedX - centerX`, `offsetY = selectedY - centerY`
- **Vector điều chỉnh** (từ điểm chọn hướng về tâm thật):
  - `correctionX = centerX - selectedX`
  - `correctionY = centerY - selectedY`
- Khoảng cách Euclidean thực tế: `distance = Math.hypot(correctionX, correctionY)`
- Trung điểm đóng khung: `midpoint = ((centerX + selectedX) / 2, (centerY + selectedY) / 2)`

Tất cả được tính trong module thuần `src/games/find-center/visualAnalysis.ts` (không phụ thuộc React/DOM, không import chéo từ `perfect-circle`, không làm biến đổi đầu vào).

## 2. Marker & mũi tên điều chỉnh

- **Tím (`#6434dc`)**: vòng tròn đánh dấu vị trí người chơi chọn.
- **Xanh lá (`#15803d`)**: hình thoi kèm chữ thập đánh dấu tâm thật.
- **Cam (`#f97316`)**: mũi tên điều chỉnh từ điểm chọn hướng về tâm thật, đầu tam giác tính bằng `computeArrowheadTriangle`.
- Khi khoảng cách ngắn (`< 34 × unitScale`), dùng đoạn nối gọn để không che khuất marker.
- Khi đúng tâm (`isExactCenter === true`), chỉ vẽ một marker vàng/xanh/tím hợp nhất và không vẽ mũi tên độ dài 0.

## 3. Kính lúp thích ứng (`Tự động` + `2×..32×`)

- Mặc định mở ở chế độ `Tự động` (`mode = 'auto'`), đóng khung tại `midpoint` với biên zoom an toàn `[0.1×, 256×]`.
- Hỗ trợ đường gióng ngang/dọc tùy chọn (`Đường gióng`) vẽ nét đứt qua góc chiếu `(centerX, selectedY)`, tự bỏ qua trục bằng 0.
- Ở chế độ thủ công (`2×`, `4×`, `8×`, `16×`, `32×`), phân loại trung thực trạng thái hiển thị (`visible`, `center-offscreen`, `selected-offscreen`, `both-offscreen`, `exact-center`). Khi có điểm ra khỏi khung, hiện cảnh báo kèm nút `Về Tự động`.
- Hỗ trợ chuẩn DPR `1 / 2 / 3` bằng cách đo content-box `<canvas>` với `ResizeObserver`.

## 4. Điều khiển bàn phím chính xác

- `ArrowLeft` / `ArrowRight` / `ArrowUp` / `ArrowDown`: di chuyển `1` đơn vị logic.
- `Shift + Arrow`: di chuyển `10` đơn vị logic.
- `Enter`: xác nhận chọn tâm (giữ nguyên chặn repeat).
- Không chặn tổ hợp `Ctrl` / `Meta` / `Alt`, không hoạt động khi đang mở hộp thoại `[role="dialog"]` hoặc đã `COMPLETED`.
