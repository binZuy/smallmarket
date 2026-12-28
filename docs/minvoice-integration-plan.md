# Kế Hoạch Chính Thức: Tích Hợp Hóa Đơn Điện Tử M-Invoice (`1C27TMP`) & Quản Trị Thuế VAT (`smallmarket`)

> [!IMPORTANT]
> **Thông tin nghiệp vụ đã chốt cho doanh nghiệp:**
> - **Mô hình:** Công ty thương mại nhỏ, kê khai thuế GTGT theo **Phương pháp Khấu trừ** (Tờ khai `01/GTGT`).
> - **Ký hiệu hóa đơn chính thức:** **`1C27TMP`** (Hóa đơn GTGT `1`, Có mã CQT `C`, Năm `27`, HĐĐT thông thường `T`, Ký hiệu riêng `MP` — tự tương thích `1C26TMP` trong năm 2026 và `1C27TMP` từ 01/01/2027).
> - **Báo cáo Giám đốc:** Tách bạch rõ **Doanh thu trước thuế**, **VAT đầu ra**, **VAT đầu vào được khấu trừ**, **VAT thực nộp dự kiến** và **Lợi nhuận thực sau VAT** (thay vì chỉ lấy `Giá bán - Giá nhập` như cũ).

---

## 1. Hiện trạng hệ thống & Những gì đã chuẩn bị xong

1. **Đăng nhập & Phân quyền (`admin` / `staff`) — ĐÃ HOÀN TẤT & ĐÃ VÁ LỖI:**
   - Đã sửa triệt để lỗi đứng/lặp trang đăng nhập tại `src/lib/auth.ts`, `src/middleware.ts`, `src/app/api/auth/login/route.ts` và `src/app/login/page.tsx`.
   - **`staff` (Thu ngân):** Bán hàng, nhập thông tin xuất hóa đơn cho khách, in/tải PDF hóa đơn, thử lại hóa đơn lỗi mạng.
   - **`admin` (Giám đốc / Kế toán):** Toàn quyền của `staff` + Xem báo cáo khấu trừ VAT & Lãi thực sau thuế, đồng bộ hàng loạt hóa đơn chờ ký, xử lý hóa đơn sai sót, quản lý Sổ Quỹ (`/finance`).
2. **Luồng chốt đơn hiện tại (`src/app/page.tsx` → `POST /api/orders`):**
   - Đã xử lý an toàn giá sản phẩm từ server, trừ tồn kho `Product.stockQuantity` và ghi `InventoryTransaction (EXPORT)` trong `prisma.$transaction`, tính ngày chuẩn giờ Việt Nam `UTC+7` (`src/lib/time.ts`).
3. **Các hạng mục sẽ nâng cấp trong đợt tích hợp này:**
   - Bổ sung cấu hình thuế suất VAT (`10%`, `8%`, `5%`, `0%`, `KCT`) và trạng thái **Có hóa đơn đầu vào hay không** cho từng sản phẩm / lô nhập.
   - Tích hợp module gọi API M-Invoice (`InvoiceApi78`) theo kiến trúc **2 bước tách rời** (không làm chậm/treo quầy thu ngân).
   - Bổ sung giao diện xuất HĐĐT tại màn hình thu ngân POS (`/`), quản lý/in PDF hóa đơn và bảng **Tổng kết Thuế VAT & Lãi thực cho Giám đốc** tại màn hình Doanh Thu (`/orders`).

---

## 2. Cơ chế Tính Giá, Khấu trừ VAT & Lợi nhuận Thực trong Phần mềm

Hệ thống hỗ trợ song song **2 cách tính giá khi xuất hóa đơn** (mặc định là **Giá đã gồm VAT** cho bán lẻ tại quầy, có thể chuyển sang **Giá chưa gồm VAT** cho đơn bán sỉ/công ty):

### 2.1. Công thức tính trên từng dòng hàng (Tránh tuyệt đối lỗi lệch `1đ` làm tròn của M-Invoice)

