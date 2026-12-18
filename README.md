# Almost100 • Phase 2
Mở thư mục chứa package.json bằng Antigravity trên Windows 11. Cài Node.js 24.x kèm npm. Dùng terminal PowerShell tại thư mục này. Cần Internet khi cài thư viện.

~~~powershell
node --version
npm.cmd --version
npm.cmd ci
npm.cmd run check
npm.cmd run dev
~~~

Chỉ chạy tiếp khi lệnh trước thành công. Nếu phiên bản Node nhỏ hơn 24, cài Node 24 và mở lại terminal. Nếu npm không tìm thấy package.json, kiểm tra Get-Location và Test-Path .\package.json. Lần đầu không cần Git, Go, Python, WSL hay Docker. Mở URL Local do terminal in ra, mặc định http://localhost:3000. Dừng bằng Ctrl+C trước khi build lại. Không mở trực tiếp out/index.html bằng file://.

## Các mốc nghiệm thu
- P2-01 • Windows nhận Node, npm và npm ci thành công với package-lock.json.
- P2-02 • Trang chủ Playful hiện ba thẻ, không tràn ngang ở 390 và 1366 px.
- P2-03 • Ba nút Chơi ngay mở đúng trò. Vẽ vòng kín, chọn tâm, bấm bắt đầu/dừng. Thử lại, hủy lượt, quay lại trang chủ. Kiểm tra kỷ lục sau khi tải lại và nhãn xếp hạng mẫu.
- P2-04 • npm.cmd run check chạy 8 test, build static ra out và typecheck. Chỉ dùng out khi triển khai bản tĩnh tại gốc domain.
- P2-05 • Ghi lại lỗi Console và kết quả từng mục. Prompt trong docs/Antigravity-P2.md.

## Ranh giới
src/app là trang chủ Next.js với Tailwind và CSS Playful. public/prototype.html là bản chuyển tiếp từ Phase 1, giữ logic riêng và dữ liệu cục bộ. src/lib/score.ts là hàm chuẩn hóa độc lập cho Phase 3, chưa được trò chơi gọi. tests kiểm tra hàm này, chưa kiểm tra giao diện. Giao diện hiện dùng tiếng Việt. Bảng hạng minh họa. Chưa triển khai API, tài khoản, quảng cáo hay VPS. Phase 3 sẽ tách game engine và tích hợp hàm chấm điểm.
