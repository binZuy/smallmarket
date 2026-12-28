# Tài Liệu Tham Chiếu Kỹ Thuật API Hóa Đơn Điện Tử M-Invoice (`InvoiceApi78`)

> [!IMPORTANT]
> **Hồ sơ hóa đơn đã xác nhận của doanh nghiệp:** Ký hiệu **`1C27TMP`** (năm 2027; hoặc `1C26TMP` cho năm 2026).
> - **Loại hóa đơn:** Hóa đơn Giá trị gia tăng (GTGT) có mã của Cơ quan thuế (`1C`), phân hệ HĐĐT thông thường (`T`), phương pháp kê khai **Khấu trừ thuế GTGT**.
> - **Bộ API sử dụng:** Nhóm **`InvoiceApi78`** trên nền tảng M-Invoice 2.0 (tuân thủ Nghị định 123/2020/NĐ-CP, Thông tư 78/2021/TT-BTC và Nghị định 70/2025/NĐ-CP).

---

## 1. Kiến trúc kết nối & Xác thực (Authentication)

### 1.1. Base URL
Mỗi doanh nghiệp được M-Invoice cấp một sub-domain riêng theo Mã số thuế (MST):
- **Môi trường Sandbox / Test:** `https://<MST>-999.minvoice.app` (hoặc domain test do kỹ thuật M-Invoice bàn giao).
- **Môi trường Production:** `https://<MST>.minvoice.app` hoặc `https://<MST>.minvoice.com.vn`.

### 1.2. Headers chuẩn cho các API nghiệp vụ
Sau khi đăng nhập lấy `token`, mọi request gọi đến `InvoiceApi78` đều bắt buộc đính kèm Headers:

```http
Content-Type: application/json
Authorization: Bearer <ACCESS_TOKEN>
TaxCode: <MA_SO_THUE_DOANH_NGHIEP>
```

---

## 2. Danh sách các API Endpoints cốt lõi cho ký hiệu `1C27TMP`

| Nghiệp vụ | Method | Endpoint | Mục đích sử dụng trong `smallmarket` |
| :--- | :---: | :--- | :--- |
| **Đăng nhập lấy Token** | `POST` | `/api/Account/Login` | Xác thực tài khoản API, nhận `token` (cache tại server, tự refresh khi `401`) |
| **Lấy dải ký hiệu HĐ** | `GET` | `/api/Invoice68/GetTypeInvoiceSeries` | Kiểm tra danh sách ký hiệu đang hiệu lực (`1C26TMP`, `1C27TMP`...) |
| **Lưu hóa đơn Chờ ký** | `POST` | `/api/InvoiceApi78/Save` | Tạo mới (`editmode=1`), sửa (`editmode=2`), xóa (`editmode=3`) hóa đơn nháp chờ kế toán cắm USB Token ký |
| **Lưu & Ký phát hành ngay** | `POST` | `/api/InvoiceApi78/SaveSign` | Lưu và ký số phát hành gửi CQT ngay trong 1 bước (khi dùng chữ ký số HSM / Server / CloudCA) |
| **Ký số hóa đơn chờ ký** | `POST` | `/api/InvoiceApi78/Sign` | Kích hoạt ký số cho hóa đơn đã lưu nháp qua `hoadon68_id` |
| **Tra cứu & Đồng bộ HĐ** | `GET` | `/api/InvoiceApi78/GetInfoInvoice` | Đồng bộ Số hóa đơn chính thức, trạng thái CQT và Mã CQT (34 ký tự) theo `id` hoặc `keyApi` |
| **Tải bản thể hiện PDF** | `GET` | `/api/InvoiceApi78/PrintInvoice` | Xuất file PDF hóa đơn theo `id` hoặc `keyApi` để thu ngân in/gửi khách tại quầy |
| **Điều chỉnh hóa đơn** | `POST` | `/api/InvoiceApi78/DieuChinh` | Lập hóa đơn điều chỉnh cho hóa đơn đã phát hành bị sai sót tiền/thuế |
| **Thay thế hóa đơn** | `POST` | `/api/InvoiceApi78/ThayThe` | Lập hóa đơn thay thế cho hóa đơn đã phát hành bị sai sót |

---

## 3. Đặc tả chi tiết Payload từng API

### 3.1. API Đăng nhập (`/api/Account/Login`)

