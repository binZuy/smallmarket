import { NextResponse, type NextRequest } from 'next/server';
import { SESSION_COOKIE, isAuthConfigured, readSession } from '@/lib/auth';

// Sổ Quỹ và ảnh/file đối chiếu của Sổ Quỹ chỉ dành cho admin
const ADMIN_ONLY = ['/finance', '/api/finance', '/api/transactions', '/image', '/chitiet_sotay.csv'];

const under = (path: string, prefix: string) => path === prefix || path.startsWith(`${prefix}/`);

function hostOf(origin: string): string | null {
  try {
    return new URL(origin).host;
  } catch {
    return null;
  }
}

export async function middleware(request: NextRequest) {
  const path = decodeURIComponent(request.nextUrl.pathname);
  const isApi = under(path, '/api');
  const deny = (status: number, error: string) => NextResponse.json({ error }, { status });

  // Thiếu cấu hình thì khóa hết, không mở cửa mặc định
  if (!isAuthConfigured()) {
    return deny(503, 'Chưa cấu hình đăng nhập: cần AUTH_SECRET (từ 32 ký tự) và ADMIN_PASSWORD (từ 8 ký tự)');
  }

  // Chặn trang web khác gửi lệnh thay đổi dữ liệu bằng phiên của người dùng
  if (isApi && !['GET', 'HEAD', 'OPTIONS'].includes(request.method)) {
    const origin = request.headers.get('origin');
    const host = request.headers.get('x-forwarded-host') || request.headers.get('host');
    if (origin && hostOf(origin) !== host) return deny(403, 'Nguồn yêu cầu không hợp lệ');
  }

  if (path === '/login' || under(path, '/api/auth')) return NextResponse.next();

  const role = await readSession(request.cookies.get(SESSION_COOKIE)?.value);
  const adminOnly = ADMIN_ONLY.some((prefix) => under(path, prefix));

  if (role === 'admin' || (role === 'staff' && !adminOnly)) return NextResponse.next();

  if (isApi) {
    return role
      ? deny(403, 'Chỉ tài khoản admin được dùng chức năng này')
      : deny(401, 'Phiên đăng nhập đã hết, vui lòng đăng nhập lại');
  }

  const url = request.nextUrl.clone();
  url.pathname = '/login';
  url.search = '';
  url.searchParams.set('next', request.nextUrl.pathname);
  if (role) url.searchParams.set('admin', '1');
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ['/((?!_next/static|favicon.ico).*)'],
};
