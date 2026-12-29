'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Lock } from 'lucide-react';

export default function LoginPage() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [redirecting, setRedirecting] = useState(false);
  const [requireAdmin, setRequireAdmin] = useState(false);
  const [nextParam, setNextParam] = useState('/');

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setRequireAdmin(params.get('admin') === '1');
    setNextParam(params.get('next') || '/');
    const urlError = params.get('error');
    if (urlError) setError(urlError);

    // Xóa username/password khỏi thanh URL nếu trình duyệt vừa lỡ submit dạng GET trước khi JS kịp tải
    if (params.has('username') || params.has('password')) {
      params.delete('username');
      params.delete('password');
      const clean = params.toString();
      window.history.replaceState({}, '', clean ? `/login?${clean}` : '/login');
    }
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    let shouldKeepLoading = false;
    try {
      const params = new URLSearchParams(window.location.search);
      const next = params.get('next') || '/';
      const isAdminPrompt = params.get('admin') === '1';

      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        cache: 'no-store',
        body: JSON.stringify({
          username,
          password,
          next,
          requireAdmin: isAdminPrompt,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || 'Không đăng nhập được');
        setPassword('');
        return;
      }

      // Kiểm tra trình duyệt có lưu được cookie không (tránh bị kẹt ngầm khi mở trong khung nhúng/webview chặn cookie)
      if (!document.cookie.includes('sm_role=')) {
        setError(
          'Đăng nhập đúng nhưng trình duyệt đang chặn Cookie phiên (thường gặp khi mở trong khung nhúng hoặc Zalo/Messenger). Vui lòng mở trực tiếp bằng Chrome hoặc Safari.'
        );
        return;
      }

      // Giữ trạng thái loading cho tới khi trang mới tải hoàn tất, dùng replace để không bị lùi lại trang /login
      shouldKeepLoading = true;
      setRedirecting(true);
      const destination =
        typeof data.redirectTo === 'string' && data.redirectTo.startsWith('/')
          ? data.redirectTo
          : '/';
      window.location.replace(destination);
    } catch {
      setError('Lỗi kết nối, vui lòng thử lại');
    } finally {
      if (!shouldKeepLoading) {
        setLoading(false);
      }
    }
  };

  return (
    <main className="min-h-screen bg-slate-900 flex items-center justify-center p-4">
      <form
        method="POST"
        action="/api/auth/login"
        onSubmit={handleSubmit}
        className="w-full max-w-sm bg-white rounded-3xl p-6 space-y-4 shadow-2xl border border-slate-200"
      >
        <input type="hidden" name="next" value={nextParam} />
        <input type="hidden" name="requireAdmin" value={requireAdmin ? '1' : '0'} />
        <div className="flex flex-col items-center gap-2 text-center">
          <div className="p-3 rounded-2xl bg-gradient-to-tr from-emerald-600 to-teal-500 text-white shadow-md">
            <Lock className="w-7 h-7" />
          </div>
          <h1 className="text-xl font-black text-slate-900">Đăng nhập cửa hàng</h1>
          <p className="text-sm text-slate-500 font-medium">Nhập tài khoản và mật khẩu của bạn</p>
        </div>

        {requireAdmin && (
          <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs font-semibold text-amber-900 space-y-1">
            <p>
              Mục bạn vừa mở chỉ dành cho tài khoản <strong>Admin</strong>.
            </p>
            <Link href="/" className="inline-block text-emerald-700 font-bold hover:underline">
              ← Quay về trang Bán Hàng
            </Link>
          </div>
        )}

        <input
          type="text"
          name="username"
          autoComplete="username"
          autoCapitalize="none"
          autoCorrect="off"
          autoFocus
          required
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          placeholder="Tên tài khoản"
          aria-label="Tên tài khoản"
          className="w-full px-4 py-3 border-2 border-slate-200 rounded-xl font-bold focus:outline-none focus:border-emerald-600"
        />
        <input
          type="password"
          name="password"
          autoComplete="current-password"
          aria-label="Mật khẩu"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Mật khẩu"
          className="w-full px-4 py-3 border-2 border-slate-200 rounded-xl font-bold focus:outline-none focus:border-emerald-600"
        />
        {error && <p role="alert" className="text-sm font-bold text-red-600">{error}</p>}
        <button
          type="submit"
          disabled={loading}
          className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black transition-colors disabled:opacity-50"
        >
          {redirecting ? 'Đang vào cửa hàng...' : loading ? 'Đang kiểm tra...' : 'Đăng nhập'}
        </button>
      </form>
    </main>
  );
}