Với thuế suất dòng hàng $r \in \{0, 0.05, 0.08, 0.10\}$:

- **Chế độ A — Giá bán ĐÃ bao gồm VAT (`TaxMode = INCLUSIVE` — Mặc định bán lẻ):**
  - Tổng thu khách của dòng hàng: `lineTotal = sellingPrice * quantity` (Ví dụ: `10.000đ`).
  - Thành tiền trước thuế: `lineBeforeVat = Math.round(lineTotal / (1 + r))` (Ví dụ VAT 10%: `9.091đ`; VAT 8%: `9.259đ`).
  - Tiền thuế VAT đầu ra: `lineOutputVat = lineTotal - lineBeforeVat` *(Lấy hiệu số trực tiếp để `lineBeforeVat + lineOutputVat === lineTotal` khớp tuyệt đối 100%)*.
  - Đơn giá trước thuế gửi M-Invoice: `inv_unitPrice = Number((lineBeforeVat / quantity).toFixed(2))`.

- **Chế độ B — Giá bán CHƯA bao gồm VAT (`TaxMode = EXCLUSIVE` — Tùy chọn đơn bán sỉ B2B):**
  - Thành tiền trước thuế: `lineBeforeVat = sellingPrice * quantity` (Ví dụ: `10.000đ`).
  - Tiền thuế VAT đầu ra: `lineOutputVat = Math.round(lineBeforeVat * r)` (Ví dụ VAT 10%: `1.000đ`).
  - Tổng thu khách trên hóa đơn: `lineTotal = lineBeforeVat + lineOutputVat` (`11.000đ`).

### 2.2. Công thức tính VAT phải nộp & Lãi thực cho Giám đốc

Với mỗi sản phẩm bán ra có tổng giá nhập `costTotal = costPrice * quantity`:
1. **Nếu mặt hàng CÓ hóa đơn GTGT đầu vào (`hasInputInvoice = true`):**
   - Giá vốn thực trước thuế: `costBeforeVat = costIncludesVat ? Math.round(costTotal / (1 + inputVatRate)) : costTotal` (Ví dụ nhập `8.000đ` đã gồm VAT 10% → Giá vốn thực = `7.273đ`).
   - **VAT đầu vào được khấu trừ:** `inputVat = costIncludesVat ? (costTotal - costBeforeVat) : Math.round(costTotal * inputVatRate)` (`727đ`).
2. **Nếu mặt hàng KHÔNG có hóa đơn đầu vào (`hasInputInvoice = false`):**
   - `inputVat = 0đ` (Không được khấu trừ VAT; hệ thống gắn cảnh báo cho Giám đốc vì còn rủi ro bị loại chi phí khi tính thuế TNDN).
   - `costBeforeVat = costTotal` (`8.000đ`).
3. **Kết quả quản trị trên đơn hàng & báo cáo kỳ:**
   - **VAT chênh lệch dự kiến nộp Nhà nước:** `netVatPayable = Sum(outputVat) - Sum(inputVat)` *(Nếu `< 0` thì hiển thị: **VAT còn được khấu trừ chuyển kỳ sau**, số tiền phải nộp kỳ này = `0đ`)*.
   - **Lợi nhuận gộp thực sau VAT:** `realGrossProfit = Sum(lineBeforeVat) - Sum(costBeforeVat)` *(Ví dụ bán 10k nhập 8k VAT 10%: Lãi thực = `9.091 - 7.273 = 1.818đ`, phản ánh chính xác số tiền công ty thực sự kiếm được)*.

---

## 3. Kiến trúc Luồng Chốt Đơn & Phát Hành Hóa Đơn (2 Pha Tách Rời)

> [!WARNING]
> Tuyệt đối không đặt lệnh gọi HTTP sang M-Invoice bên trong `prisma.$transaction` của `POST /api/orders`. Nếu đứt cáp hoặc M-Invoice bảo trì, đơn bán hàng và tồn kho tại quầy vẫn phải lưu thành công trong `< 300ms`.

