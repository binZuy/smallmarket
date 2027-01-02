# SmallMarket — Phần Mềm POS Bán Lẻ, Kho Hàng, Hóa Đơn Điện Tử M-Invoice & Sổ Quỹ

Hệ thống quản lý bán hàng tại quầy (POS), xuất nhập tồn kho, phát hành Hóa đơn điện tử GTGT **M-Invoice (`1C27TMP` — Phương pháp Khấu trừ)**, Sổ Quỹ thu chi và Xếp ca nhân sự xây dựng trên **Next.js 15 + React 19 + Prisma + Supabase PostgreSQL**.

---

## Tính Năng Chính

1. **Bán Hàng Tại Quầy POS (`/`) & Quét Mã Vạch Đa Thiết Bị:**
   - Hỗ trợ **súng quét mã vạch vật lý (USB / 2.4GHz / Bluetooth / đầu đọc máy POS Windows & Android)** ở chế độ bắt phím HID toàn trang (bóp cò là tự cộng `+1` vào đơn kèm âm báo POS, không cần click chuột vào ô tìm kiếm, có bọc chống lỗi kẹt bộ gõ `VIE` trên Windows).
   - Hỗ trợ **nút `Quét Cam` bằng Camera điện thoại / iPad** ngay tại thanh tìm kiếm (có chế độ *Quét liên tục* nhiều món vào cùng một đơn).
   - Chốt đơn nhanh Tiền mặt (`TM`) / Chuyển khoản (`CK`), tự kiểm tra lệch giá thời gian thực (`409 Conflict`) nếu Admin vừa đổi giá bán.
2. **Quản Lý Danh Mục, Giá Bán & Xuất Nhập Kho (`/inventory` & Thanh `+ Thêm`):**
   - **Thêm / Sửa / Xóa mặt hàng & giá bán** đồng bộ ở cả thanh trượt `+ Thêm` lẫn trang Bảng Giá & Tồn Kho (`/inventory`), hỗ trợ gán mã vạch `SKU` bằng súng quét hoặc Camera, đặt `Xóa giá (0đ)` cho nguyên liệu nội bộ, và tự bảo toàn lịch sử đơn/kho cũ khi xóa mặt hàng (`onDelete: SetNull` + snapshot).
   - Lập phiếu nhập hàng (tự chọn ghi chi vào Sổ Quỹ), phiếu xuất pha chế / hủy hàng hỏng / kiểm kê kho, và xuất bảng kê Excel đầy đủ.
3. **Hóa Đơn Điện Tử M-Invoice & Báo Cáo Khấu Trừ Thuế VAT (`/orders`):**
   - Phát hành HĐĐT theo kiến trúc 2 pha tách rời (không làm chậm quầy thu ngân), tự tra cứu Tên công ty & Địa chỉ theo Mã số thuế, tải & in bản thể hiện PDF hóa đơn.
   - Báo cáo dành riêng cho Giám đốc: Doanh thu trước thuế, VAT đầu ra, VAT đầu vào khấu trừ, VAT dự kiến phải nộp và Lãi thực sau VAT.
4. **Sổ Quỹ Nội Bộ (`/finance`) & Nhân Sự – Xếp Ca (`/shifts`):**
   - Theo dõi thu chi tiền mặt / tài khoản hàng ngày (tự loại trừ trùng lặp với tiền vốn nhập hàng khi tính Lợi nhuận ròng).
   - Xếp lịch ca sáng/chiều theo tuần, sao chép lịch tuần và tính bảng lương theo giờ công.

---

## Tài Khoản & Phân Quyền (`admin` vs `staff`)

Hệ thống sử dụng 2 tài khoản cấu hình qua biến môi trường (trên Vercel: **Settings → Environment Variables**, trên máy cá nhân: file `.env`). Thiếu `AUTH_SECRET` hoặc `ADMIN_PASSWORD` thì toàn bộ ứng dụng tự khóa bảo mật.

| Biến môi trường | Ý nghĩa |
| :--- | :--- |
| `AUTH_SECRET` | Chuỗi bí mật ngẫu nhiên tối thiểu 32 ký tự (tạo bằng `openssl rand -hex 32`) |
| `ADMIN_USERNAME` | Tên đăng nhập Giám đốc / Kế toán (mặc định: `admin`) |
| `ADMIN_PASSWORD` | Mật khẩu `admin` (≥ 8 ký tự) — Toàn quyền quản trị giá nhập/giá bán, Sổ Quỹ, lợi nhuận, lương, HĐĐT |
| `STAFF_USERNAME` | Tên đăng nhập Nhân viên quầy (mặc định: `staff`) |
| `STAFF_PASSWORD` | Mật khẩu `staff` (≥ 8 ký tự, bỏ trống nếu muốn tắt) — Chỉ bán hàng, quét mã, xem tồn & giá bán, xuất/in PDF HĐĐT; ẩn 100% giá vốn, lãi, lương và Sổ Quỹ |

> Đổi tên đăng nhập hoặc mật khẩu trên biến môi trường sẽ tự động đăng xuất toàn bộ các phiên cũ của tài khoản đó.

---

## Chạy Dự Án Tại Máy Cá Nhân (Local Development)

```bash
npm install
npm run dev
```

Mở [http://localhost:3000](http://localhost:3000) trên trình duyệt để sử dụng.

---

## Bộ Tài Liệu Hệ Thống (`docs/`)

- [Hành Trình Thành Lập Công Ty & Nhật Ký Thông Báo Kế Toán – Thuế (`Dutax`)](docs/hanh-trinh-thanh-lap-va-thong-bao-ke-toan.md)
- [Cẩm Nang Điều Hành Công Ty TNHH Thương Mại 3 Thành Viên (Thành lập T11/2026 — Vận hành, Kế toán, Thuế & KPI)](docs/cam-nang-giam-doc-cong-ty-tntm.md)
- [Sổ Tay Vận Hành Giám Đốc (Tài khoản, Quản lý Giá & Mã vạch POS, Thuế VAT, Chi phí)](docs/tai-lieu-van-hanh-giam-doc.md)
- [Tài Liệu Thiết Kế Cơ Sở Dữ Liệu & ERD (`Prisma / PostgreSQL`)](docs/database-design.md)
- [Kế Hoạch & Kiến Trúc Tích Hợp HĐĐT M-Invoice (`1C27TMP`)](docs/minvoice-integration-plan.md)
- [Tài Liệu Tham Chiếu Kỹ Thuật API M-Invoice (`InvoiceApi78`)](docs/minvoice-api-reference.md)
