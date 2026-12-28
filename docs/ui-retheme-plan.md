# Kế Hoạch Thay Đổi Toàn Bộ Template & Tông Màu Hệ Thống (`smallmarket`)

> **Mục tiêu:** Loại bỏ hoàn toàn tông màu cũ (Nâu đỏ `#2d1b22` / Kem hồng `#fdf7f4` / Hồng-Vàng `rose-*` + `amber-*`), chuẩn hóa hệ thống bằng **Design Tokens (CSS Variables + Tailwind Theme)** để giao diện đồng bộ, chuyên nghiệp, dễ nhìn cho thu ngân & giám đốc, và dễ đổi màu sau này chỉ ở 1 nơi duy nhất.

---

## 1. Kết quả rà soát hiện trạng màu sắc trong mã nguồn

Hiện tại toàn bộ màu sắc đang bị viết cứng (hardcode) rải rác ở **11 file** (`~576` vị trí):

| Nhóm file | Số vị trí màu cũ | Thành phần chính |
| :--- | :---: | :--- |
| `src/app/globals.css` & `layout.tsx` | Nền + Scrollbar | `#F0FDF4`, `#fcefe9`, `#f4c2c2` |
| `src/components/Navbar.tsx` & `ProductSidebar.tsx` & `InvoiceModal.tsx` | 109 | Header `#2d1b22`, viền `#422933`, nút gradient `rose`/`amber` |
| `src/app/page.tsx` (Bán hàng POS) | 60 | Nền `#fdf7f4`, thẻ sản phẩm `rose-100`, thanh tổng kết `#2d1b22` |
| `src/app/inventory/page.tsx` (Xuất nhập kho) | 176 | Tab, bảng, badge, modal, bộ lọc `rose-*` / `amber-*` |
| `src/app/orders/page.tsx` (Doanh thu & Hóa đơn) | 160 | KPI cards, bảng, thẻ Net Profit `#2d1b22`, nút `rose-*` |
| `src/app/shifts/page.tsx` (Xếp ca) | 51 | Lịch tuần/tháng, modal phân ca |
| `src/app/login/page.tsx` & `finance/page.tsx` | 17 | Nền login `#2d1b22`, input `rose-200`, Sổ quỹ |

---

## 2. Kiến trúc Template mới (Dùng Design Tokens tập trung)

Thay vì tiếp tục hardcode mã hex và `rose-*` rải rác, hệ thống sẽ chuyển sang **4 lớp màu chuẩn** định nghĩa tại `src/app/globals.css` + `tailwind.config.ts`:

1. **`surface` (Nền & Thẻ):**
   - Nền trang chính (`--bg-app`): Sáng sạch, dịu mắt khi nhìn màn hình thu ngân 8–12 tiếng/ngày.
   - Nền thẻ/bảng (`--bg-card`): Trắng tinh `#FFFFFF` kèm viền mảnh sắc nét (`--border-subtle`).
   - Thanh điều hướng & thanh chốt đơn (`--bg-shell`): Tối hoặc Sáng đồng nhất theo template chọn.
2. **`brand` (Màu chủ đạo — Primary):** Dùng cho nút hành động chính (*Chốt Đơn*, *Đăng nhập*, tab đang chọn, icon thương hiệu).
3. **`accent` (Màu nhấn phụ — Secondary):** Dùng cho nút phụ trợ (*Thêm sản phẩm*, *Xuất HĐĐT*).
4. **`semantic` (Màu trạng thái nghiệp vụ — Giữ chuẩn quốc tế):**
   - **Thành công / Lãi / Đã xuất HĐ:** Xanh lá (`emerald`).
   - **Cảnh báo / Sắp hết hàng / HĐ Chờ ký:** Vàng hổ phách (`amber`).
   - **Lỗi / Hết hàng / Chi phí:** Đỏ (`red`).

---

## 3. Phương án Template đã chốt: **Modern Retail — Xám Slate & Xanh Ngọc Emerald**

> [!IMPORTANT]
> **Cấu hình đã chọn:** **Phương án A (Modern Retail)** kết hợp **Navbar tối sang trọng (`#0F172A`) + Nền nội dung sáng (`#F8FAFC`)**.

| Thành phần | Mã màu / Class mới | Thay thế cho màu cũ |
| :--- | :--- | :--- |
| **Nền trang chính (`--bg-app`)** | `#F8FAFC` (`bg-slate-50`) | `#fdf7f4` / `#F0FDF4` |
| **Thanh Navbar, Thanh Chốt đơn & Login (`--bg-shell`)** | `#0F172A` (`bg-slate-900`), viền `#1E293B` (`border-slate-800`) | `#2d1b22`, `#422933` |
| **Thẻ nội dung / Bảng (`--bg-card`)** | `#FFFFFF` (`bg-white`), viền `border-slate-200` | `border-rose-100` / `border-rose-200` |
| **Màu chủ đạo (Primary — Nút Chốt đơn, Tab chọn, Focus)** | `emerald-600` (`#059669`), hover `emerald-500` | `rose-500` → `amber-500` |
| **Màu nhấn phụ (Secondary — Nút Thêm, Tra MST)** | `teal-500` / `sky-500` hoặc `emerald-400` trên nền tối | `amber-400` |
| **Scrollbar** | Track `#f1f5f9`, Thumb `#cbd5e1` | `#fcefe9`, `#f4c2c2` |

---

## 4. Lộ trình Thực hiện (4 Bước)

1. **Bước 1 — Thiết lập Design Tokens (`globals.css` & `tailwind.config.ts`):**
   - Khai báo CSS variables (`--bg-app`, `--bg-shell`, `--brand`, `--brand-hover`, `--border-base`...) và map vào `tailwind.config.ts` để toàn bộ app dùng chung 1 nguồn chân lý.
2. **Bước 2 — Đổi vỏ giao diện chung (`Navbar`, `Login`, `ProductSidebar`, `InvoiceModal`, `ProductIcon`):**
   - Đồng bộ thanh menu trên cùng, màn hình đăng nhập, sidebar thêm/sửa sản phẩm và modal xuất hóa đơn.
3. **Bước 3 — Đổi các màn hình nghiệp vụ (`POS /`, `Xuất Nhập /inventory`, `Doanh Thu /orders`, `Xếp Ca /shifts`, `Sổ Quỹ /finance`):**
   - Chuyển đổi toàn bộ `576` vị trí màu `rose`/`amber`/`#2d1b22`/`#fdf7f4` sang hệ thống màu mới, đồng thời tinh chỉnh độ tương phản chữ và khoảng cách bảng biểu cho gọn, dễ đọc.
4. **Bước 4 — Kiểm tra Build & Responsive (Desktop + Mobile):**
   - Chạy `npx tsc --noEmit` & `npm run build` đảm bảo không lỗi và giữ nguyên 100% logic nghiệp vụ + M-Invoice.
