# Sổ Tay Vận Hành Giám Đốc: Tài Khoản, Hóa Đơn GTGT, Thuế VAT & Chi Phí Công Ty (`smallmarket`)

> Tài liệu này tổng hợp toàn bộ kiến thức vận hành và quy tắc quản trị tài chính – thuế dành cho **Giám đốc công ty thương mại nhỏ**, gắn trực tiếp với cách phần mềm `smallmarket` đang hoạt động.

---

## 1. Tài khoản Đăng nhập & Phân quyền Hệ thống (`admin` vs `staff`)

Hệ thống sử dụng đúng **2 tài khoản** cấu hình bằng biến môi trường (trên Vercel: **Settings → Environment Variables**, trên máy cá nhân: file `.env`):

| Tài khoản | Biến cấu hình | Quyền hạn thực tế (Đã khóa chặt cả giao diện lẫn API) |
| :--- | :--- | :--- |
| **Giám đốc / Kế toán (`admin`)** | `ADMIN_USERNAME` (mặc định `admin`)<br>`ADMIN_PASSWORD` (≥ 8 ký tự) | **Toàn quyền:** Xem & sửa giá nhập (`costPrice`), xem lợi nhuận gộp/ròng, báo cáo khấu trừ VAT, Sổ Quỹ (`/finance`), bảng lương nhân viên, xếp ca, xuất/nhập kho, xuất & quản lý HĐĐT. |
| **Nhân viên quầy (`staff`)** | `STAFF_USERNAME` (mặc định `staff`)<br>`STAFF_PASSWORD` (≥ 8 ký tự, bỏ trống là tắt) | **Chỉ tác nghiệp bán hàng:**<br>• **Bán Hàng (`/`):** Chọn món, chọn `TM`/`CK`, xuất & in PDF HĐĐT.<br>• **Tồn Kho (`/inventory`):** Chỉ xem **số lượng tồn kho** & **giá bán ra**.<br>• **Đơn Hàng (`/orders`):** Chỉ xem 50 đơn gần nhất để xuất bù / thử lại / in PDF HĐĐT.<br>• **Xếp Ca (`/shifts`):** Chỉ xem lịch ca tuần.<br>• **Bị chặn/ẩn 100%:** Sổ Quỹ, giá nhập, tiền vốn, lợi nhuận, doanh thu tổng, báo cáo VAT, bảng lương & mức lương/giờ. |

> [!TIP]
> Khi muốn đăng xuất đồng loạt tất cả thiết bị đang đăng nhập (ví dụ khi nhân viên nghỉ việc), chỉ cần đổi `STAFF_PASSWORD` (hoặc `ADMIN_PASSWORD`) trên Vercel rồi Redeploy — mọi phiên cũ tự động hết hiệu lực.

---

## 2. Quy Trình Quản Lý Hàng Hóa, Thêm – Sửa – Xóa Giá Bán & Quét Mã Vạch POS

> **Nguyên tắc phân quyền:** Chỉ tài khoản **`admin`** (Giám đốc / Kế toán) mới có quyền **Thêm mặt hàng, Sửa giá bán / giá nhập, Gán mã vạch và Xóa mặt hàng** (đã khóa cả nút bấm trên giao diện lẫn chặn `403` ở tầng API). Tài khoản **`staff`** chỉ được xem giá bán niêm yết để bán hàng.

### 2.1. Cách THÊM Mặt Hàng Mới & Thiết Lập Giá Bán (3 cách)

1. **Cách 1 — Thêm nhanh từ thanh trượt `+ Thêm` (ở trang Bán Hàng `/` hoặc Xuất Nhập `/inventory`):**
   - Bấm nút **`+ Thêm`** trên thanh Menu (hoặc nút **`Thêm Mặt Hàng`** ở trang `/inventory`).
   - Đặt chuột vào ô **Mã vạch / SKU** rồi bóp cò súng quét mã vạch (hoặc bấm nút **`Quét`** để dùng Camera điện thoại). Hệ thống tự chặn phím `Enter` của súng để không bị lưu form sớm và tự nhảy con trỏ xuống ô Tên mặt hàng.
   - Nhập **Tên mặt hàng**, **Giá bán (VNĐ)**, **Giá nhập (VNĐ)**, **Tồn ban đầu**, **Đơn vị tính**, **Thuế VAT** (`10%`, `8%`, `5%`, `0%`, `KCT`) và tích chọn *Có hóa đơn GTGT đầu vào* → bấm **`Lưu Mặt Hàng Mới`**.
   - Nếu `Tồn ban đầu > 0`, phần mềm tự động ghi luôn 1 dòng nhập kho khởi tạo (`PN-INIT-...`) vào lịch sử kho.