- **Method:** `POST`
- **Request Body:**
```json
{
  "username": "api_user",
  "password": "your_password",
  "ma_dvcs": "VP"
}
```
- **Response thành công:**
```json
{
  "code": "00",
  "message": null,
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
}
```
*(Quy ước toàn hệ thống M-Invoice: `code === "00"` là thành công; khác `"00"` là thất bại kèm mô tả trong `message`).*

---

### 3.2. API Tạo / Phát hành Hóa đơn GTGT (`/api/InvoiceApi78/Save` & `/SaveSign`)

- **Method:** `POST`
- **Tham số `editmode`:** `1` (Thêm mới), `2` (Sửa hóa đơn Chờ ký), `3` (Xóa hóa đơn Chờ ký).

#### Mẫu 1: Xuất Hóa đơn GTGT cho Khách lẻ (Ví dụ bán món 10.000đ đã gồm VAT 10%)
```json
{
  "editmode": 1,
  "data": [
    {
      "key_api": "HD-20270102-4821",
      "inv_invoiceSeries": "1C27TMP",
      "inv_invoiceIssuedDate": "2027-01-02",
      "inv_currencyCode": "VND",
      "inv_exchangeRate": 1,
      "inv_paymentMethodName": "TM/CK",
      "inv_buyerDisplayName": "Khách lẻ không lấy hóa đơn",
      "inv_buyerLegalName": "",
      "inv_buyerTaxCode": "",
      "inv_buyerAddressLine": "",
      "inv_buyerEmail": "",
      "inv_buyerPhoneNumber": "",
      "inv_TotalAmountWithoutVat": 9091,
      "inv_discountAmount": 0,
      "inv_vatAmount": 909,
      "inv_TotalAmount": 10000,
      "details": [
        {
          "data": [
            {
              "tchat": 1,
              "stt_rec0": "0001",
              "inv_itemCode": "SP001",
              "inv_itemName": "Nước giải khát 330ml",
              "inv_unitCode": "Lon",
              "inv_quantity": 1,
              "inv_unitPrice": 9091,
              "inv_discountPercentage": 0,
              "inv_discountAmount": 0,
              "inv_TotalAmountWithoutVat": 9091,
              "ma_thue": "10",
              "inv_vatAmount": 909,
              "inv_TotalAmount": 10000
            }
          ]
        }
      ]
    }
  ]
}
```

#### Mẫu 2: Xuất Hóa đơn GTGT cho Khách Công ty (B2B có Mã số thuế)
Khi khách hàng là doanh nghiệp yêu cầu xuất hóa đơn khấu trừ VAT, bắt buộc điền `inv_buyerLegalName`, `inv_buyerTaxCode`, `inv_buyerAddressLine` (và khuyến nghị có `inv_buyerEmail` để M-Invoice tự gửi XML + PDF cho kế toán bên mua):

```json
{
  "inv_buyerDisplayName": "Nguyễn Văn A",
  "inv_buyerLegalName": "CÔNG TY TNHH THƯƠNG MẠI ABC",
  "inv_buyerTaxCode": "0101234567",
  "inv_buyerAddressLine": "Số 10 Trần Phú, Hà Đông, Hà Nội",
  "inv_buyerEmail": "ketoan@abc.com.vn"
}
```

> [!NOTE]
> Tùy phiên bản sub-endpoint trên cụm server M-Invoice của doanh nghiệp, mảng `details` được bọc dạng `"details": [{ "data": [ ... ] }]` hoặc mảng phẳng `"details": [ ... ]`. Trong bước kết nối Sandbox đầu tiên, chỉ cần gọi thử 1 đơn nháp qua `/api/InvoiceApi78/Save` là chốt cứng được định dạng này.

#### Giải thích các trường dữ liệu bắt buộc cho Hóa đơn GTGT (`1C27TMP`)

