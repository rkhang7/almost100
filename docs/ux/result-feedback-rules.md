# Quy tắc So sánh Lượt trước & Phản hồi Theo ngữ cảnh — Almost100 (P4-02.3)

- **Dự án:** Almost100 (`almost100@0.2.0`)
- **Giai đoạn:** `P4-02.3` — Previous Attempt Comparison & Contextual Gameplay Feedback
- **Ngày hoàn tất:** 2026-12-24
- **Nguyên tắc nền tảng:** Mọi phản hồi và chỉ số so sánh đều tính từ dữ liệu đo lường thật, không làm tròn lên `100,00%`, không parse chuỗi đã định dạng và không thay đổi schema lưu trữ `almost100.playful.v2`.

---

## 1. Quy tắc Chọn Lượt liền trước (`selectPreviousValidAttempt`)

Định nghĩa tại [AttemptComparator.ts](file:///d:/SourceCode/Test/AI/Almost100/src/core/results/AttemptComparator.ts).

1. **Điều kiện tương thích bắt buộc (`areResultsComparable`):**
   - Cùng `gameId`
   - Cùng `rulesVersion`
   - Cùng `scoringVersion`
   - Cùng `difficulty`
   - Cùng `inputType` (`mouse`, `touch`, `pen`, `keyboard`, `unknown`)
   - Cùng `unit` (`grid-unit` hoặc `ms`)
2. **Loại trừ tuyệt đối:**
   - Không bao giờ so lượt hiện tại với chính nó.
   - Bỏ qua lượt bị hủy (`status !== 'completed'`), bản ghi lỗi/không hợp lệ (`!isGameResult`), và bản ghi cũ (`legacy`).
   - Không mặc định kỷ lục cá nhân (`previousBest`) là lượt liền trước.
3. **Thứ tự lưu trữ & Xử lý trùng điểm / trùng dấu thời gian:**
   - Tuân thủ thứ tự của `StorageAdapter`: mới nhất đứng trước theo `playedAt`, và khi trùng `playedAt` thì bản ghi được lưu sau đứng ở chỉ số nhỏ hơn.
   - Hỗ trợ cả hai chế độ `alreadyPersisted: false` (trong `GameEngine.complete()` ngay trước `saveResult()`) và `alreadyPersisted: true` (khi đọc lịch sử đã lưu sau khi hoàn tất).
   - Ở chế độ `alreadyPersisted: true`, chỉ loại bỏ đúng bản sao đầu tiên khớp chuẩn (`areResultsCanonicallyEqual`), giữ nguyên bản ghi khác dù trùng điểm hay trùng dấu thời gian.
4. **Ổn định qua React re-render & Clipboard:**
   - `GameEngine.complete()` chụp sẵn `previousAttempt` ngay trước `saveResult()` và đóng băng sâu trong `GameEngineSnapshot` (không ghi thêm trường vào `localStorage`).

---

## 2. Trạng thái & Dữ liệu So sánh Thuần (`comparePreviousAttempt`)

| Trạng thái | Ý nghĩa | Dữ liệu trả về |
|---|---|---|
| `NO_PREVIOUS` | Chưa có lượt hợp lệ tương thích trước đó | `previous: null`, bỏ qua dòng so sánh |
| `IMPROVED` | `compareGameResults(current, previous) === 'better'` | `rawErrorDelta`, `normalizedErrorDelta`, `scorePointsDelta` |
| `REGRESSED` | `compareGameResults(current, previous) === 'worse'` | Như trên (âm ở `scorePointsDelta` / `rawErrorDelta`) |
| `UNCHANGED` | `compareGameResults(current, previous) === 'equal'` | `exactTie: true` |
| `NOT_COMPARABLE` | Lỗi dữ liệu hoặc khác nhóm tương thích | Bỏ qua dòng so sánh, không ném ngoại lệ |

So sánh khác `scale` luôn dùng tỷ số chính xác bằng `BigInt` trong `compareGameResults()` để tránh sai số dấu phẩy động IEEE-754.

---

## 3. Quy tắc So sánh Từng Trò chơi

### G01 — Vẽ vòng tròn (`formatPerfectCircleComparison`)
- Dùng **điểm phần trăm** khi điểm hiển thị thay đổi:
  - Tăng: `"▲ Tăng 2,55 điểm phần trăm so với lượt trước."`
  - Giảm: `"▼ Giảm 0,32 điểm phần trăm so với lượt trước."`
  - Rất nhỏ (`0 < |Δ| < 0,01`): `"Tăng dưới 0,01 điểm phần trăm so với lượt trước."` / `"Giảm dưới 0,01 điểm phần trăm so với lượt trước."`
- Bằng nhau tuyệt đối (`exactTie === true`): `"= Độ chính xác bằng lượt trước."`
- Cùng điểm hiển thị (ví dụ đều `99,99%`) nhưng sai số gốc khác nhau: `"▲ Độ chính xác nhỉnh hơn lượt trước."` / `"▼ Sai số cao hơn nhẹ so với lượt trước."` (không bao giờ báo bằng nhau giả).

### G02 — Tìm tâm (`formatFindCenterComparison` & `OBS-P4-08`)
- **Khác bán kính:** Không bao giờ so trực tiếp khoảng cách thô `rawError`. Chỉ dùng **điểm phần trăm**:
  - `"▲ Bạn tiến bộ 3,25 điểm phần trăm."` / `"▼ Giảm 1,40 điểm phần trăm so với lượt trước."`
  - Không bao giờ gọi hiệu điểm phần trăm là phần trăm giảm độ lệch tương đối.
  - Không bao giờ in các thông điệp vô nghĩa kiểu `"Độ lệch giảm 186,65%"` khi `previous.normalizedError > 1`.
- **Cùng bán kính:** Có thể báo khoảng cách thật:
  - `"▲ Bạn đã gần tâm hơn 2 đơn vị."` / `"▼ Xa tâm hơn lượt trước 3 đơn vị."`
- **Cả hai điểm đều bão hòa `0,00%` nhưng `normalizedError` khác nhau:**
  - Cải thiện: `"▲ Bạn đã gần tâm hơn so với lượt trước."`
  - Kém hơn: `"▼ Bạn chọn xa tâm hơn so với lượt trước."`
- **Hệ quy chiếu hướng sửa nhất quán (`OBS-P4-08`):**
  - Nhãn ô dữ liệu ghi rõ vị trí **điểm bạn chọn**: `Điểm chọn lệch ngang`, `Điểm chọn lệch dọc`.
  - `getFindCenterCorrectionHint(dx, dy)`: `"Tâm thật nằm phía trên bên trái điểm bạn chọn."`
  - `getFindCenterMoveInstruction(dx, dy)`: `"Dịch sang trái 1 đơn vị và lên trên 3 đơn vị."` (luôn chỉ **từ điểm bạn chọn về tâm thật**; `null` khi đúng tâm `dx = 0, dy = 0`).

### G03 — Đếm 10 giây (`formatPerfectSecondComparison`)
- Dựa trên sai số thời gian tuyệt đối:
  - `previousErrorMs = |previousElapsedMs - 10.000|`
  - `currentErrorMs = |currentElapsedMs - 10.000|`
  - `improvementMs = previousErrorMs - currentErrorMs`
- Chuyển từ sớm sang muộn (hoặc ngược lại) **không** bị coi là thụt lùi nếu `|error|` giảm:
  - `9,950 s` → `10,010 s`: `"▲ Bạn chính xác hơn lượt trước 40 ms."`
  - `10,037 s` → `10,003 s`: `"▲ Bạn chính xác hơn lượt trước 34 ms."`
  - `9,980 s` → `10,020 s`: `"= Độ chính xác bằng lượt trước."`
- Sai số chênh nhỏ hơn `0,01 ms`: `"Chính xác hơn dưới 0,01 ms."` / `"Chệch hơn lượt trước dưới 0,01 ms."`

---

## 4. Chính xác Số học & Hiển thị

- Bảo toàn tuyệt đối: `100,00%` **chỉ** khi `rawError === 0`.
- Chuẩn hóa `-0` thành `0` ở mọi trường số trong `AttemptComparator` và `ScoreFormatter`.
- Cấm tuyệt đối hiển thị `+0,00`, `-0,00`, `NaN`, `Infinity`, dấu trừ ghép (`−<`), hay khẳng định hòa giả.
- Định dạng dấu phẩy thập phân tiếng Việt (`vi-VN`) qua `formatPercentagePoints()`, `formatMilliseconds()`, `formatCircleUnits()`, `formatGridDistance()`.

---

## 5. Xu hướng Ngắn hạn (Tối đa 1 thông điệp / màn hình)

- Đặt ở vùng phụ bên dưới `3 lượt gần nhất` (`data-testid="attempt-trend"`), không đẩy nút `Chơi lại` xuống dưới màn hình đầu tiên.
- **G03 (`detectPerfectSecondExtendedTrend`):**
  - 3 lượt gần nhất đều sớm (`all-early`) → `"Bạn đã dừng sớm cả 3 lượt gần nhất. Thử chờ thêm một chút nhé!"`
  - 3 lượt gần nhất đều muộn (`all-late`) → `"Bạn đã dừng muộn cả 3 lượt gần nhất. Thử dừng sớm hơn một chút nhé!"`
  - 4 lượt hợp lệ tăng dần nghiêm ngặt (`improving-streak`) → `"Bạn đang dừng sát 10 giây hơn liên tiếp qua 3 lượt!"`
- **G02 (`detectFindCenterTrend`):**
  - 3 lượt gần nhất cùng lệch 1 hướng (`all-left` / `all-right` / `all-up` / `all-down`) → ví dụ `"3 lượt gần nhất bạn đều chọn lệch sang trái tâm."`
  - Hoặc 4 lượt cải thiện liên tiếp (`improving-streak`) → `"Bạn đang chọn gần tâm hơn liên tiếp qua 3 lượt!"`
- **G01 (`detectPerfectCircleTrend`):**
  - 4 lượt cải thiện liên tiếp (`improving-streak`) → `"Bạn đang cải thiện độ tròn liên tiếp qua 3 lượt!"`
  - Hoặc 3 lượt đều trội khe hở (`0,2 × closureGap > 0,8 × rmsError`) → `"3 lượt gần nhất khe hở hai đầu còn khá lớn. Thử khép nét chậm hơn ở điểm bắt đầu nhé!"`
  - **Giới hạn dữ liệu lịch sử:** Metadata G01 hiện tại không lưu góc `sector` của điểm lệch lớn nhất, nên hệ thống chủ động **không** suy đoán xu hướng lệch hướng góc để tránh bịa đặt dữ liệu.

---

## 6. Thứ tự Ưu tiên Thông điệp & Chống Trùng lặp

1. Điểm tuyệt đối `100,00%` (`Hoàn hảo 100,00%!`)
2. Kỷ lục cá nhân mới (`Kỷ lục mới!`) hoặc hòa kỷ lục (`Bằng kỷ lục cá nhân`)
3. Thông điệp suýt đạt (headline trong `ResultScore`)
4. So sánh với lượt liền trước (`data-testid="previous-attempt-comparison"`, dạng pill nhỏ gọn có biểu tượng `▲`/`▼`/`=` + văn bản)
5. Hướng dẫn sửa lỗi (trong `ResultSummary`)
6. Nhận xét chung

**Quy tắc chống trùng lặp:** Khi `decision.reason === 'improved'`, `record-improvement` khác `null` và `previousAttempt` trùng đúng với `previousBest`, chỉ hiển thị `record-improvement` (không lặp lại `previous-attempt-comparison`). Khi `previousAttempt !== previousBest` (hoặc khi G02 bỏ qua `record-improvement` do `previousBest.normalizedError > 1`), hiển thị dòng so sánh chính xác tương ứng.
