// Hai tài khoản (admin, staff) đặt trong biến môi trường, phiên lưu trong cookie có chữ ký HMAC.
// Chỉ dùng Web Crypto để chạy được cả trong middleware.
export type Role = 'admin' | 'staff';

export const SESSION_COOKIE = 'sm_session';
export const ROLE_COOKIE = 'sm_role'; // chỉ để giao diện ẩn/hiện menu, máy chủ không tin cookie này
export const SESSION_SECONDS = 7 * 24 * 60 * 60;

// Sổ Quỹ, báo cáo doanh thu/lãi, và quản lý nhân sự/lương chỉ dành cho admin
export const ADMIN_ONLY_PREFIXES = [
  '/finance',
  '/api/finance',
  '/api/transactions',
  '/api/stats',
  '/api/employees',
  '/api/inventory/import',
  '/api/inventory/export',
  '/api/shifts/apply-template',
  '/api/shifts/copy-week',
  '/image',
  '/chitiet_sotay.csv',
] as const;

export const underPath = (path: string, prefix: string) =>
  path === prefix || path.startsWith(`${prefix}/`);

export const isAdminOnlyPath = (pathname: string): boolean =>
  ADMIN_ONLY_PREFIXES.some((prefix) => underPath(pathname, prefix));

// Chuẩn hóa đường dẫn chuyển hướng sau đăng nhập: tránh vòng lặp /login, tránh mở raw /api, và tự đưa staff về '/' nếu đích là trang chỉ dành cho admin
export function sanitizeNextPath(rawNext: string | null | undefined, role?: Role | null): string {
  if (!rawNext || typeof rawNext !== 'string') return '/';
  const trimmed = rawNext.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//')) return '/';

  try {
    const parsed = new URL(trimmed, 'http://localhost');
    const pathname = decodeURIComponent(parsed.pathname);
    if (underPath(pathname, '/login') || underPath(pathname, '/api')) {
      return '/';
    }
    if (role === 'staff' && isAdminOnlyPath(pathname)) {
      return '/';
    }
    return `${parsed.pathname}${parsed.search}`;
  } catch {
    return '/';
  }
}

const accountFor = (role: Role) =>
  role === 'admin'
    ? { username: process.env.ADMIN_USERNAME || 'admin', password: process.env.ADMIN_PASSWORD || '' }
    : { username: process.env.STAFF_USERNAME || 'staff', password: process.env.STAFF_PASSWORD || '' };

const isEnabled = (role: Role) => accountFor(role).password.length >= 8;

export const isAuthConfigured = () =>
  (process.env.AUTH_SECRET || '').length >= 32 && isEnabled('admin');

async function sign(data: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw', enc.encode(process.env.AUTH_SECRET), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']
  );
  const mac = await crypto.subtle.sign('HMAC', key, enc.encode(data));
  return Array.from(new Uint8Array(mac), (b) => b.toString(16).padStart(2, '0')).join('');
}

// So sánh không phụ thuộc vị trí ký tự sai
function safeEqual(a: string, b: string): boolean {
  let diff = a.length ^ b.length;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i % (b.length || 1));
  return diff === 0;
}

export async function checkLogin(username: string, password: string): Promise<Role | null> {
  const given = await sign(`login:${JSON.stringify([username.trim().toLowerCase(), password])}`);
  for (const role of ['admin', 'staff'] as const) {
    if (!isEnabled(role)) continue;
    const account = accountFor(role);
    const expected = await sign(`login:${JSON.stringify([account.username.toLowerCase(), account.password])}`);
    if (safeEqual(given, expected)) return role;
  }
  return null;
}

// Tên và mật khẩu nằm trong chữ ký: đổi một trong hai thì các phiên cũ của tài khoản đó hết hiệu lực
const sessionSignature = (role: Role, expires: string | number) =>
  sign(JSON.stringify([role, String(expires), accountFor(role).username, accountFor(role).password]));

export async function createSession(role: Role): Promise<string> {
  const expires = Math.floor(Date.now() / 1000) + SESSION_SECONDS;
  return `${role}.${expires}.${await sessionSignature(role, expires)}`;
}

export async function readSession(token: string | undefined): Promise<Role | null> {
  const [role, expires, mac] = (token || '').split('.');
  if ((role !== 'admin' && role !== 'staff') || !isEnabled(role) || !mac) return null;
  if (!(Number(expires) > Date.now() / 1000)) return null;
  return safeEqual(mac, await sessionSignature(role, expires)) ? role : null;
}

export async function getRequestRole(request: Request): Promise<Role | null> {
  const cookieHeader = request.headers.get('cookie') || '';
  const match = cookieHeader
    .split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${SESSION_COOKIE}=`));
  const token = match ? decodeURIComponent(match.slice(SESSION_COOKIE.length + 1)) : undefined;
  return readSession(token);
}