| Trường | Kiểu | Bắt buộc | Quy tắc truyền dữ liệu từ `smallmarket` |
| :--- | :--- | :---: | :--- |
| `key_api` | `String` | Khuyên dùng | Truyền `order.orderCode` (VD: `HD-20270102-4821`) làm khóa chống xuất trùng hóa đơn khi bấm Thử lại |
| `inv_invoiceSeries` | `String(7)` | **Có** | Truyền `"1C27TMP"` (hoặc tự ghép `1C<YY>TMP` theo năm của ngày xuất hóa đơn) |
| `inv_invoiceIssuedDate` | `String` | **Có** | Ngày lập hóa đơn `YYYY-MM-DD` theo múi giờ Việt Nam (`UTC+7`). **Không được lùi ngày** |
| `inv_currencyCode` | `String(3)` | **Có** | `"VND"` (`inv_exchangeRate`: `1`) |
| `inv_paymentMethodName` | `String` | **Có** | `"TM"` (Tiền mặt), `"CK"` (Chuyển khoản), hoặc `"TM/CK"` *(Đơn B2B từ 5 triệu hoặc 20 triệu theo ngưỡng luật thuế khấu trừ nên nhắc thu ngân chọn `"CK"`)* |
| `tchat` | `Int` | **Có** | `1`: Hàng hóa dịch vụ thông thường; `2`: Khuyến mại; `3`: Chiết khấu; `4`: Ghi chú |
| `stt_rec0` | `String(4)` | **Có** | Số thứ tự dòng hàng 4 chữ số: `"0001"`, `"0002"`, `"0003"`... |
| `inv_unitPrice` | `Number` | **Có** | Đơn giá **chưa bao gồm VAT** |
| `inv_TotalAmountWithoutVat` | `Number` | **Có** | Thành tiền trước thuế GTGT |
| `ma_thue` | `String` | **Có** | Mã thuế suất GTGT trên M-Invoice: `"10"` (10%), `"8"` (8%), `"5"` (5%), `"0"` (0%), `"KCT"` hoặc `"-1"` (Không chịu thuế) |
| `inv_vatAmount` | `Number` | **Có** | Tiền thuế GTGT |
| `inv_TotalAmount` | `Number` | **Có** | Tổng tiền thanh toán sau thuế (`= inv_TotalAmountWithoutVat + inv_vatAmount`) |

- **Response thành công từ `Save` / `SaveSign`:**
```json
{
  "code": "00",
  "message": "Thành công",
  "data": {
    "hoadon68_id": "5fc578a6-1ca1-46f9-ab4f-6a0de4b54c32",
    "inv_invoiceSeries": "1C27TMP",
    "inv_invoiceNumber": "00000018",
    "ma_cqt": "000981234A5B6C7D8E9F0123456789ABCD"
  }
}
```

---

### 3.3. Đồng bộ trạng thái & Tải PDF (`GetInfoInvoice` & `PrintInvoice`)

1. **Khi công ty dùng USB Token (chế độ Lưu nháp `Save`):**
   - Lúc thu ngân chốt đơn, M-Invoice trả về `hoadon68_id`, nhưng `inv_invoiceNumber` và `ma_cqt` có thể chưa cấp ngay cho đến khi kế toán cắm USB Token ký trên web M-Invoice.
   - Hệ thống `smallmarket` gọi `GET /api/InvoiceApi78/GetInfoInvoice?id=<hoadon68_id>` (hoặc `?keyApi=<orderCode>`) để cập nhật trạng thái từ `DRAFT` (Chờ ký) sang `ISSUED` (Đã cấp mã CQT) kèm Số hóa đơn chính thức.
2. **Xem / In bản thể hiện PDF tại quầy:**
   - Gọi `GET /api/InvoiceApi78/PrintInvoice?id=<hoadon68_id>` từ Next.js API Route proxy để trả file PDF về trình duyệt cho thu ngân in hoặc gửi Zalo/Email cho khách.

---

## 4. Lưu ý Pháp lý cho Hóa đơn GTGT `1C27TMP`

1. **Không được xuất lùi ngày:** Hóa đơn bán hàng phát sinh ngày nào phải lập đúng ngày đó (`vnDateKey()` theo giờ Việt Nam `UTC+7` có sẵn trong `src/lib/time.ts`).
2. **Xử lý hóa đơn đã ký bị sai sót:** Theo Nghị định 70/2025/NĐ-CP, không dùng API hủy đơn thuần (`/HuyHoaDon`) cho hóa đơn đã phát hành bị sai thông tin tiền/hàng; kế toán hoặc `admin` xử lý bằng nghiệp vụ **Điều chỉnh (`/DieuChinh`)** hoặc **Thay thế (`/ThayThe`)**.
3. **Đồng bộ năm phát hành ký hiệu:** Ký hiệu có chứa 2 số cuối của năm (`26` cho 2026, `27` cho 2027). Backend nên cho phép cấu hình mẫu `MINVOICE_SERIES_TEMPLATE="1C{YY}TMP"` hoặc đọc `MINVOICE_INVOICE_SERIES` để tự khớp năm khi chuyển giao từ `31/12` sang `01/01`.
