# Chỉ mục Bằng chứng Ảnh Chụp Màn hình — Almost100 (P4-02.3)

- **Thư mục:** `docs/screenshots/p4-02-3/`
- **Tổng số tệp ảnh PNG:** **29**
- **Nguồn chụp:** Playwright Chromium (`desktop-chromium` `1366×768`, `mobile-chromium` `390×844` `hasTouch: true`) và script đo 7 viewport trên bản static export `out/`.

| # | Tên tệp | Thiết bị / Viewport | Trò chơi | Nội dung chứng minh |
|---:|---|---|---|---|
| 1 | `desktop-first-attempt-g03.png` | Desktop `1366×768` | G03 | Lượt đầu tiên (`Kỷ lục đầu tiên`), không hiển thị so sánh lượt trước |
| 2 | `desktop-regressed-g03.png` | Desktop `1366×768` | G03 | Lượt kém hơn (`▼ Chệch hơn lượt trước 43 ms.`) |
| 3 | `desktop-improved-g03.png` | Desktop `1366×768` | G03 | Đổi sớm→muộn vẫn cải thiện (`▲ Bạn chính xác hơn lượt trước 30 ms.`), không phải kỷ lục mới |
| 4 | `desktop-equal-accuracy-g03.png` | Desktop `1366×768` | G03 | Bằng độ lệch tuyệt đối (`9,950 s` vs `10,050 s` → `= Độ chính xác bằng lượt trước.`) |
| 5 | `desktop-new-pb-g03.png` | Desktop `1366×768` | G03 | Kỷ lục mới (`27 ms` so với kỷ lục cũ, `40 ms` so với lượt liền trước) |
| 6 | `desktop-near-perfect-g03.png` | Desktop `1366×768` | G03 | Suýt đạt `99,99%`, chỉ hiển thị 1 dòng so sánh không trùng lặp (`0,6 ms`) |
| 7 | `desktop-exact-100-g03.png` | Desktop `1366×768` | G03 | Hoàn hảo `100,00%` (`rawError === 0`), không có gợi ý sửa lỗi |
| 8 | `desktop-g02-outside-and-direction.png` | Desktop `1366×768` | G02 | Lượt trước ngoài bán kính + khác bán kính: tiến bộ theo điểm phần trăm (không `> 100%`) + `OBS-P4-08` hướng sửa rõ ràng |
| 9 | `desktop-trend-early-g03.png` | Desktop `1366×768` | G03 | Xu hướng 3 lượt dừng sớm liên tiếp |
| 10 | `desktop-trend-late-g03.png` | Desktop `1366×768` | G03 | Xu hướng 3 lượt dừng muộn liên tiếp |
| 11 | `desktop-cancelled-before-valid-g03.png` | Desktop `1366×768` | G03 | Lượt hủy xen giữa lượt hợp lệ (không ghi đè lịch sử) |
| 12 | `mobile-first-attempt-g03.png` | Mobile `390×844` | G03 | Lượt đầu tiên trên mobile |
| 13 | `mobile-regressed-g03.png` | Mobile `390×844` | G03 | Lượt kém hơn trên mobile |
| 14 | `mobile-improved-g03.png` | Mobile `390×844` | G03 | Lượt cải thiện (sớm/muộn) trên mobile |
| 15 | `mobile-equal-accuracy-g03.png` | Mobile `390×844` | G03 | Hòa độ chính xác trên mobile |
| 16 | `mobile-new-pb-g03.png` | Mobile `390×844` | G03 | Kỷ lục mới trên mobile |
| 17 | `mobile-near-perfect-g03.png` | Mobile `390×844` | G03 | Suýt đạt `99,99%` trên mobile |
| 18 | `mobile-exact-100-g03.png` | Mobile `390×844` | G03 | Hoàn hảo `100,00%` trên mobile |
| 19 | `mobile-g02-outside-and-direction.png` | Mobile `390×844` | G02 | Lượt trước ngoài bán kính + `OBS-P4-08` trên mobile |
| 20 | `mobile-trend-early-g03.png` | Mobile `390×844` | G03 | Xu hướng 3 lượt sớm liên tiếp trên mobile |
| 21 | `mobile-trend-late-g03.png` | Mobile `390×844` | G03 | Xu hướng 3 lượt muộn liên tiếp trên mobile |
| 22 | `mobile-cancelled-before-valid-g03.png` | Mobile `390×844` | G03 | Lượt hủy xen giữa lượt hợp lệ trên mobile |
| 23 | `mobile-touch-double-activation.png` | Mobile `390×844` | G03 | Sau chạm đúp thực sự (CDP `Input.dispatchTouchEvent`): giữ nguyên `COMPLETED`, `1` bản ghi lưu |
| 24 | `vp-320x568-g01-with-comparison.png` | Viewport-only `320×568` | G01 | Đủ Điểm + Lỗi + PB + So sánh + `Chơi lại`, không tràn ngang |
| 25 | `vp-320x568-g02-with-comparison.png` | Viewport-only `320×568` | G02 | Đủ Điểm + Hướng sửa `OBS-P4-08` + PB + So sánh + `Chơi lại`, không tràn ngang |
| 26 | `vp-320x568-g03-with-comparison.png` | Viewport-only `320×568` | G03 | Đủ Điểm + Sai số + PB + So sánh + `Chơi lại`, không tràn ngang |
| 27 | `vp-390x844-g01-with-comparison.png` | Viewport-only `390×844` | G01 | Bố cục đầy đủ với dòng so sánh trên smartphone phổ thông |
| 28 | `vp-390x844-g02-with-comparison.png` | Viewport-only `390×844` | G02 | Bố cục đầy đủ với `OBS-P4-08` & dòng so sánh trên smartphone phổ thông |
| 29 | `vp-390x844-g03-with-comparison.png` | Viewport-only `390×844` | G03 | Bố cục đầy đủ với dòng so sánh trên smartphone phổ thông |
