// Cửa hàng dùng giờ Việt Nam (UTC+7, không đổi giờ mùa hè), không phụ thuộc giờ của máy chủ.
const VN_OFFSET_MS = 7 * 60 * 60 * 1000;

/** Ngày theo giờ Việt Nam, dạng yyyy-MM-dd. */
export function vnDateKey(date: Date = new Date()): string {
  return new Date(date.getTime() + VN_OFFSET_MS).toISOString().slice(0, 10);
}

export function addDaysKey(key: string, days: number): string {
  const d = new Date(`${key}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Thời điểm bắt đầu / kết thúc của một ngày Việt Nam (dùng cho createdAt). */
export const vnDayStart = (key: string) => new Date(`${key}T00:00:00.000+07:00`);
export const vnDayEnd = (key: string) => new Date(`${key}T23:59:59.999+07:00`);

/** Sổ Quỹ lưu ngày chứng từ dạng 00:00 UTC của chính ngày lịch đó. */
export const ledgerDate = (key: string) => new Date(`${key}T00:00:00.000Z`);

export function formatVNDateTime(value: string | Date): string {
  return new Intl.DateTimeFormat('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
    day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit',
  }).format(new Date(value));
}