```mermaid
sequenceDiagram
    actor Cashier as "Thu ngân / Admin"
    participant POS as "Giao diện POS (/)"
    participant OrderAPI as "POST /api/orders"
    participant DB as "Supabase PostgreSQL"
    participant InvAPI as "POST /api/orders/[id]/invoice"
    participant MInvoice as "M-Invoice (InvoiceApi78)"

    Cashier->>POS: "Chọn món + Hình thức TT (TM/CK) + Bấm Chốt Đơn"
    POS->>OrderAPI: "Gửi danh sách món, chế độ thuế, thông tin khách mua HĐ"
    OrderAPI->>DB: "Lưu Order, OrderItems, trừ tồn kho, tạo OrderInvoice (PENDING)"
    DB-->>OrderAPI: "Thành công (< 300ms)"
    OrderAPI-->>POS: "201 Created (Đơn hàng đã an toàn 100%)"

    alt "Đơn có bật Xuất HĐĐT (hoặc chế độ tự xuất 100%)"
        POS->>InvAPI: "Kích hoạt xuất HĐĐT cho order.id"
        InvAPI->>MInvoice: "POST /api/Account/Login (nếu chưa có cache Token)"
        MInvoice-->>InvAPI: "Bearer Token"
        alt "MINVOICE_AUTO_SIGN = true (Chữ ký số HSM/Server)"
            InvAPI->>MInvoice: "POST /api/InvoiceApi78/SaveSign (key_api = orderCode)"
            MInvoice-->>InvAPI: "code=00, hoadon68_id, Số HĐ, Mã CQT"
            InvAPI->>DB: "Cập nhật OrderInvoice -> ISSUED"
        else "MINVOICE_AUTO_SIGN = false (Dùng USB Token ký cuối ngày)"
            InvAPI->>MInvoice: "POST /api/InvoiceApi78/Save (editmode=1, Chờ ký)"
            MInvoice-->>InvAPI: "code=00, hoadon68_id"
            InvAPI->>DB: "Cập nhật OrderInvoice -> DRAFT"
        end
        InvAPI-->>POS: "Trả trạng thái HĐĐT + Nút Xem/In PDF"
    end
```

---

## 4. Thiết kế Nâng cấp Database (`prisma/schema.prisma`)

### 4.1. Mở rộng các bảng hiện có

1. **Bảng `Product`:**
   - `sku String? @unique` — Mã hàng hóa truyền sang `inv_itemCode` (nếu trống tự sinh từ mã rút gọn).
   - `vatRate String @default("10")` — Mã thuế suất bán ra: `"10"`, `"8"`, `"5"`, `"0"`, `"KCT"`.
   - `hasInputInvoice Boolean @default(true)` — Hàng nhập có hóa đơn GTGT đầu vào hợp lệ không.
   - `costIncludesVat Boolean @default(true)` — Giá nhập `costPrice` đang gõ là giá đã gồm VAT hay chưa gồm VAT.
2. **Bảng `Order`:**
   - `paymentMethod PaymentMethod @default(CASH)` — `CASH` (`"TM"`), `TRANSFER` (`"CK"`), `CASH_AND_TRANSFER` (`"TM/CK"`).
   - `taxMode TaxMode @default(INCLUSIVE)` — `INCLUSIVE` (giá bán đã gồm VAT) hoặc `EXCLUSIVE` (cộng thêm VAT).
   - `totalBeforeVat Float @default(0)` — Tổng doanh thu thực chưa thuế.
   - `totalOutputVat Float @default(0)` — Tổng thuế VAT đầu ra của đơn.
   - `totalInputVat Float @default(0)` — Tổng thuế VAT đầu vào ước tính được khấu trừ của các món trong đơn.
   - `realProfit Float @default(0)` — Lợi nhuận gộp thực tế sau khi tính tách VAT (`totalBeforeVat - totalCostBeforeVat`).
   - `invoice OrderInvoice?` — Liên kết 1–1 tới bản ghi hóa đơn điện tử.
