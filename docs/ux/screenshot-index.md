# Chỉ mục Bằng chứng Ảnh chụp Màn hình — Almost100 (P4-01)

- **Thư mục lưu trữ:** [docs/screenshots/p4-01/](file:///d:/SourceCode/Test/AI/Almost100/docs/screenshots/p4-01/)
- **Tổng số ảnh:** **60** tệp PNG (chụp trực tiếp từ bản static production `out/` trên Chromium headless).
- **Phạm vi viewport:** `320x568` (Touch/Mobile), `390x844` (Touch/Mobile), `768x1024` (Tablet/Desktop), `1366x768` (Laptop), `1920x1080` (Desktop FHD).

---

## 1. Ma trận Phủ sóng theo Viewport & Trạng thái

| Viewport | Trang chủ | G01 Vẽ vòng tròn | G02 Tìm tâm | G03 Đếm 10 giây |
|---|---|---|---|---|
| `320x568` (Mobile nhỏ, Touch) | Ready (`home`) | `ready`, `result` | `playing`, `result` | `ready`, `playing`, `result` |
| `390x844` (Mobile chuẩn, Touch) | Ready (`home`) | `ready`, `invalid`, `playing`, `cancelled`, `result` | `playing`, `playing-magnifier`, `result`, `near-perfect-personal-best` | `ready`, `playing`, `result` |
| `768x1024` (Tablet) | Ready (`home`) | `ready`, `result` | `playing`, `result` | `ready`, `playing`, `result` |
| `1366x768` (Laptop) | Ready (`home`) | `ready`, `invalid`, `playing`, `result` + `near-perfect`, `below-50` | `playing`, `result`, `near-perfect-personal-best` + `below-50`, `exact-100` | `ready`, `playing`, `result`, `cancelled` + 7 dải điểm |
| `1920x1080` (Desktop FHD) | Ready (`home`) | `ready`, `result` | `playing`, `result` | `ready`, `playing`, `result` |

---

## 2. Danh mục Chi tiết 60 Ảnh chụp Bằng chứng

### Nhóm 1: Viewport `320x568` (Mobile nhỏ — Touch)
| Tên tệp | Trò chơi / Trang | Viewport | Trạng thái | Ghi chú quan sát |
|---|---|---|---|---|
| [vp-320x568-home.png](file:///d:/SourceCode/Test/AI/Almost100/docs/screenshots/p4-01/vp-320x568-home.png) | `home` (`/`) | `320x568` | `homepage` | Không tràn ngang (`320px`), xếp dọc 3 thẻ game. |
| [vp-320x568-g01-ready.png](file:///d:/SourceCode/Test/AI/Almost100/docs/screenshots/p4-01/vp-320x568-g01-ready.png) | `G01 Vẽ vòng tròn` | `320x568` | `ready` | Canvas `252×252px`; `scrollHeight: 664px`; `Hủy lượt` màu tím nổi bật. |
| [vp-320x568-g01-result.png](file:///d:/SourceCode/Test/AI/Almost100/docs/screenshots/p4-01/vp-320x568-g01-result.png) | `G01 Vẽ vòng tròn` | `320x568` | `result` (`88,36%`) | `Chơi lại` nằm trong `568px` (`y=444..488`); phần giải thích nằm dưới nếp gấp (`845px`). |
| [vp-320x568-g02-playing.png](file:///d:/SourceCode/Test/AI/Almost100/docs/screenshots/p4-01/vp-320x568-g02-playing.png) | `G02 Tìm tâm` | `320x568` | `playing` | Vào thẳng bàn chơi `252×252px`, không tràn ngang. |
| [vp-320x568-g02-result.png](file:///d:/SourceCode/Test/AI/Almost100/docs/screenshots/p4-01/vp-320x568-g02-result.png) | `G02 Tìm tâm` | `320x568` | `result` (`88,71%`) | `Chơi lại` thấy ngay; bảng tọa độ lệch nằm dưới `568px` (`scrollHeight: 922px`). |
| [vp-320x568-g03-ready.png](file:///d:/SourceCode/Test/AI/Almost100/docs/screenshots/p4-01/vp-320x568-g03-ready.png) | `G03 Đếm 10 giây` | `320x568` | `ready` | Mặt đồng hồ `258×258px`, nút `Bắt đầu` nằm vừa trong `568px` (`bottom=558`). |
| [vp-320x568-g03-playing.png](file:///d:/SourceCode/Test/AI/Almost100/docs/screenshots/p4-01/vp-320x568-g03-playing.png) | `G03 Đếm 10 giây` | `320x568` | `playing` | Ẩn đồng hồ (`?`), nút `Dừng` vừa tầm ngón cái. |
| [vp-320x568-g03-result.png](file:///d:/SourceCode/Test/AI/Almost100/docs/screenshots/p4-01/vp-320x568-g03-result.png) | `G03 Đếm 10 giây` | `320x568` | `result` (`99,63%`) | `Chơi lại` trong viewport; badge `Muộn 37 ms` bị đẩy xuống dưới `568px`. |

### Nhóm 2: Viewport `390x844` (Mobile chuẩn — Touch)
| Tên tệp | Trò chơi / Trang | Viewport | Trạng thái | Ghi chú quan sát |
|---|---|---|---|---|
| [vp-390x844-home.png](file:///d:/SourceCode/Test/AI/Almost100/docs/screenshots/p4-01/vp-390x844-home.png) | `home` (`/`) | `390x844` | `homepage` | Hero + CTA `Thử ngay` / `Kỷ lục` + thẻ đầu G01 nằm gọn màn hình đầu. |
| [vp-390x844-g01-ready.png](file:///d:/SourceCode/Test/AI/Almost100/docs/screenshots/p4-01/vp-390x844-g01-ready.png) | `G01 Vẽ vòng tròn` | `390x844` | `ready` | Canvas `356×356px`, toàn bộ panel vừa khít `844px` (`scrollHeight: 844px`). |
| [vp-390x844-g01-invalid.png](file:///d:/SourceCode/Test/AI/Almost100/docs/screenshots/p4-01/vp-390x844-g01-invalid.png) | `G01 Vẽ vòng tròn` | `390x844` | `invalid` | Nét thiếu cung (`90°`) quay về `READY`, xóa nét trên canvas, hiện cảnh báo tím. |
| [vp-390x844-g01-playing.png](file:///d:/SourceCode/Test/AI/Almost100/docs/screenshots/p4-01/vp-390x844-g01-playing.png) | `G01 Vẽ vòng tròn` | `390x844` | `playing` | Đang vẽ dở nét tím + chấm đầu xanh dương, không gợi ý vòng chuẩn. |
| [vp-390x844-g01-cancelled.png](file:///d:/SourceCode/Test/AI/Almost100/docs/screenshots/p4-01/vp-390x844-g01-cancelled.png) | `G01 Vẽ vòng tròn` | `390x844` | `cancelled` | `touchCancel` kích hoạt `Lượt chơi đã hủy` + nút `Thử lại`. |
| [vp-390x844-g01-result.png](file:///d:/SourceCode/Test/AI/Almost100/docs/screenshots/p4-01/vp-390x844-g01-result.png) | `G01 Vẽ vòng tròn` | `390x844` | `result` (`91,76%`) | Chú giải và lời khuyên lệch nằm dưới `Chơi lại` / `Trò tiếp` (`scrollHeight: 993px`). |
| [vp-390x844-g02-playing.png](file:///d:/SourceCode/Test/AI/Almost100/docs/screenshots/p4-01/vp-390x844-g02-playing.png) | `G02 Tìm tâm` | `390x844` | `playing` | Bảng `356×356px`, hiện `Hủy lượt` màu tím làm nút nổi bật nhất panel. |
| [vp-390x844-g02-magnifier.png](file:///d:/SourceCode/Test/AI/Almost100/docs/screenshots/p4-01/vp-390x844-g02-magnifier.png) | `G02 Tìm tâm` | `390x844` | `playing-magnifier` | Kính lúp cảm ứng `2.6x` bật lên phía trên điểm chạm, không lộ tâm thật. |
| [vp-390x844-g02-result.png](file:///d:/SourceCode/Test/AI/Almost100/docs/screenshots/p4-01/vp-390x844-g02-result.png) | `G02 Tìm tâm` | `390x844` | `result` (`83,23%`) | `Kỷ lục đầu tiên`, `scrollHeight: 1032px`. |
| [vp-390x844-g02-near-perfect-pb.png](file:///d:/SourceCode/Test/AI/Almost100/docs/screenshots/p4-01/vp-390x844-g02-near-perfect-pb.png) | `G02 Tìm tâm` | `390x844` | `near-perfect-personal-best` (`99,02%`) | `Kỷ lục mới!` + `Cận cảnh vùng tâm` phóng đại (`dx=3, dy=1`). |
| [vp-390x844-g03-ready.png](file:///d:/SourceCode/Test/AI/Almost100/docs/screenshots/p4-01/vp-390x844-g03-ready.png) | `G03 Đếm 10 giây` | `390x844` | `ready` | Vừa khít `844px`, đồng hồ `362×362px`. |
| [vp-390x844-g03-playing.png](file:///d:/SourceCode/Test/AI/Almost100/docs/screenshots/p4-01/vp-390x844-g03-playing.png) | `G03 Đếm 10 giây` | `390x844` | `playing` | Ẩn đồng hồ (`?`), nút `Dừng` ở vị trí `y=630..674`. |
| [vp-390x844-g03-result.png](file:///d:/SourceCode/Test/AI/Almost100/docs/screenshots/p4-01/vp-390x844-g03-result.png) | `G03 Đếm 10 giây` | `390x844` | `result` (`99,63%`) | `scrollHeight: 897px`; `TimingDeviation` nằm dưới hàng nút. |

### Nhóm 3: Viewport `768x1024` (Tablet)
| Tên tệp | Trò chơi / Trang | Viewport | Trạng thái | Ghi chú quan sát |
|---|---|---|---|---|
| [vp-768x1024-home.png](file:///d:/SourceCode/Test/AI/Almost100/docs/screenshots/p4-01/vp-768x1024-home.png) | `home` (`/`) | `768x1024` | `homepage` | Lưới card gọn, không tràn ngang. |
| [vp-768x1024-g01-ready.png](file:///d:/SourceCode/Test/AI/Almost100/docs/screenshots/p4-01/vp-768x1024-g01-ready.png) | `G01 Vẽ vòng tròn` | `768x1024` | `ready` | Vùng chơi `434×434px`, vừa khít `1024px`. |
| [vp-768x1024-g01-result.png](file:///d:/SourceCode/Test/AI/Almost100/docs/screenshots/p4-01/vp-768x1024-g01-result.png) | `G01 Vẽ vòng tròn` | `768x1024` | `result` (`93,24%`) | Toàn bộ kết quả + chú giải nằm gọn trong `1024px`. |
| [vp-768x1024-g02-playing.png](file:///d:/SourceCode/Test/AI/Almost100/docs/screenshots/p4-01/vp-768x1024-g02-playing.png) | `G02 Tìm tâm` | `768x1024` | `playing` | Vùng chơi `434×434px`, căn giữa theo chiều dọc stack. |
| [vp-768x1024-g02-result.png](file:///d:/SourceCode/Test/AI/Almost100/docs/screenshots/p4-01/vp-768x1024-g02-result.png) | `G02 Tìm tâm` | `768x1024` | `result` (`87,68%`) | Hiển thị đầy đủ các ô độ lệch (`scrollHeight: 1027px`). |
| [vp-768x1024-g03-ready.png](file:///d:/SourceCode/Test/AI/Almost100/docs/screenshots/p4-01/vp-768x1024-g03-ready.png) | `G03 Đếm 10 giây` | `768x1024` | `ready` | Đồng hồ `440×440px`, nút `Bắt đầu` tại `y=735`. |
| [vp-768x1024-g03-playing.png](file:///d:/SourceCode/Test/AI/Almost100/docs/screenshots/p4-01/vp-768x1024-g03-playing.png) | `G03 Đếm 10 giây` | `768x1024` | `playing` | Trạng thái `?` rõ nét trên tablet. |
| [vp-768x1024-g03-result.png](file:///d:/SourceCode/Test/AI/Almost100/docs/screenshots/p4-01/vp-768x1024-g03-result.png) | `G03 Đếm 10 giây` | `768x1024` | `result` (`99,63%`) | Vừa khít `1024px`. |

### Nhóm 4: Viewport `1366x768` (Laptop)
| Tên tệp | Trò chơi / Trang | Viewport | Trạng thái | Ghi chú quan sát |
|---|---|---|---|---|
| [vp-1366x768-home.png](file:///d:/SourceCode/Test/AI/Almost100/docs/screenshots/p4-01/vp-1366x768-home.png) | `home` (`/`) | `1366x768` | `homepage` | Hero + lưới 3 cột hiển thị song song. |
| [vp-1366x768-g01-ready.png](file:///d:/SourceCode/Test/AI/Almost100/docs/screenshots/p4-01/vp-1366x768-g01-ready.png) | `G01 Vẽ vòng tròn` | `1366x768` | `ready` | Layout 2 cột, canvas `594×594px`, vừa khít `768px`. |
| [vp-1366x768-g01-invalid.png](file:///d:/SourceCode/Test/AI/Almost100/docs/screenshots/p4-01/vp-1366x768-g01-invalid.png) | `G01 Vẽ vòng tròn` | `1366x768` | `invalid` | Nét thiếu cung `90°`, thông báo lỗi hiện trên panel phải, canvas xóa trắng. |
| [vp-1366x768-g01-playing.png](file:///d:/SourceCode/Test/AI/Almost100/docs/screenshots/p4-01/vp-1366x768-g01-playing.png) | `G01 Vẽ vòng tròn` | `1366x768` | `playing` | Đang vẽ nét tím quanh tâm `O`. |
| [vp-1366x768-g01-result.png](file:///d:/SourceCode/Test/AI/Almost100/docs/screenshots/p4-01/vp-1366x768-g01-result.png) | `G01 Vẽ vòng tròn` | `1366x768` | `result` (`95,06%`) | Điểm, nút, chú giải và 1 lượt gần nhất gọn gàng (`scrollHeight: 779px`). |
| [vp-1366x768-g02-playing.png](file:///d:/SourceCode/Test/AI/Almost100/docs/screenshots/p4-01/vp-1366x768-g02-playing.png) | `G02 Tìm tâm` | `1366x768` | `playing` | Bảng `594×594px`; `Hủy lượt` màu tím vẫn là CTA nổi bật ở panel phải. |
| [vp-1366x768-g02-result.png](file:///d:/SourceCode/Test/AI/Almost100/docs/screenshots/p4-01/vp-1366x768-g02-result.png) | `G02 Tìm tâm` | `1366x768` | `result` (`88,19%`) | Hiện tâm thật + bạn chọn + bảng 4 ô độ lệch. |
| [vp-1366x768-g02-near-perfect-pb.png](file:///d:/SourceCode/Test/AI/Almost100/docs/screenshots/p4-01/vp-1366x768-g02-near-perfect-pb.png) | `G02 Tìm tâm` | `1366x768` | `near-perfect-personal-best` (`99,43%`) | `Kỷ lục mới!` + `Cận cảnh vùng tâm` + `3 lượt gần nhất`. |
| [vp-1366x768-g03-ready.png](file:///d:/SourceCode/Test/AI/Almost100/docs/screenshots/p4-01/vp-1366x768-g03-ready.png) | `G03 Đếm 10 giây` | `1366x768` | `ready` | Đồng hồ `600×600px`, nút `Bắt đầu` tại `y=428`. |
| [vp-1366x768-g03-playing.png](file:///d:/SourceCode/Test/AI/Almost100/docs/screenshots/p4-01/vp-1366x768-g03-playing.png) | `G03 Đếm 10 giây` | `1366x768` | `playing` | Đồng hồ ẩn (`?`), nút `Dừng` ở cùng vị trí `y=428`. |
| [vp-1366x768-g03-result.png](file:///d:/SourceCode/Test/AI/Almost100/docs/screenshots/p4-01/vp-1366x768-g03-result.png) | `G03 Đếm 10 giây` | `1366x768` | `result` (`99,63%`) | Đủ `Muộn 37 ms` và `3 lượt gần nhất` trong `768px`. |
| [vp-1366x768-g03-cancelled.png](file:///d:/SourceCode/Test/AI/Almost100/docs/screenshots/p4-01/vp-1366x768-g03-cancelled.png) | `G03 Đếm 10 giây` | `1366x768` | `cancelled` | Hủy chủ động (`USER_CANCELLED`), bảo toàn lượt đã lưu trước đó. |

### Nhóm 5: Viewport `1920x1080` (Desktop FHD)
| Tên tệp | Trò chơi / Trang | Viewport | Trạng thái | Ghi chú quan sát |
|---|---|---|---|---|
| [vp-1920x1080-home.png](file:///d:/SourceCode/Test/AI/Almost100/docs/screenshots/p4-01/vp-1920x1080-home.png) | `home` (`/`) | `1920x1080` | `homepage` | Căn giữa max-width `1120px`, vừa hoàn toàn trong `1080px`. |
| [vp-1920x1080-g01-ready.png](file:///d:/SourceCode/Test/AI/Almost100/docs/screenshots/p4-01/vp-1920x1080-g01-ready.png) | `G01 Vẽ vòng tròn` | `1920x1080` | `ready` | Canvas `594×594px`, khoảng thở rộng rãi. |
| [vp-1920x1080-g01-result.png](file:///d:/SourceCode/Test/AI/Almost100/docs/screenshots/p4-01/vp-1920x1080-g01-result.png) | `G01 Vẽ vòng tròn` | `1920x1080` | `result` (`95,06%`) | Toàn bộ kết quả nằm trong `1080px`. |
| [vp-1920x1080-g02-playing.png](file:///d:/SourceCode/Test/AI/Almost100/docs/screenshots/p4-01/vp-1920x1080-g02-playing.png) | `G02 Tìm tâm` | `1920x1080` | `playing` | Canvas `594×594px`, không cuộn dọc. |
| [vp-1920x1080-g02-result.png](file:///d:/SourceCode/Test/AI/Almost100/docs/screenshots/p4-01/vp-1920x1080-g02-result.png) | `G02 Tìm tâm` | `1920x1080` | `result` (`88,11%`) | Cân đối hai cột. |
| [vp-1920x1080-g03-ready.png](file:///d:/SourceCode/Test/AI/Almost100/docs/screenshots/p4-01/vp-1920x1080-g03-ready.png) | `G03 Đếm 10 giây` | `1920x1080` | `ready` | Đồng hồ `600×600px`, cân đối theo chiều dọc. |
| [vp-1920x1080-g03-playing.png](file:///d:/SourceCode/Test/AI/Almost100/docs/screenshots/p4-01/vp-1920x1080-g03-playing.png) | `G03 Đếm 10 giây` | `1920x1080` | `playing` | Trạng thái `?` rõ ràng. |
| [vp-1920x1080-g03-result.png](file:///d:/SourceCode/Test/AI/Almost100/docs/screenshots/p4-01/vp-1920x1080-g03-result.png) | `G03 Đếm 10 giây` | `1920x1080` | `result` (`99,63%`) | Đầy đủ thông số trong `1080px`. |

### Nhóm 6: Bằng chứng Kiểm định Các Dải Điểm Kết quả (`1366x768`)
| Tên tệp | Trò chơi | Dải điểm / Trạng thái | Kết quả đo được | Ghi chú quan sát |
|---|---|---|---|---|
| [band-below-50-g03.png](file:///d:/SourceCode/Test/AI/Almost100/docs/screenshots/p4-01/band-below-50-g03.png) | `G03` | Dưới 50% | `40,00%` (`4,000 s`, Sớm `6.000 ms`) | Câu nhận xét chung chung `"Thử lại xem lần này thế nào!"`. |
| [band-50-80-g03.png](file:///d:/SourceCode/Test/AI/Almost100/docs/screenshots/p4-01/band-50-80-g03.png) | `G03` | 50% – dưới 80% | `70,00%` (`7,000 s`, Sớm `3.000 ms`) | Giống câu nhận xét mốc `40,00%`. |
| [band-80-95-g03.png](file:///d:/SourceCode/Test/AI/Almost100/docs/screenshots/p4-01/band-80-95-g03.png) | `G03` | 80% – dưới 95% | `90,00%` (`9,000 s`, Sớm `1.000 ms`) | Giống câu nhận xét mốc `40,00%` dù chỉ lệch `1 s`. |
| [band-95-99-g03.png](file:///d:/SourceCode/Test/AI/Almost100/docs/screenshots/p4-01/band-95-99-g03.png) | `G03` | 95% – dưới 99% | `97,50%` (`9,750 s`, Sớm `250 ms`) | Feedback `"Cảm nhận thời gian khá tốt!"`. |
| [band-99-9990-g03.png](file:///d:/SourceCode/Test/AI/Almost100/docs/screenshots/p4-01/band-99-9990-g03.png) | `G03` | 99% – dưới 99,90% | `99,63%` (`10,037 s`, Muộn `37 ms`) | Feedback `"Suýt nữa thì hoàn hảo!"`. |
| [band-9990-9999-g03.png](file:///d:/SourceCode/Test/AI/Almost100/docs/screenshots/p4-01/band-9990-9999-g03.png) | `G03` | 99,90% – 99,99% | `99,96%` (`10,004 s`, Muộn `4 ms`) | Feedback `"Gần đến mức khó tin!"`. |
| [band-exact-100-g03.png](file:///d:/SourceCode/Test/AI/Almost100/docs/screenshots/p4-01/band-exact-100-g03.png) | `G03` | Đúng `100,00%` + PB | `100,00%` (`10,000 s`, `0 ms`) | Hiện badge `Hoàn hảo 100,00%!`, vòng đồng hồ xanh và sao lấp lánh. |
| [band-below-50-g02.png](file:///d:/SourceCode/Test/AI/Almost100/docs/screenshots/p4-01/band-below-50-g02.png) | `G02` | Dưới 50% (ngoài hình tròn) | `0,00%` (`E = 609,93` trên `R = 326`) | Hiện rõ đường nối dài từ góc bảng về tâm thật. |
| [band-exact-100-g02.png](file:///d:/SourceCode/Test/AI/Almost100/docs/screenshots/p4-01/band-exact-100-g02.png) | `G02` | Đúng `100,00%` | `100,00%` (`dx = 0, dy = 0`, `R = 326`) | Hiện tâm trùng khớp hào quang vàng và badge `Hoàn hảo 100,00%!`. |
| [band-near-perfect-g01.png](file:///d:/SourceCode/Test/AI/Almost100/docs/screenshots/p4-01/band-near-perfect-g01.png) | `G01` | 99,90% – 99,99% (mở chi tiết) | `99,99%` (`RMS < 0,01`, `181` điểm) | Phát hiện 2 lỗi: nét tím che vòng chuẩn xanh và chuỗi `−< 0,01 đơn vị`. |
| [band-below-50-g01.png](file:///d:/SourceCode/Test/AI/Almost100/docs/screenshots/p4-01/band-below-50-g01.png) | `G01` | Thấp (`65,23%`, hình méo) | `65,23%` (`"Vòng tròn này hơi cá tính!"`) | Hiện rõ 2 đầu nét hở và điểm lồi/lõm nhất. |
