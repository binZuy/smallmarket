'use client';

import { useState } from 'react';
import { Lock } from 'lucide-react';

export default function LoginPage() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Không đăng nhập được');
        setPassword('');
        return;
      }
      // Chỉ chuyển tới đường dẫn nội bộ
      const next = new URLSearchParams(window.location.search).get('next') || '/';
      const target = new URL(next, window.location.origin);
      window.location.assign(target.origin === window.location.origin ? target.pathname : '/');
    } catch {
      setError('Lỗi kết nối, vui lòng thử lại');
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="min-h-screen bg-[#2d1b22] flex items-center justify-center p-4">
      <form onSubmit={handleSubmit} className="w-full max-w-sm bg-white rounded-3xl p-6 space-y-4 shadow-2xl">
        <div className="flex flex-col items-center gap-2 text-center">
          <div className="p-3 rounded-2xl bg-gradient-to-tr from-rose-500 to-amber-500 text-white">
            <Lock className="w-7 h-7" />
          </div>
          <h1 className="text-xl font-black text-slate-900">Đăng nhập cửa hàng</h1>
          <p className="text-sm text-slate-500 font-medium">Nhập tài khoản và mật khẩu của bạn</p>
        </div>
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
          className="w-full px-4 py-3 border-2 border-rose-200 rounded-xl font-bold focus:outline-none focus:border-rose-500"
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
          className="w-full px-4 py-3 border-2 border-rose-200 rounded-xl font-bold focus:outline-none focus:border-rose-500"
        />
        {error && <p role="alert" className="text-sm font-bold text-rose-600">{error}</p>}
        <button
          type="submit"
          disabled={loading}
          className="w-full py-3 rounded-xl bg-gradient-to-r from-rose-500 to-amber-500 text-white font-black disabled:opacity-50"
        >
          {loading ? 'Đang kiểm tra...' : 'Đăng nhập'}
        </button>
      </form>
    </main>
  );
}