3. **Bảng `OrderItem`:**
   - `unit String @default("cái")` — Snapshot đơn vị tính.
   - `vatRate String @default("10")` — Snapshot thuế suất lúc bán.
   - `unitPriceBeforeVat Float @default(0)` — Đơn giá trước thuế gửi M-Invoice.
   - `lineBeforeVat Float @default(0)` — Thành tiền trước thuế.
   - `outputVat Float @default(0)` — Tiền thuế VAT đầu ra của dòng hàng.
   - `inputVat Float @default(0)` — Tiền thuế VAT đầu vào được khấu trừ của dòng hàng.

### 4.2. Bảng mới `OrderInvoice`

```prisma
enum PaymentMethod {
  CASH
  TRANSFER
  CASH_AND_TRANSFER
}

enum TaxMode {
  INCLUSIVE // Giá bán niêm yết đã bao gồm VAT (mặc định bán lẻ)
  EXCLUSIVE // Giá bán chưa gồm VAT, cộng thêm VAT khi thanh toán
}

enum InvoiceStatus {
  PENDING   // Đang chờ đẩy sang M-Invoice
  DRAFT     // Đã lưu Chờ ký trên M-Invoice (chờ kế toán cắm USB Token ký)
  ISSUED    // Đã ký số & cấp mã CQT thành công
  FAILED    // Lỗi kết nối / dữ liệu (cho phép bấm Thử lại, chống trùng bằng keyApi)
  ADJUSTED  // Đã lập hóa đơn điều chỉnh
  REPLACED  // Đã lập hóa đơn thay thế
}

enum BuyerType {
  RETAIL    // Khách lẻ (Mặc định: "Khách lẻ không lấy hóa đơn" hoặc cá nhân)
  BUSINESS  // Doanh nghiệp / Tổ chức có MST
}

model OrderInvoice {
  id                 String        @id @default(cuid())
  orderId            String        @unique
  order              Order         @relation(fields: [orderId], references: [id], onDelete: Cascade)

  keyApi             String        @unique // Lấy order.orderCode (VD: HD-20270102-4821)
  status             InvoiceStatus @default(PENDING)
  minvoiceId         String?       // hoadon68_id (GUID do M-Invoice trả về)
  invoiceSeries      String?       // VD: 1C27TMP
  invoiceNumber      String?       // VD: 00000018
  taxAuthorityCode   String?       // Mã của Cơ quan thuế (ma_cqt)
  lookupCode         String?       // Mã tra cứu hóa đơn

  buyerType          BuyerType     @default(RETAIL)
  buyerDisplayName   String?       // Họ tên người mua / "Khách lẻ không lấy hóa đơn"
  buyerLegalName     String?       // Tên công ty mua hàng
  buyerTaxCode       String?       // Mã số thuế công ty mua
  buyerAddress       String?       // Địa chỉ xuất hóa đơn
  buyerEmail         String?       // Email nhận hóa đơn tự động từ M-Invoice
  buyerPhone         String?       // Số điện thoại
  buyerCitizenId     String?       // Số CCCD (tùy chọn)

  totalBeforeVat     Float         @default(0)
  totalVat           Float         @default(0)
  totalAmount        Float         @default(0)

  issuedAt           DateTime?
  retryCount         Int           @default(0)
  lastError          String?
  rawResponse        Json?
  createdAt          DateTime      @default(now())
  updatedAt          DateTime      @updatedAt

  @@map("order_invoices")
}
```

---

## 5. Danh sách các File sẽ Tạo mới & Cập nhật

