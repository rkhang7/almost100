# Phân tích Trực quan G01 Vẽ vòng tròn — Almost100 (P4-02.4A)

- **Dự án:** Almost100 (`almost100@0.2.0`)
- **Giai đoạn:** `P4-02.4A` — Perfect Circle Visual Analysis
- **Phạm vi:** Chỉ áp dụng cho **G01 (`perfect-circle`)**; không sửa G02, G03, công thức chấm điểm, kiểm tra hợp lệ hay schema lưu trữ `almost100.playful.v2`.

---

## 1. Luồng Dữ liệu Hình học & Kiến trúc Hiển thị

1. `PerfectCircleController` thu thập điểm thực dấu phẩy động gốc trên hệ tọa độ chuẩn `1.000 × 1.000` (tâm cố định `O = (500, 500)`).
2. Khi thả tay (`pointerup`), `evaluatePerfectCircleStroke()` chạy **đúng 1 lần** và lưu bản chụp `lastEvaluation` chỉ đọc trong bộ nhớ cho trạng thái `COMPLETED` (không lưu quỹ đạo vào `localStorage`).
3. Toàn bộ dữ liệu trình bày (`CircleReferenceProjection`, `CircleWorstDeviationAnnotation`, `CircleVisualFocus`, `CircleMagnifierViewport`) được suy ra trực tiếp từ `evaluation` qua module thuần [visualAnalysis.ts](file:///d:/SourceCode/Test/AI/Almost100/src/games/perfect-circle/visualAnalysis.ts) — không fitting vòng tròn lần hai, không tính lại điểm, không biến đổi điểm gốc.
4. `lastEvaluation`, `showOverlays`, trạng thái kính lúp và hộp thoại phóng lớn đều tự động đặt lại sạch khi `retry()`, bắt đầu lượt mới, hủy lượt (`CANCELLED`), nét vẽ không hợp lệ hoặc `dispose()`.

---

## 2. Thứ tự Lớp Vẽ & Giải pháp Chồng lấp ở Điểm Cao (`>= 99%`)

Ở phiên bản trước (`P4-02.3`), vòng chuẩn xanh nét đứt (`lineWidth = 6`) bị vẽ **bên dưới** nét vẽ tím đặc (`lineWidth = 13`) nên hoàn toàn biến mất ở các lượt `99,24%` và `99,91%`.

Thứ tự lớp mới tại [renderer.ts](file:///d:/SourceCode/Test/AI/Almost100/src/games/perfect-circle/renderer.ts):
1. **Nền trung tính:** `#fffdf6`
2. **Nét vẽ gốc của người chơi:** Tím `#6434dc`, độ dày `11` đơn vị (không tự nối hai đầu, không nắn tròn).
3. *(Chỉ khi `COMPLETED` và `showOverlays === true`)* **Vòng chuẩn tham chiếu đặt LÊN TRÊN:** viền đệm sáng `rgba(255, 253, 246, 0.92)` (`lineWidth = 6.5`, dashed `[16, 12]`) + nét xanh lá `#15803d` (`lineWidth = 3.8`, dashed `[16, 12]`).
4. **Đánh dấu đoạn lệch lớn nhất có hướng** (cục bộ `±4` mẫu, không tô kín cả vòng):
   - **Lệch ra ngoài (`signedDeviation > 0`):** Đỏ `#dc2626`
   - **Lõm vào trong (`signedDeviation < 0`):** Xanh dương `#1d4ed8`
   - **Điểm lệch lớn nhất:** Hình thoi cam `#f97316` có viền trắng + mực tối, kèm đoạn nối nét đứt cam tới chấm xanh lá trên vòng chuẩn.
5. **Điểm đầu / cuối & khe hở:** Hình vuông xanh dương (bắt đầu), tam giác cam (kết thúc), đường nối nét đứt đỏ (khe hở); trùng khớp `100,00%` chỉ hiển thị vòng sáng vàng và **không** vẽ dấu lỗi.
6. *(Khi `showOverlays === false`)* Chỉ vẽ **nền trung tính** và **nét vẽ gốc tím**.

Bảng chú giải trong [CircleResult.tsx](file:///d:/SourceCode/Test/AI/Almost100/src/app/vi/perfect-circle/CircleResult.tsx) được chuyển thành `<details>` thu gọn (`Chú giải màu & ký hiệu`), kết hợp cả **màu sắc, hình dạng và chữ** để không phụ thuộc duy nhất vào màu.

---

## 3. Toán học Kính lúp Vector (`CircleMagnifierPanel`)

- Tập trung vào điểm `focusPoint` của `buildCircleVisualFocus()` (điểm lệch bán kính lớn nhất, hoặc trung điểm khe hở nếu sai số bán kính bằng `0`, hoặc ẩn đối với kết quả `100,00%`).
- Các mức phóng đại: **`2×`, `4×`, `8×` (mặc định), `16×`, `32×`**.
- **Độ rộng vùng nhìn chuẩn (`CIRCLE_MAGNIFIER_BASE_SPAN = 240` đơn vị):**
  - `logicalSpan = 240 / zoom` → `2× = 120`, `4× = 60`, `8× = 30`, `16× = 15`, `32× = 7,5` đơn vị logic.
  - Giữ đúng tỷ lệ vuông `1:1`: `cssSize = Math.min(cssWidth, cssHeight)`.
  - `pixelsPerLogicalUnit = cssSize / logicalSpan`.
  - Ánh xạ tọa độ chính xác: `px = cssSize / 2 + (x - centerX) * pixelsPerLogicalUnit`.
- **Hiển thị vector độ phân giải cao (không phóng to bitmap):**
  - Canvas backing store đặt theo đúng content-box CSS × `devicePixelRatio` (`156/312/468 px` tại `DPR = 1/2/3`).
  - Độ dày nét vẽ cố định theo **CSS pixel** (`3,2 px` nét tím, `2,4 px` vòng chuẩn xanh, `4 px` đoạn lệch, `2,4 px` đoạn nối cam) nên ở `32×` ngay cả độ lệch `0,4` đơn vị vẫn tách biệt rõ ràng mà **không** đẩy xa hay làm méo hình học thật.
- **Thông điệp trung thực với sai số cực nhỏ:**
  - Nếu `absDeviation × pixelsPerLogicalUnit < 1,5 CSS px`, hiển thị: *"Sai lệch quá nhỏ để phân biệt ở mức phóng đại này."*

---

## 4. Hộp thoại Xem lớn (`CircleExpandedModal`)

- Mở bằng nút phụ `"Xem lớn"` (chỉ có ở `COMPLETED`, không mở fullscreen trình duyệt, không chuyển route, không lưu `localStorage`).
- Tái sử dụng trực tiếp `renderPerfectCircleBoard()` theo vector độ phân giải cao và đồng bộ nút `"Ẩn gợi ý"` / `"Hiện gợi ý"` với bảng chính.
- Hỗ trợ `role="dialog"`, `aria-modal="true"`, nút `"Đóng"` rõ ràng, phím `Escape`, bẫy tiêu điểm `Tab`/`Shift+Tab`, khôi phục tiêu điểm về nút `"Xem lớn"`, khóa cuộn nền và khôi phục chính xác vị trí cuộn cũ khi đóng.

---

## 5. Xác minh Hiệu năng

- **Không có vòng lặp animation (`rAF`) khi kết quả đứng yên:** Cả `CanvasSurface`, `CircleMagnifierPanel` và `CircleExpandedModal` chỉ vẽ lại đúng 1 khung khi có thay đổi trạng thái (`showOverlays`, `zoomLevel`, `open`, hoặc `ResizeObserver`).
- Toàn bộ `ResizeObserver`, `window.resize`, `keydown`, `cancelAnimationFrame` và scroll lock đều được dọn sạch trong hàm cleanup của `useEffect`.
- **Bằng chứng thực nghiệm:** Đã chạy lặp lại 3 lần (`24/24 PASS`, `2.6m`) toàn bộ chu trình bật/tắt gợi ý, đổi mức zoom `2×`/`8×`/`32×`, mở/resize/đóng hộp thoại xem lớn và retry reset với **`0` lỗi page/console**. (Chưa chạy heap profiler dài hạn để tuyên bố tuyệt đối không có rò rỉ bộ nhớ trình duyệt.)
