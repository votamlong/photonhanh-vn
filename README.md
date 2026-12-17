# PhotoNhanh VN — Tiệm Photoshop 1 Chạm

Ứng dụng web làm **Ảnh thẻ chuẩn tiệm** (2×3, 3×4, 4×6, 3.5×4.5 cm) và **Chỉnh sửa ảnh nhanh 1 chạm** chạy hoàn toàn trên trình duyệt (**100% Client-side**, bảo mật tuyệt đối — không gửi ảnh cá nhân lên máy chủ bên thứ ba).

## Tính năng nổi bật

- **Làm ảnh thẻ 1 chạm**:
  - Tách nền AI chạy trực tiếp trên trình duyệt (**MediaPipe Selfie Segmentation**, có cơ chế fallback thông minh nếu trình duyệt yếu) + **Cọ chỉnh tay viền tóc / nền thừa**.
  - **Ghép áo thẻ chuẩn tiệm 1 chạm (Offline)**: Sơ mi Nam, Vest đen + Cà vạt Nam, Vest Nữ, Sơ mi Nữ, Áo dài trắng học sinh/sinh viên (tùy chỉnh độ cao cổ áo & độ rộng vai).
  - Đổi nhanh màu nền chuẩn: Xanh chuẩn (`#0066CC`), Xanh tươi (`#3B82F6`), Trắng (`#FFFFFF`), Đỏ (`#DC2626`), Xám nhạt (`#E5E7EB`) + thanh trượt **Làm mượt viền tóc**.
  - Cắt khung chuẩn kích thước Việt Nam & Quốc tế (`2×3`, `3×4`, `4×6`, `3.5×4.5 cm`) kèm lưới căn mắt / đỉnh tóc / cằm / vai và tự động căn mặt.
  - Chỉnh da & chân dung chuẩn tiệm: `Gốc` / `Sáng nhẹ` / `Đẹp tự nhiên`, **Cọ tẩy mụn / xóa khuyết điểm**, **Khử ám vàng đèn tuýp**, **Đánh đèn Studio 3D**, **Sáng mắt & Trắng răng**, **Hồng hào tự nhiên**.
  - Xoay 90°, lật ngang, chỉnh nghiêng mặt `±15°`.
  - **Dàn trang in tiệm ảnh tự động**: xếp 4, 6, 8, 12 ảnh lên khổ `10×15 cm (4R)`, `A5`, `A4` kèm đường cắt mảnh (crop marks), xuất **JPG 300 DPI** (nhúng metadata JFIF 300 DPI) hoặc **PDF chuẩn kích thước mm**.
- **Chỉnh ảnh nhanh 1 chạm**:
  - Tự động làm đẹp (`Auto Enhance`), cứu ảnh ngược sáng/tối, làm nét ảnh mờ, giảm chói sáng, chuyển ảnh trắng đen rõ nét in giấy tờ, cọ tẩy mụn, khử ám vàng, thêm viền trắng rửa ảnh.
  - 6 thanh trượt tiếng Việt dễ hiểu + 7 bộ lọc màu đời thường.
  - Xóa phông hậu cảnh 1 chạm, cắt theo tỉ lệ (`Tự do`, `1:1`, `4:3`, `16:9`, `3:4`), xoay/lật, thêm chữ ký / đóng dấu watermark.
  - Nén dung lượng ảnh thông minh **dưới 500 KB** hoặc **dưới 2 MB** để nộp hồ sơ online.
- **Studio Gemini AI Pro (BYOK — Tự nhập Gemini API Key của bạn)**:
  - Hỗ trợ trực tiếp `@google/genai` Interactions API với các model ảnh **Nano Banana 2.1**, **Nano Banana 2 Lite**, **Nano Banana 3 (2K/4K & Upscale)**, **Nano Banana Pro**.
  - API Key lưu cục bộ trong `localStorage` của trình duyệt (có nút Kiểm tra kết nối Key & Xóa Key), không gửi qua máy chủ trung gian.
  - 13 lệnh 1 chạm chuẩn tiệm ảnh (giữ nguyên 100% nhận dạng khuôn mặt): thay áo Vest/Sơ mi/Áo dài siêu thật, làm ảnh thẻ Studio nền xanh/trắng, phục chế ảnh cũ mờ/rách, tô màu ảnh đen trắng xưa, nâng nét siêu phân giải HD/4K, xóa bóng kính cận & chói flash, dọn người/vật thừa hậu cảnh, đánh đèn Studio 3D, chỉnh tóc gọn & thần thái tươi tắn.
  - Hỗ trợ nhập lệnh chỉnh ảnh tự do bằng Tiếng Việt, chỉnh nối tiếp nhiều lượt và lưu lịch sử phiên bản AI để chuyển thẳng sang cắt ảnh thẻ `3×4 / 4×6` & dàn trang in `300 DPI`.
- **Tiện ích bổ sung**: Kéo thả ảnh, dán trực tiếp `Ctrl+V`, chụp Webcam/Camera, tự lưu phiên làm việc (tránh mất ảnh khi bấm nhầm `F5`), Hoàn tác/Làm lại (`Ctrl+Z` / `Ctrl+Y`), giữ để so sánh **Trước / Sau**.

## Chạy ngay trên Windows (1 chạm)

Nhấp đúp vào file `start.bat` (hoặc chạy bằng terminal):

```powershell
npm.cmd install
npm.cmd run copy-mediapipe
npm.cmd run build
npm.cmd run preview
```

Sau đó mở trình duyệt tại `http://127.0.0.1:4173`.

## Triển khai miễn phí (Static Web App)

- **GitHub Pages**: Đẩy mã nguồn lên nhánh `main`, vào *Settings → Pages → Source: GitHub Actions* — workflow `.github/workflows/deploy-pages.yml` sẽ tự động build và phát hành.
- **Cloudflare Workers Static Assets / Pages**:
  ```powershell
  npm.cmd run build
  npx.cmd wrangler deploy
  ```
