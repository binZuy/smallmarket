import { NextResponse, type NextRequest } from 'next/server';
import {
  SESSION_COOKIE,
  isAdminOnlyPath,
  isAuthConfigured,
  readSession,
  sanitizeNextPath,
  underPath,
} from '@/lib/auth';

function hostOf(origin: string): string | null {
  try {
    return new URL(origin).host;
  } catch {
    return null;
  }
}

export async function middleware(request: NextRequest) {
  const path = decodeURIComponent(request.nextUrl.pathname);
  const isApi = underPath(path, '/api');
  const deny = (status: number, error: string) => NextResponse.json({ error }, { status });

  // Thiếu cấu hình thì khóa hết, không mở cửa mặc định
  if (!isAuthConfigured()) {
    return deny(503, 'Chưa cấu hình đăng nhập: cần AUTH_SECRET (từ 32 ký tự) và ADMIN_PASSWORD (từ 8 ký tự)');
  }

  // Chặn trang web khác gửi lệnh thay đổi dữ liệu bằng phiên của người dùng
  if (isApi && !['GET', 'HEAD', 'OPTIONS'].includes(request.method)) {
    const origin = request.headers.get('origin');
    const forwardedHost = request.headers.get('x-forwarded-host')?.split(',')[0].trim();
    const host = forwardedHost || request.headers.get('host');
    if (origin && hostOf(origin) !== host) return deny(403, 'Nguồn yêu cầu không hợp lệ');
  }

  if (underPath(path, '/api/auth')) return NextResponse.next();

  const role = await readSession(request.cookies.get(SESSION_COOKIE)?.value);

  // Nếu đã đăng nhập hợp lệ mà vẫn đang ở /login thì tự chuyển thẳng vào trang đích (trừ trường hợp staff chủ động đổi sang admin để vào Sổ Quỹ)
  if (path === '/login') {
    const wantsAdminSwitch = request.nextUrl.searchParams.get('admin') === '1';
    if (role === 'admin' || (role === 'staff' && !wantsAdminSwitch)) {
      const destination = sanitizeNextPath(request.nextUrl.searchParams.get('next'), role);
      return NextResponse.redirect(new URL(destination, request.url));
    }
    return NextResponse.next();
  }

  const adminOnly = isAdminOnlyPath(path);

  if (role === 'admin' || (role === 'staff' && !adminOnly)) return NextResponse.next();

  if (isApi) {
    return role
      ? deny(403, 'Chỉ tài khoản admin được dùng chức năng này')
      : deny(401, 'Phiên đăng nhập đã hết, vui lòng đăng nhập lại');
  }

  const url = request.nextUrl.clone();
  url.pathname = '/login';
  url.search = '';
  url.searchParams.set('next', `${request.nextUrl.pathname}${request.nextUrl.search}`);
  if (role) url.searchParams.set('admin', '1');
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