### 5.1. Cấu hình môi trường (`.env` & `.env.example`)
```env
# --- DATABASE & AUTH ---
DATABASE_URL="postgresql://..."
AUTH_SECRET="chuoi_ngau_nhien_toi_thieu_32_ky_tu..."
ADMIN_USERNAME="admin"
ADMIN_PASSWORD="mat_khau_admin_tu_8_ky_tu"
STAFF_USERNAME="staff"
STAFF_PASSWORD="mat_khau_staff_tu_8_ky_tu"

# --- M-INVOICE (KÝ HIỆU 1C27TMP - PHƯƠNG PHÁP KHẤU TRỪ) ---
MINVOICE_ENABLED="true"
MINVOICE_BASE_URL="https://<MST>.minvoice.app"
MINVOICE_TAX_CODE="010xxxxxxx"
MINVOICE_USERNAME="tai_khoan_api_minvoice"
MINVOICE_PASSWORD="mat_khau_api_minvoice"
MINVOICE_MA_DVCS="VP"
MINVOICE_INVOICE_SERIES="1C27TMP"      # Hoặc để 1C{YY}TMP để tự khớp 1C26TMP / 1C27TMP theo năm
MINVOICE_AUTO_SIGN="false"             # false = Lưu Chờ ký (dùng USB Token), true = Ký tự động (dùng HSM/CloudCA)
MINVOICE_AUTO_ISSUE_ALL="false"        # true = Tự động tạo HĐ khách lẻ cho 100% đơn bán ra
MINVOICE_DEFAULT_VAT_RATE="10"         # Thuế suất mặc định khi tạo sản phẩm mới ("10" hoặc "8")
```

### 5.2. Bản đồ File Code trong Dự án

| File | Trạng thái | Nhiệm vụ cụ thể |
| :--- | :---: | :--- |
| `prisma/schema.prisma` | Cập nhật | Thêm trường VAT trên `Product`, `Order`, `OrderItem` và bảng `OrderInvoice` |
| `src/lib/minvoice/tax.ts` | **Tạo mới** | Hàm tách thuế GTGT (`INCLUSIVE` / `EXCLUSIVE`), chống lệch `1đ`, tính khấu trừ VAT đầu vào – đầu ra |
| `src/lib/minvoice/mapper.ts` | **Tạo mới** | Chuyển đổi `Order` sang JSON chuẩn `InvoiceApi78` (`1C27TMP`, `stt_rec0: "0001"`...) |
| `src/lib/minvoice/client.ts` | **Tạo mới** | Kết nối M-Invoice: Login cache Bearer Token, `Save`, `SaveSign`, `Sign`, `GetInfoInvoice`, `PrintInvoice` |
| `src/app/api/orders/route.ts` | Cập nhật | Lưu thêm `paymentMethod`, `taxMode`, snapshot VAT đầu vào/đầu ra, `realProfit` và khởi tạo `OrderInvoice` |
| `src/app/api/orders/[id]/invoice/route.ts` | **Tạo mới** | `POST`: Đẩy/Thử lại HĐĐT lên M-Invoice; `PATCH`: Đồng bộ trạng thái Số HĐ & Mã CQT (`GetInfoInvoice`) |
| `src/app/api/orders/[id]/invoice/pdf/route.ts` | **Tạo mới** | `GET`: Proxy tải file PDF hóa đơn từ M-Invoice về cho thu ngân xem/in an toàn |
| `src/app/api/tax-lookup/route.ts` | **Tạo mới** | `GET`: Tra cứu tự động Tên công ty + Địa chỉ khi thu ngân nhập Mã số thuế khách mua |
| `src/app/api/stats/route.ts` | Cập nhật | Tính thêm tổng `VAT đầu ra`, `VAT đầu vào được khấu trừ`, `VAT phải nộp / chuyển kỳ sau` và `Lãi thực sau VAT` |
| `src/components/ProductSidebar.tsx` & `src/app/inventory/page.tsx` | Cập nhật | Cho phép chọn Thuế suất (`10%`, `8%`, `5%`, `0%`, `KCT`) và tích chọn *"Có hóa đơn GTGT đầu vào"* |
| `src/components/InvoiceModal.tsx` | **Tạo mới** | Popup nhập nhanh thông tin xuất hóa đơn tại quầy (Tab *Khách lẻ* 1 chạm / Tab *Công ty* tự điền theo MST) |
| `src/app/page.tsx` | Cập nhật | Thanh chốt đơn có chọn nhanh `TM`/`CK`, nút bật `Xuất HĐĐT`, và nút **In Hóa Đơn PDF** sau khi chốt |
| `src/app/orders/page.tsx` | Cập nhật | Thẻ tổng kết **Thuế VAT khấu trừ & Lãi thực** cho Giám đốc + Badge trạng thái HĐĐT (`Nháp`, `Đã xuất`, `Lỗi - Thử lại`, `Đồng bộ`, `In PDF`) |

