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
  const contentType = request.headers.get('content-type') || '';
  const isFormSubmit =
    contentType.includes('application/x-www-form-urlencoded') ||
    contentType.includes('multipart/form-data');

  const respondError = (status: number, error: string, nextParam?: string | null) => {
    if (isFormSubmit) {
      const url = new URL('/login', request.url);
      url.searchParams.set('error', error);
      if (nextParam) url.searchParams.set('next', nextParam);
      return NextResponse.redirect(url, 303);
    }
    return NextResponse.json({ error }, { status });
  };

  if (record && record.until > now && record.count >= MAX_FAILURES) {
    return respondError(429, 'Sai quá nhiều lần, thử lại sau 5 phút');
  }

  let username: unknown;
  let password: unknown;
  let rawNext: string | null = null;
  let requireAdmin = false;

  if (isFormSubmit) {
    const form = await request.formData().catch(() => null);
    username = form?.get('username');
    password = form?.get('password');
    const nextVal = form?.get('next');
    rawNext = typeof nextVal === 'string' ? nextVal : null;
    requireAdmin = form?.get('requireAdmin') === '1';
  } else {
    const body = await request.json().catch(() => null);
    username = body?.username;
    password = body?.password;
    rawNext = typeof body?.next === 'string' ? body.next : null;
    requireAdmin = Boolean(body?.requireAdmin);
  }

  const role =
    typeof username === 'string' && typeof password === 'string'
      ? await checkLogin(username, password)
      : null;

  if (!role) {
    const count = record && record.until > now ? record.count + 1 : 1;
    failures.set(ip, { count, until: now + LOCK_MS });
    await new Promise((resolve) => setTimeout(resolve, 800));
    return respondError(401, 'Sai tên tài khoản hoặc mật khẩu', rawNext);
  }

  // Nếu người dùng đang đứng ở màn nâng quyền vào Sổ Quỹ (?admin=1) nhưng lại gõ tài khoản staff thì báo rõ lỗi thay vì chuyển trang rồi bị đá ngược lại /login
  if (requireAdmin && role !== 'admin' && rawNext && isAdminOnlyPath(rawNext.split('?')[0])) {
    return respondError(
      403,
      'Mục Sổ Quỹ chỉ dành cho Admin. Vui lòng nhập tài khoản Admin hoặc quay về Bán Hàng.',
      rawNext
    );
  }

  failures.delete(ip);
  const forwardedProto = request.headers.get('x-forwarded-proto')?.split(',')[0].trim();
  const urlProto = new URL(request.url).protocol.replace(':', '');
  const secure = (forwardedProto || urlProto) === 'https';

  const redirectTo = sanitizeNextPath(rawNext, role);
  const response = isFormSubmit
    ? NextResponse.redirect(new URL(redirectTo, request.url), 303)
    : NextResponse.json({ role, redirectTo }, { headers: { 'Cache-Control': 'no-store, max-age=0' } });
  const options = { path: '/', sameSite: 'lax' as const, secure, maxAge: SESSION_SECONDS };
  response.cookies.set(SESSION_COOKIE, await createSession(role), { ...options, httpOnly: true });
  response.cookies.set(ROLE_COOKIE, role, options);
  return response;
}
