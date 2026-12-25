const fs = require('fs');

// October 2026 Week-by-Week CSV Data
const octWeeklyCSV = `\uFEFF"Tuan_Trong_Thang","Ngay_Thang","Thu_Trong_Tuan","Ca_Lam","Khung_Gio","Danh_Sach_NV_Phan_Ca","So_NV","Trang_Thai_Ca","Ghi_Chu"
"Tuần 1 (28/09 - 04/10)","28/09 - 04/10","T2 - CN","Đã xong","(Lịch sử cũ)","Xem chi tiết tuần 1","3 người/ca","Đã hoàn thành",""
"Tuần 2 (05/10 - 11/10)","05/10 - 11/10","T2 - CN","Đã xong","(Lịch sử cũ)","Xem chi tiết tuần 2","3 người/ca","Đã hoàn thành","Tuần trước đã done"
"Tuần 3 (12/10 - 18/10)","12/10/2026","Thứ 2","Ca Sáng (07:00 - 12:30)","Hiền Lương","1 người","🚨 Thiếu 2 NV","Ly đã chuyển sang làm ca chiều T2"
"Tuần 3 (12/10 - 18/10)","12/10/2026","Thứ 2","Ca Chiều (12:00 - 18:30)","Dương, Hiền Lương, Ly","3 người","✅ Đủ 3 NV","Ly làm chiều T2; Hiền Lương rảnh cả ngày"
"Tuần 3 (12/10 - 18/10)","13/10/2026","Thứ 3","Ca Sáng (07:00 - 12:30)","Hiền Lương, Ly, Nhàn","3 người","✅ Đủ 3 NV","Ly và Nhàn rảnh cả ngày T3"
"Tuần 3 (12/10 - 18/10)","13/10/2026","Thứ 3","Ca Chiều (12:00 - 18:30)","Hương, Dương, Nhàn (Ly)","3 người","✅ Đủ 3 NV","Hương rảnh chiều T3; Nhàn & Ly rảnh cả ngày"
"Tuần 3 (12/10 - 18/10)","14/10/2026","Thứ 4","Ca Sáng (07:00 - 12:30)","Phan Châu, Nhàn, Dương (từ 9h)","3 người","✅ Đủ 3 NV","Phan Châu làm sáng T4; Dương rảnh từ 9h00 (3.5h)"
"Tuần 3 (12/10 - 18/10)","14/10/2026","Thứ 4","Ca Chiều (12:00 - 18:30)","Dương","1 người","🚨 Thiếu 2 NV","Hương chuyển sang làm T6, thiếu 2 NV ca này"
"Tuần 3 (12/10 - 18/10)","15/10/2026","Thứ 5","Ca Sáng (07:00 - 12:30)","Dương, Nhàn","2 người","⚠️ Thiếu 1 NV","Nhàn làm sáng T5; Ly không làm sáng T5 nữa"
"Tuần 3 (12/10 - 18/10)","15/10/2026","Thứ 5","Ca Chiều (12:00 - 18:30)","Dương, Phan Châu, Nhàn (đến 16h)","3 người","✅ Đủ 3 NV","Phan Châu làm chiều T5; Nhàn rảnh đến 16h00 (4.0h)"
"Tuần 3 (12/10 - 18/10)","16/10/2026","Thứ 6","Ca Sáng (07:00 - 12:30)","Hiền Lương, Hương","2 người","⚠️ Thiếu 1 NV","Hương rảnh cả ngày T6"
"Tuần 3 (12/10 - 18/10)","16/10/2026","Thứ 6","Ca Chiều (12:00 - 18:30)","Phan Châu, Hương, Nhàn","3 người","✅ Đủ 3 NV","Phan Châu (ko phải Minh Châu), Hương, Nhàn đều làm được"
"Tuần 3 (12/10 - 18/10)","17/10/2026","Thứ 7","Cả ngày","(Trống)","0 người","🚨 Trống ca","Không có NV rảnh"
"Tuần 3 (12/10 - 18/10)","18/10/2026","Chủ Nhật","Cả ngày","(Trống)","0 người","🚨 Trống ca","Không có NV rảnh"
"Tuần 4 (19/10 - 25/10)","19/10 - 25/10","T2 - CN","Lặp lại lịch mới","Tương tự tuần 3","3 người/ca","Áp dụng lịch mới từ 12/10",""
"Tuần 5 (26/10 - 31/10)","26/10 - 31/10","T2 - T7","Lặp lại lịch mới","Tương tự tuần 3","3 người/ca","Áp dụng lịch mới từ 12/10",""
`;

fs.writeFileSync('private-data/lich_thang_10_theo_tuan.csv', octWeeklyCSV, 'utf8');
console.log('✅ Created private-data/lich_thang_10_theo_tuan.csv');