---

## 6. Lộ trình Triển khai Thực tế (5 Bước)

### Bước 1: Chuẩn bị môi trường máy local & thông tin tài khoản M-Invoice
- [x] Cài đặt Git, clone source code và cấu hình Git global (`binZuy`).
- [x] Rà soát tài khoản `admin`/`staff` và **sửa xong lỗi đứng trang đăng nhập**.
- [x] Xác nhận ký hiệu hóa đơn **`1C27TMP`** và phương pháp thuế **Khấu trừ**.
- [ ] Cài đặt **Node.js LTS** trên máy để chạy `npm install`, `prisma` và server test `localhost:3000`.
- [ ] Lấy thông tin kết nối API từ M-Invoice (`MINVOICE_BASE_URL`, `Username`, `Password`, và xác nhận công ty đang dùng **USB Token** hay **Chữ ký số HSM/Server**).

### Bước 2: Nâng cấp Database Schema & Hàm tính thuế VAT
- [ ] Cập nhật `prisma/schema.prisma` và đồng bộ lên database (`npx prisma db push`).
- [ ] Viết `src/lib/minvoice/tax.ts` xử lý tách VAT (`INCLUSIVE` & `EXCLUSIVE`), khấu trừ VAT đầu vào/đầu ra và kiểm thử kỹ các ca chia lẻ tiền đồng (`10.000đ / 1.1`, `10.000đ / 1.08`).

### Bước 3: Xây dựng M-Invoice Client & Hệ thống API Backend
- [ ] Xây dựng `client.ts`, `mapper.ts` cho ký hiệu `1C27TMP` (tự động xử lý `1C26TMP` / `1C27TMP` theo năm).
- [ ] Xây dựng các API xuất hóa đơn, đồng bộ trạng thái hóa đơn chờ ký, tải PDF in bill và tra cứu nhanh MST doanh nghiệp.

### Bước 4: Cập nhật Giao diện POS, Kho hàng & Báo cáo Thuế Giám đốc
- [ ] Cập nhật form sản phẩm/nhập kho (chọn VAT & cờ Có HĐ đầu vào).
- [ ] Tích hợp nút `TM`/`CK` + `Xuất HĐĐT` vào màn hình Bán Hàng (`/`).
- [ ] Nâng cấp trang Báo cáo Doanh Thu (`/orders`) hiển thị bảng cân đối `VAT đầu ra - VAT đầu vào = VAT phải nộp` và danh sách quản lý hóa đơn điện tử.

### Bước 5: Kiểm thử End-to-End & Đưa lên Vercel Production
- [ ] Chạy kiểm thử toàn trình ở chế độ Lưu nháp (`MINVOICE_AUTO_SIGN="false"`): chốt đơn khách lẻ, chốt đơn công ty có MST, kiểm tra hóa đơn hiện đúng trong mục **Chờ ký** trên web M-Invoice, thử ngắt mạng kiểm tra tính năng **Thử lại** không bị trùng hóa đơn.
- [ ] Cấu hình biến môi trường `MINVOICE_*` lên **Vercel → Settings → Environment Variables**, push code lên GitHub để deploy chính thức.
