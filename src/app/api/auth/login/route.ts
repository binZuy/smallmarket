import { NextResponse } from 'next/server';
import {
  ROLE_COOKIE,
  SESSION_COOKIE,
  SESSION_SECONDS,
  checkLogin,
  createSession,
  isAdminOnlyPath,
  sanitizeNextPath,
} from '@/lib/auth';

export const runtime = 'nodejs';

// Giới hạn thử sai theo IP. Bộ đếm nằm trong bộ nhớ từng máy chủ nên chỉ làm chậm việc dò mật khẩu.
const failures = new Map<string, { count: number; until: number }>();
const MAX_FAILURES = 5;
const LOCK_MS = 5 * 60 * 1000;

export async function POST(request: Request) {
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0].trim() || 'local';
  const now = Date.now();
  const record = failures.get(ip);
  if (record && record.until > now && record.count >= MAX_FAILURES) {
    return NextResponse.json({ error: 'Sai quá nhiều lần, thử lại sau 5 phút' }, { status: 429 });
  }

  const body = await request.json().catch(() => null);
  const role =
    typeof body?.username === 'string' && typeof body?.password === 'string'
      ? await checkLogin(body.username, body.password)
      : null;

  if (!role) {
    const count = record && record.until > now ? record.count + 1 : 1;
    failures.set(ip, { count, until: now + LOCK_MS });
    await new Promise((resolve) => setTimeout(resolve, 800));
    return NextResponse.json({ error: 'Sai tên tài khoản hoặc mật khẩu' }, { status: 401 });
  }

  // Nếu người dùng đang đứng ở màn nâng quyền vào Sổ Quỹ (?admin=1) nhưng lại gõ tài khoản staff thì báo rõ lỗi thay vì chuyển trang rồi bị đá ngược lại /login
  const rawNext = typeof body?.next === 'string' ? body.next : null;
  const requireAdmin = Boolean(body?.requireAdmin);
  if (requireAdmin && role !== 'admin' && rawNext && isAdminOnlyPath(rawNext.split('?')[0])) {
    return NextResponse.json(
      { error: 'Mục Sổ Quỹ chỉ dành cho Admin. Vui lòng nhập tài khoản Admin hoặc quay về Bán Hàng.' },
      { status: 403 }
    );
  }

  failures.delete(ip);
  const forwardedProto = request.headers.get('x-forwarded-proto')?.split(',')[0].trim();
  const urlProto = new URL(request.url).protocol.replace(':', '');
  const secure = (forwardedProto || urlProto) === 'https';

  const redirectTo = sanitizeNextPath(rawNext, role);
  const response = NextResponse.json(
    { role, redirectTo },
    { headers: { 'Cache-Control': 'no-store, max-age=0' } }
  );
  const options = { path: '/', sameSite: 'lax' as const, secure, maxAge: SESSION_SECONDS };
  response.cookies.set(SESSION_COOKIE, await createSession(role), { ...options, httpOnly: true });
  response.cookies.set(ROLE_COOKIE, role, options);
  return response;
}