2. **Cách 2 — Thêm ngay khi quét trúng mã vạch lạ lúc đang bán hàng (`/`):**
   - Nếu bắn súng mã vạch vào một món hàng mới chưa từng có trong kho, màn hình sẽ phát 2 tiếng cảnh báo trầm và hiện thanh thông báo vàng kèm nút **`+ Thêm SP với mã này`**.
   - Bấm nút đó (với tài khoản `admin`), khung Thêm mới sẽ mở ra và **điền sẵn mã vạch vừa quét**, chỉ cần gõ tên và giá bán là bán được ngay.
3. **Cách 3 — Nhập theo lô qua tab `Tạo Phiếu Nhập Hàng` (`/inventory`):**
   - Dùng khi nhập một chuyến hàng nhiều món từ nhà cung cấp: chọn hàng có sẵn hoặc gõ tên hàng mới, điền **Số lượng nhập**, **Đơn giá vốn nhập** và **Đơn giá bán lẻ** trên từng dòng (có thể tích tự động ghi khoản chi tiền hàng vào Sổ Quỹ).

### 2.2. Cách SỬA Giá Bán, Giá Nhập & Gán Mã Vạch (2 nơi thao tác)

- **Cách A — Sửa nhanh ngay tại quầy qua thanh trượt `+ Thêm`:**
  - Tại mục *Sửa Giá & Gán Mã Vạch*, gõ tìm tên hoặc mã vạch → bấm **`Sửa`** (hoặc **`Gán Mã`**) → sửa lại **Giá bán**, Giá nhập, Mã vạch, ĐVT, Thuế VAT → bấm **`Lưu`**.
- **Cách B — Sửa chi tiết kèm xem trước % Lãi tại trang `Xuất Nhập` (`/inventory`):**
  - Tại bảng *Bảng Giá & Tồn Kho*, bấm biểu tượng cây bút **`Sửa`** ở cuối dòng sản phẩm (hoặc bắn súng quét mã vạch để lọc đúng món đó ra rồi bấm `Sửa`).
  - Popup **Chỉnh Sửa Giá & Tồn Kho** cho phép sửa đồng thời: Tên mặt hàng, Mã vạch/SKU, Danh mục, ĐVT, Số lượng tồn thực tế, Mức cảnh báo tối thiểu, Đơn giá vốn nhập, **Đơn giá bán lẻ**, Thuế VAT và cờ HĐ đầu vào — đồng thời hiển thị trực tiếp **Lãi chênh lệch trên 1 ĐVT & % Tỷ suất lãi** trước khi bấm **`Lưu Thay Đổi`**.
  - Nếu có chỉnh lại số lượng tồn kho thực tế, hệ thống tự động ghi 1 dòng kiểm kê điều chỉnh (`DC-...`) vào thẻ kho để đối soát.

> [!IMPORTANT]
> **Hai cơ chế bảo vệ tự động khi Giám đốc đổi giá bán:**
> 1. **Chống thu nhầm giá cũ tại quầy (`409 Conflict`):** Nếu Giám đốc vừa đổi giá bán trên máy mình trong lúc nhân viên thu ngân đang chọn sẵn món đó ở màn hình cũ chưa tải lại, khi nhân viên bấm **Chốt Đơn**, Server sẽ tự chặn lại báo *"Giá sản phẩm vừa thay đổi"*, tự cập nhật giá bán mới nhất vào giỏ hàng để thu ngân thu đúng tiền khách.
> 2. **Không làm sai lệch đơn hàng & hóa đơn cũ (`Snapshot`):** Giá bán và giá vốn tại thời điểm bán đã được lưu cứng vào từng dòng `order_items`. Việc tăng/giảm giá bán hôm nay hoàn toàn không làm thay đổi doanh thu, lợi nhuận hay HĐĐT của các đơn đã bán trước đó.

### 2.3. Cách XÓA Giá Bán vs XÓA Hẳn Mặt Hàng

Tùy mục đích quản lý, hệ thống tách rõ **2 mức xóa**:

