# Tài Liệu Thiết Kế Cơ Sở Dữ Liệu (`smallmarket` — PostgreSQL / Prisma)

> **Hệ quản trị CSDL:** Supabase PostgreSQL (kết nối qua Prisma ORM v6 tại [schema.prisma](file:///C:/Users/Duy/Desktop/small/smallmarket/prisma/schema.prisma)).
> **Tổng quan:** Toàn bộ hệ thống `smallmarket` gồm **8 bảng dữ liệu riêng** chia làm **4 phân hệ nghiệp vụ**: Hàng hóa & Kho, Bán hàng & Hóa đơn điện tử M-Invoice, Sổ Quỹ thu chi, và Nhân sự & Xếp ca.
>
> [!CAUTION]
> **Database dùng chung nhiều dự án (`Shared Database`):** Instance Supabase hiện tại (`zuplxrabnznwjdxsrbhc`) đang chứa đồng thời các bảng của ứng dụng **`fc-bong-da`** (`users`, `members`, `match_sessions`, `match_attendances`, `payment_records`, `payment_bundles`, `sepay_transactions`, `Account`, `Session`...).
> **Tuyệt đối KHÔNG chạy** `prisma migrate reset` hoặc `prisma db push --accept-data-loss` trên database này để không làm ảnh hưởng tới dữ liệu của `fc-bong-da`!
> *(Lưu ý: Tài khoản đăng nhập `admin` / `staff` không lưu trong Database mà xác thực bằng biến môi trường `.env` + chữ ký HMAC-SHA256 để tối ưu tốc độ Middleware và bảo mật).*

---

## 1. Sơ Đồ Quan Hệ Thực Thể (ERD)

```mermaid
erDiagram
    products ||--o{ order_items : "được bán trong"
    products ||--o{ inventory_transactions : "xuất/nhập kho"
    orders ||--|{ order_items : "bao gồm các món"
    orders ||--o| order_invoices : "xuất 1 HĐĐT M-Invoice"
    employees ||--o{ shift_assignments : "được phân công ca"

    products {
        string id PK
        string sku UK
        string name
        float costPrice
        float sellingPrice
        string unit
        string vatRate
        boolean hasInputInvoice
        boolean costIncludesVat
        int stockQuantity
        int minStockLevel
        string category
        boolean isAvailable
    }

    orders {
        string id PK
        string orderCode UK
        float totalSellingPrice
        float totalCostPrice
        float profit
        enum paymentMethod
        enum taxMode
        float totalBeforeVat
        float totalOutputVat
        float totalInputVat
        float realProfit
        datetime createdAt
    }

    order_items {
        string id PK
        string orderId FK
        string productId FK
        string productName
        string unit
        string vatRate
        float costPrice
        float sellingPrice
        int quantity
        float unitPriceBeforeVat
        float lineBeforeVat
        float outputVat
        float inputVat
    }

    order_invoices {
        string id PK
        string orderId FK_UK
        string keyApi UK
        enum status
        string minvoiceId
        string invoiceSeries
        string invoiceNumber
        string taxAuthorityCode
        enum buyerType
        string buyerDisplayName
        string buyerLegalName
        string buyerTaxCode
        float totalBeforeVat
        float totalVat
        float totalAmount
    }

    inventory_transactions {
        string id PK
        enum type
        string productId FK
        string productName
        int quantity
        float unitPrice
        float totalAmount
        string supplier
        string referenceCode
        datetime createdAt
    }

    transactions {
        string id PK
        datetime date
        enum type
        string category
        float amount
        int quantity
        string notes
    }

    employees {
        string id PK
        string name
        string phone
        float hourlyRate
        boolean active
    }

    shift_assignments {
        string id PK
        string employeeId FK
        string date
        enum shiftType
        string startTime
        string endTime
        float actualHours
        float hourlyRate
        enum status
    }
```

---

## 2. Chi Tiết Thiết Kế Từng Bảng & Ý Nghĩa Các Trường (Fields)

### Phân hệ A: Danh Mục Hàng Hóa & Xuất Nhập Kho

#### 2.1. Bảng `products` (Model `Product` — Danh mục sản phẩm & nguyên liệu)
Lưu thông tin gốc hiện hành của từng mặt hàng bán tại quầy hoặc nguyên liệu pha chế.

| Tên cột (Field) | Kiểu dữ liệu | Mặc định | Ý nghĩa nghiệp vụ |
| :--- | :--- | :--- | :--- |
| `id` | `String` (PK) | `cuid()` | Khóa chính tự sinh duy nhất |
| `sku` | `String?` (Unique) | `null` | **Mã vạch sản phẩm** (EAN-13, UPC, Code-128, QR...) dùng cho súng quét HID & Camera POS, đồng thời tự truyền sang trường `inv_itemCode` khi xuất HĐĐT M-Invoice (chặn trùng `409` nếu gán trùng mã giữa 2 sản phẩm) |
| `name` | `String` | Bắt buộc | Tên mặt hàng hiển thị trên POS và trên Hóa đơn điện tử |
| `costPrice` | `Float` | Bắt buộc | **Giá nhập vốn** hiện tại trên 1 đơn vị tính (VNĐ) — *ẩn với `staff`* |
| `sellingPrice` | `Float` | Bắt buộc | **Giá bán lẻ niêm yết** trên 1 đơn vị tính (VNĐ; `0` = nguyên liệu nội bộ / chưa định giá bán lẻ) |
| `unit` | `String` | `"cái"` | Đơn vị tính (`cái`, `lon`, `chai`, `gói`, `hộp`, `kg`...) |
| `vatRate` | `String` | `"10"` | Mã thuế suất GTGT bán ra: `"10"`, `"8"`, `"5"`, `"0"`, `"KCT"` |
| `hasInputInvoice` | `Boolean` | `true` | Mặt hàng nhập về **có hóa đơn GTGT đầu vào** để khấu trừ VAT hay không |
| `costIncludesVat` | `Boolean` | `true` | Giá nhập `costPrice` đang gõ là giá đã gồm VAT đầu vào hay chưa |
| `stockQuantity` | `Int` | `0` | Số lượng tồn kho thực tế hiện tại (tự trừ khi chốt đơn/xuất kho, tự cộng khi nhập kho) |
| `minStockLevel` | `Int` | `5` | Ngưỡng cảnh báo *"Sắp hết hàng"* |
| `category` | `String?` | `null` | Nhóm hàng (`Nước giải khát`, `Bánh kẹo`, `Đồ gia dụng`, `Nguyên liệu pha chế`...) |
| `isAvailable` | `Boolean` | `true` | Trạng thái còn kinh doanh hay đã ngừng bán |
| `createdAt` / `updatedAt` | `DateTime` | `now()` | Thời gian tạo và cập nhật gần nhất |

##### Quy tắc toàn vẹn dữ liệu khi Thêm – Sửa – Xóa sản phẩm & giá bán (`admin` only)
- **Khi Thêm mới (`POST /api/products` hoặc `/api/inventory/import`):** Nếu có số lượng tồn khởi tạo (`stockQuantity > 0`), hệ thống tự động sinh bản ghi `InventoryTransaction (IMPORT)` mã `PN-INIT-...` (hoặc `PN-...`) để khớp thẻ kho ngay từ đầu. Nếu `sku` bị trùng với mặt hàng khác, API trả lỗi `409 Conflict` thông báo rõ tiếng Việt.
- **Khi Sửa giá bán / tồn kho (`PATCH /api/products/[id]`):**
  - Đổi `sellingPrice` có hiệu lực tức thì cho đơn mới; nếu màn hình thu ngân còn giữ giá cũ chưa F5 thì `POST /api/orders` đối chiếu `expectedTotal` và trả `409 Conflict` kèm bảng giá mới để chống thu sai tiền.
  - Đổi `sellingPrice = 0` dùng để xóa giá bán lẻ (chuyển sang trạng thái `Chưa giá` / nguyên liệu nội bộ).
  - Nếu chỉnh tay `stockQuantity` khác số tồn hiện tại, API tự động ghi bản ghi `InventoryTransaction (ADJUSTMENT)` mã `DC-...` lưu rõ số chênh lệch `(+/-)`.
- **Khi Xóa mặt hàng (`DELETE /api/products/[id]`):** Xóa dòng trong bảng `products`, đồng thời khóa ngoại trên `order_items.productId` và `inventory_transactions.productId` tự chuyển về `NULL` (`onDelete: SetNull`), giữ nguyên toàn bộ snapshot tên hàng, giá bán, giá vốn và hóa đơn lịch sử.

#### 2.2. Bảng `inventory_transactions` (Model `InventoryTransaction` — Thẻ kho / Nhật ký xuất nhập)
Mỗi lần số lượng tồn kho biến động (nhập hàng mới, bán tại quầy, xuất pha chế, hủy hàng hỏng, kiểm kê), hệ thống ghi 1 dòng lịch sử tại đây.
- **Quan hệ:** `productId` nối tới `products.id` với cơ chế `onDelete: SetNull` (nếu xóa sản phẩm khỏi danh mục, lịch sử xuất nhập cũ vẫn giữ nguyên tên món `productName` để không mất sổ sách).

| Tên cột | Kiểu dữ liệu | Ý nghĩa |
| :--- | :--- | :--- |
| `id` | `String` (PK) | Mã giao dịch kho |
| `type` | `InventoryType` | `IMPORT` (Nhập hàng), `EXPORT` (Xuất bán/pha chế), `ADJUSTMENT` (Kiểm kê điều chỉnh), `DAMAGE` (Xuất hủy hỏng/hết hạn) |
| `productId` / `productName` | `String?` / `String` | ID sản phẩm và tên sản phẩm lưu cứng (snapshot) tại thời điểm phát sinh |
| `quantity` | `Int` | Số lượng biến động |
| `unitPrice` / `totalAmount` | `Float` | Đơn giá và Thành tiền của lô xuất/nhập — *ẩn với `staff`* |
| `supplier` | `String?` | Tên nhà cung cấp (với phiếu `IMPORT`) — *ẩn với `staff`* |
| `referenceCode` | `String?` | Mã chứng từ tham chiếu (VD: `PN-202611-01`, hoặc mã đơn bán `HD-20261230-1234`) |
| `notes` / `createdAt` | `String?` / `DateTime` | Diễn giải chi tiết & thời điểm ghi nhận |

---

### Phân hệ B: Đơn Bán Hàng POS & Hóa Đơn Điện Tử M-Invoice

#### 2.3. Bảng `orders` (Model `Order` — Đơn bán hàng tại quầy)
Lưu phần tổng hợp tài chính & thuế của mỗi lần khách thanh toán ("Chốt Đơn").

| Tên cột | Kiểu dữ liệu | Mặc định | Ý nghĩa |
| :--- | :--- | :--- | :--- |
| `id` | `String` (PK) | `cuid()` | ID nội bộ của đơn hàng |
| `orderCode` | `String` (Unique) | Bắt buộc | Mã đơn hiển thị dạng `HD-YYYYMMDD-XXXX` (theo ngày giờ Việt Nam `UTC+7`) |
| `totalSellingPrice` | `Float` | Bắt buộc | Tổng số tiền thực thu của khách hàng (VNĐ) |
| `totalCostPrice` | `Float` | Bắt buộc | Tổng tiền vốn nhập của các món trong đơn — *ẩn với `staff`* |
| `profit` | `Float` | Bắt buộc | Chênh lệch gộp thô (`totalSellingPrice - totalCostPrice`) — *ẩn với `staff`* |
| `paymentMethod` | `PaymentMethod` | `CASH` | `CASH` (Tiền mặt `TM`), `TRANSFER` (Chuyển khoản `CK`), `CASH_AND_TRANSFER` (`TM/CK`) |
| `taxMode` | `TaxMode` | `INCLUSIVE` | `INCLUSIVE` (giá niêm yết đã gồm VAT) hoặc `EXCLUSIVE` (cộng thêm VAT khi xuất HĐ) |
| `totalBeforeVat` | `Float` | `0` | Tổng doanh thu thực trước thuế GTGT |
| `totalOutputVat` | `Float` | `0` | Tổng thuế VAT đầu ra (tiền thu hộ Nhà nước) |
| `totalInputVat` | `Float` | `0` | Tổng thuế VAT đầu vào ước tính được khấu trừ của các món đã bán — *ẩn với `staff`* |
| `realProfit` | `Float` | `0` | **Lãi gộp thực sau VAT** (`Doanh thu chưa thuế - Giá vốn thực chưa thuế`) — *ẩn với `staff`* |
| `notes` / `createdAt` | `String?` / `DateTime` | `null` / `now()` | Ghi chú đơn hàng & thời điểm thanh toán |

#### 2.4. Bảng `order_items` (Model `OrderItem` — Chi tiết từng dòng hàng trong đơn)
> [!IMPORTANT]
> **Thiết kế Snapshot chống sai lệch lịch sử:** Bảng `order_items` lưu cứng `productName`, `unit`, `vatRate`, `costPrice`, `sellingPrice`, `lineBeforeVat`, `outputVat`, `inputVat` ngay tại giây phút bán. Nhờ đó, tuần sau bạn có tăng giá bán hay đổi giá nhập ở bảng `products` thì báo cáo lợi nhuận và hóa đơn của các đơn tháng trước **không bao giờ bị nhảy sai số**.

- `onDelete: Cascade` theo `orders`: xóa đơn hàng sẽ tự động xóa các dòng `order_items` đi kèm.

#### 2.5. Bảng `order_invoices` (Model `OrderInvoice` — Quản lý Hóa đơn điện tử M-Invoice `1C27TMP`)
Quan hệ **1–1** với bảng `orders` (`orderId @unique`), tách riêng trạng thái đồng bộ M-Invoice khỏi giao dịch bán hàng.

| Tên cột | Kiểu dữ liệu | Ý nghĩa |
| :--- | :--- | :--- |
| `keyApi` | `String` (Unique) | Khóa tích hợp chống trùng gửi sang M-Invoice (lấy bằng `order.orderCode`) |
| `status` | `InvoiceStatus` | `PENDING` (Chờ gửi) → `DRAFT` (Đã lưu Chờ ký trên M-Invoice) → `ISSUED` (Đã ký & cấp mã CQT) / `FAILED` (Lỗi mạng, cho phép bấm Thử lại) / `ADJUSTED` / `REPLACED` |
| `minvoiceId` | `String?` | Mã GUID `hoadon68_id` do M-Invoice cấp |
| `invoiceSeries` / `invoiceNumber` | `String?` | Ký hiệu hóa đơn (VD: `1C27TMP`) và Số hóa đơn chính thức (VD: `00000018`) |
| `taxAuthorityCode` / `lookupCode` | `String?` | Mã của Cơ quan Thuế (`ma_cqt`) và Mã tra cứu hóa đơn cho khách |
| `buyerType` | `BuyerType` | `RETAIL` (Khách lẻ) hoặc `BUSINESS` (Công ty B2B có MST) |
| `buyerDisplayName`, `buyerLegalName`, `buyerTaxCode`, `buyerAddress`, `buyerEmail`, `buyerPhone`, `buyerCitizenId` | `String?` | Bộ thông tin người mua in trên tờ Hóa đơn GTGT |
| `totalBeforeVat`, `totalVat`, `totalAmount` | `Float` | Tổng tiền trước thuế, tổng tiền thuế VAT và tổng thanh toán gửi M-Invoice |
| `retryCount`, `lastError`, `rawResponse`, `issuedAt` | Kỹ thuật | Đếm số lần thử lại, thông báo lỗi gần nhất từ M-Invoice và JSON phản hồi gốc để đối soát |

---

### Phân hệ C: Sổ Quỹ Thu Chi Nội Bộ (`ADMIN_ONLY`)

#### 2.6. Bảng `transactions` (Model `Transaction` — Sổ Quỹ tiền mặt & tài khoản)
Dùng cho trang `/finance` để Giám đốc theo dõi dòng tiền thực tế mỗi ngày và chi phí vận hành cửa hàng (mặt bằng, điện nước, internet, chi lẻ...).

| Tên cột | Kiểu dữ liệu | Ý nghĩa |
| :--- | :--- | :--- |
| `id` | `String` (PK) | Mã dòng sổ quỹ |
| `date` | `DateTime` | Ngày chứng từ (lưu mốc `00:00:00 UTC` của ngày lịch Việt Nam đó) |
| `type` | `TransactionType` | `INCOME` (Thu / Số dư tiền mặt & chuyển khoản trong ngày) hoặc `EXPENSE` (Chi) |
| `category` | `String` | Phân loại: `Tiền mặt`, `Chuyển khoản`, `Chi tiền mặt`, `Chi tài khoản`... |
| `amount` | `Float` | Số tiền (VNĐ) |
| `quantity` | `Int?` | Số lượng kèm theo (nếu có) |
| `notes` | `String?` | Diễn giải. *Lưu ý:* Các dòng chi có ghi chú bắt đầu bằng `Nhập hàng [` hoặc `Thanh toán tiền hàng [` được báo cáo `/api/stats` tự nhận diện để **không trừ trùng 2 lần** với Giá vốn hàng bán (`COGS`) |

---

### Phân hệ D: Nhân Sự & Lịch Phân Ca Làm Việc

#### 2.7. Bảng `employees` (Model `Employee` — Danh sách nhân viên)
| Tên cột | Kiểu dữ liệu | Mặc định | Ý nghĩa |
| :--- | :--- | :--- | :--- |
| `id` | `String` (PK) | `cuid()` | Mã nhân viên |
| `name` | `String` | Bắt buộc | Họ tên nhân viên hiển thị trên bảng phân ca |
| `phone` | `String?` | `null` | Số điện thoại liên hệ — *ẩn với `staff`* |
| `hourlyRate` | `Float` | `25000` | Mức lương theo giờ mặc định (VNĐ/giờ) — *ẩn với `staff`* |
| `active` | `Boolean` | `true` | Trạng thái đang làm việc hay đã nghỉ |

#### 2.8. Bảng `shift_assignments` (Model `ShiftAssignment` — Bảng phân ca & chấm công)
- `onDelete: Cascade` theo `employees`.

| Tên cột | Kiểu dữ liệu | Mặc định | Ý nghĩa |
| :--- | :--- | :--- | :--- |
| `id` | `String` (PK) | `cuid()` | Mã ca làm việc |
| `employeeId` | `String` (FK) | Bắt buộc | Liên kết tới `employees.id` |
| `date` | `String` | Bắt buộc | Ngày làm việc định dạng chuẩn `YYYY-MM-DD` |
| `shiftType` | `ShiftType` | `MORNING` | `MORNING` (Ca sáng `07:00–12:30`), `AFTERNOON` (Ca chiều `12:00–18:30`), `CUSTOM` (Ca tùy chỉnh) |
| `startTime` / `endTime` | `String` | `"07:00"` / `"12:30"` | Giờ bắt đầu và kết thúc ca |
| `actualHours` | `Float` | `5.5` | Số giờ công thực tế dùng để nhân lương |
| `hourlyRate` | `Float?` | `null` | Snapshot đơn giá lương/giờ của riêng ca đó (đổi lương tháng sau không làm nhảy bảng lương tháng cũ) — *ẩn với `staff`* |
| `status` | `ShiftStatus` | `SCHEDULED` | `SCHEDULED` (Đã xếp lịch), `COMPLETED` (Đã hoàn thành), `ABSENT` (Vắng mặt — không tính giờ lương) |
| `notes` | `String?` | `null` | Ghi chú ca làm |