| Tình huống thực tế | Cách thao tác | Kết quả trong hệ thống |
| :--- | :--- | :--- |
| **1. Chỉ xóa giá bán lẻ** *(chuyển thành Nguyên liệu pha chế nội bộ hoặc tạm ngưng định giá bán lẻ)* | Mở sửa sản phẩm → bấm nút **`Xóa giá (0đ)`** (hoặc nhập `0` / để trống ô Giá bán) → **Lưu**. | Mặt hàng hiển thị nhãn **`Chưa giá` / `Chưa bán`**, vẫn giữ nguyên trong kho để theo dõi số lượng tồn, nhập hàng và xuất dùng pha chế. |
| **2. Xóa hẳn mặt hàng khỏi danh mục kinh doanh** *(hàng bỏ mẫu, nhập nhầm tên)* | Mở sửa sản phẩm (ở thanh `+ Thêm` hoặc popup Sửa tại `/inventory`) → bấm nút **`Xóa` / `Xóa Mặt Hàng`** (biểu tượng thùng rác) → Xác nhận. | Mặt hàng biến mất khỏi màn hình Bán Hàng & Bảng tồn kho hiện tại, nhưng **toàn bộ hóa đơn, doanh thu, lợi nhuận và lịch sử xuất nhập kho cũ của món đó vẫn được bảo toàn 100%** (nhờ cơ chế `onDelete: SetNull` và lưu tên snapshot). |

### 2.4. Vận Hành Máy Quét Mã Vạch & Camera Điện Thoại Trên Các Thiết Bị

- **Tại quầy thu ngân (PC, Laptop, Máy POS Windows, Máy POS Android như Sunmi/iMin):**
  - Cắm súng quét mã vạch (USB / đầu thu không dây 2.4G / Bluetooth) là dùng ngay trên trình duyệt web đã deploy (Vercel HTTPS), **không cần cài driver cầu nối**.
  - Ở màn hình Bán Hàng (`/`), thu ngân **không cần click chuột vào ô Tìm kiếm**: cứ bóp cò súng quét là món hàng tự cộng `+1` vào giỏ kèm tiếng **"bíp"** xác nhận (quét 3 lần = số lượng `3`). Hệ thống đã tự bọc chống lỗi kẹt bộ gõ `VIE` của Windows khi bắn dãy số.
- **Trên Điện thoại / iPad (Bán lưu động hoặc kiểm kho):**
  - Bấm nút **`Quét Cam`** ngay cạnh ô tìm kiếm (ở trang `/` hoặc `/inventory`) để mở Camera sau quét mã EAN-13, UPC, Code-128, QR...
  - Trên trang Bán Hàng (`/`), chế độ **`Quét liên tục: Bật`** cho phép soi liên tiếp nhiều món hàng vào cùng 1 đơn mà không phải bật lại camera nhiều lần.

---

## 3. Cách nhận biết Loại Thuế & Loại Hóa đơn của Công ty

### Cách 1: Đọc trực tiếp từ mã Ký hiệu Hóa đơn trên M-Invoice (Nhanh nhất)
Ví dụ với ký hiệu đã xác nhận của công ty: **`1C27TMP`** (hoặc `1C26TMP` cho năm 2026):

| Vị trí | Ký tự | Ý nghĩa |
| :---: | :---: | :--- |
| **1** | **`1`** | **Loại hóa đơn & Phương pháp thuế:**<br>• Số **`1`**: **Hóa đơn Giá trị gia tăng (GTGT)** → Công ty nộp thuế theo **Phương pháp Khấu trừ** (bắt buộc tách dòng thuế VAT `0%`, `5%`, `8%`, `10%`, `KCT`).<br>• Số **`2`**: **Hóa đơn Bán hàng** → Phương pháp **Trực tiếp** (không tách VAT, thương mại nộp 1% doanh thu). |
| **2** | **`C`** | **`C`** = Hóa đơn **Có mã** của Cơ quan thuế (`K` = Không có mã). |
| **3–4** | **`27`** | **2 số cuối của năm phát hành** (`26` = năm 2026, `27` = năm 2027). |
| **5** | **`T`** | • **`T`** = Hóa đơn điện tử thông thường (dùng bộ API `InvoiceApi78`).<br>• **`M`** = Hóa đơn khởi tạo từ **Máy tính tiền** (Nghị định 70/2025/NĐ-CP). |
| **6–7** | **`MP`** | 2 chữ cái ký hiệu riêng do doanh nghiệp đăng ký. |

### Cách 2: Kiểm tra trên Cổng Tổng cục Thuế
- **Cổng Hóa đơn điện tử (`https://hoadondientu.gdt.gov.vn`):** Đăng nhập bằng MST công ty → **Quản lý đăng ký sử dụng HĐĐT → Tờ khai 01/ĐKTĐ-HĐĐT** để xem loại hóa đơn được duyệt.
- **Cổng Thuế điện tử (`https://thuedientu.gdt.gov.vn`):** Xem tờ khai kế toán đang nộp hàng quý:
  - Nộp mẫu **`01/GTGT`** → Phương pháp **Khấu trừ**.
  - Nộp mẫu **`04/GTGT`** → Phương pháp **Trực tiếp**.

---

## 4. Cách tính Thuế VAT Đầu vào – Đầu ra & Lãi thực (Phương pháp Khấu trừ)

> **Bản chất cốt lõi:** Tiền thuế VAT **không phải tiền của công ty**, mà là khoản tiền công ty **thu hộ Nhà nước** từ người mua cuối cùng.

### Ví dụ thực tế: Nhập 8.000đ — Bán lẻ 10.000đ (VAT 10%)

#### A. Khi giá bán 10.000đ ĐÃ bao gồm VAT (Mặc định tại quầy POS)
- **Trên Hóa đơn GTGT xuất ra cho khách:**
  - Doanh thu thực trước thuế: `10.000 / 1,1` = **9.091đ** *(nếu VAT 8% thì chia `1,08` = `9.259đ`)*
  - Thuế VAT đầu ra (thu hộ Nhà nước): `10.000 - 9.091` = **909đ**
  - Tổng tiền khách trả: **10.000đ**
- **Khi nhập hàng 8.000đ:**
  - **Nếu CÓ hóa đơn GTGT đầu vào hợp lệ (8.000đ gồm VAT 10%):**
    - Giá vốn thực trước thuế: `8.000 / 1,1` = **7.273đ**
    - VAT đầu vào được khấu trừ: `8.000 - 7.273` = **727đ**
    - **VAT thực tế phải nộp thêm cho Nhà nước:** `909đ - 727đ` = **182đ**
    - **Lãi gộp thực bỏ túi:** `9.091 - 7.273` = **1.818đ**
  - **Nếu KHÔNG có hóa đơn đầu vào (mua chợ sỉ không hóa đơn):**
    - VAT đầu vào = **0đ** → Phải nộp trọn **909đ** VAT đầu ra.
    - Rủi ro lớn hơn: Cơ quan thuế có thể **loại 8.000đ tiền vốn** khỏi chi phí hợp lý khi tính Thuế Thu nhập doanh nghiệp (TNDN).

#### B. Khi giá bán 10.000đ CHƯA bao gồm VAT (Bán sỉ / Báo giá B2B)
- Hóa đơn sẽ cộng thêm VAT: Doanh thu `10.000đ` + VAT đầu ra `1.000đ` = **Thu khách 11.000đ**.
- Nếu nhập vào `8.000đ` (gồm VAT `727đ`) → Nộp VAT `1.000 - 727 = 273đ`; Lãi gộp thực `10.000 - 7.273 = 2.727đ`.

#### C. Tổng kết cuối kỳ có được "Hoàn tiền mặt" về tài khoản không?
- **KHÔNG hoàn tiền mặt** với công ty thương mại mua đi bán lại trong nước *(chỉ trường hợp xuất khẩu ra nước ngoài mới được xét hoàn tiền mặt)*.
- **Được KHẤU TRỪ / CHUYỂN KỲ SAU:** Nếu kỳ này nhập nhiều hàng tồn kho (`VAT đầu vào > VAT đầu ra`, ví dụ âm 6 triệu), kỳ này nộp **0đ** thuế VAT và số dư 6 triệu đó tự động chuyển sang tháng/quý sau để trừ dần vào tiền thuế bán hàng.

---

## 5. Các Khoản Chi Phí Công Ty & Cách Tính Lợi Nhuận Ròng / Thuế TNDN

Để quản trị đúng chuẩn vừa theo **dòng tiền thực tế**, vừa khớp **sổ sách thuế**, chi phí của công ty thương mại chia làm **3 nhóm rõ ràng**:

### Nhóm 1: Giá vốn hàng bán (`costPrice`)
- Là tiền nhập hàng hóa về để bán lại (đã nằm trong `Product.costPrice` và phiếu nhập kho `/inventory`).
- **Quy tắc trong `smallmarket`:** Khi ghi chi tiền nhập hàng trong Sổ Quỹ (`/finance`) từ phiếu nhập kho (`Nhập hàng [...]`), phần mềm **tự động không trừ lặp lần 2** vào chi phí vận hành khi tính Lợi nhuận ròng ở trang `/orders` (`src/app/api/stats/route.ts`).

### Nhóm 2: Chi phí Vận hành / Quản lý Cửa hàng (`Operating Expenses` — Nhập trong Sổ Quỹ `/finance`)
Bao gồm các khoản chi không phải tiền mua hàng hóa:
1. **Tiền thuê mặt bằng / cửa hàng** *(nếu thuê của cá nhân > 100 triệu/năm cần có hợp đồng thuê + chứng từ nộp thuế thay hoặc hóa đơn để tính chi phí hợp lý).*
2. **Tiền điện, nước, internet, điện thoại, phần mềm, hóa đơn điện tử** *(lấy hóa đơn GTGT đứng tên + MST công ty để được khấu trừ cả VAT đầu vào lẫn tính vào chi phí hợp lý).*
3. **Lương nhân viên, phụ cấp, BHXH** *(theo dõi giờ công & bảng lương ở mục Xếp Ca `/shifts`; cần có bảng chấm công, bảng lương, ký nhận/chuyển khoản để được tính chi phí hợp lệ).*
4. **Chi phí bao bì, túi nilon, văn phòng phẩm, sửa chữa nhỏ, vận chuyển/ship hàng, tiếp khách.**

> [!WARNING]
> **Nguyên tắc chi phí được trừ khi tính Thuế TNDN cuối năm:**
> - Khoản chi phục vụ hoạt động kinh doanh thực tế của cửa hàng.
> - Có đủ hóa đơn, chứng từ hợp pháp đứng tên & MST công ty (với hóa đơn mua hàng hóa/dịch vụ từ **20 triệu đồng trở lên** — hoặc theo ngưỡng chuyển khoản bắt buộc hiện hành từ **5 triệu đồng** theo Luật Thuế GTGT sửa đổi — **bắt buộc phải thanh toán chuyển khoản từ tài khoản ngân hàng của công ty** mới được khấu trừ VAT và tính chi phí hợp lệ).

### Nhóm 3: Cách tính Lợi Nhuận Ròng & Thuế TNDN cuối năm
Công thức chuẩn Giám đốc cần theo dõi:

1. **Lãi gộp thực sau VAT** = `Doanh thu bán hàng (chưa VAT)` − `Giá vốn hàng bán (chưa VAT)`
2. **Lợi nhuận ròng trước thuế TNDN** = `Lãi gộp thực sau VAT` − `Tổng chi phí vận hành (Nhóm 2)`
3. **Thuế Thu nhập doanh nghiệp (TNDN)** = `Lợi nhuận ròng (đã loại các chi phí không có hóa đơn hợp lệ)` × `Thuế suất TNDN` *(phổ biến 15%–20% tùy quy mô doanh thu doanh nghiệp nhỏ/siêu nhỏ)*.

---

## 6. Checklist Biến Môi Trường Cần Điền Khi Chạy Thật

Chi tiết kỹ thuật API M-Invoice xem tại [minvoice-api-reference.md](file:///C:/Users/Duy/Desktop/small/smallmarket/docs/minvoice-api-reference.md) và kế hoạch kỹ thuật tại [minvoice-integration-plan.md](file:///C:/Users/Duy/Desktop/small/smallmarket/docs/minvoice-integration-plan.md).

Các biến cần cấu hình trên **Vercel → Settings → Environment Variables**:
- `DATABASE_URL`, `AUTH_SECRET`, `ADMIN_USERNAME`, `ADMIN_PASSWORD`, `STAFF_USERNAME`, `STAFF_PASSWORD`
- `MINVOICE_ENABLED="true"`, `MINVOICE_BASE_URL`, `MINVOICE_TAX_CODE`, `MINVOICE_USERNAME`, `MINVOICE_PASSWORD`, `MINVOICE_MA_DVCS="VP"`, `MINVOICE_INVOICE_SERIES="1C{YY}TMP"`, `MINVOICE_AUTO_SIGN="false"` (nếu dùng USB Token) hoặc `"true"` (nếu dùng HSM/CloudCA).
