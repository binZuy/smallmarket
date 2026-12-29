'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ShoppingCart, BarChart3, PlusCircle, Store, Banknote, Calendar, Boxes, LogOut } from 'lucide-react';

interface NavbarProps {
  onOpenAddSidebar?: () => void;
}

export default function Navbar({ onOpenAddSidebar }: NavbarProps) {
  const pathname = usePathname();
  const [isStaff, setIsStaff] = useState(false);

  useEffect(() => {
    setIsStaff(document.cookie.includes('sm_role=staff'));
  }, []);

  const handleLogout = async () => {
    await fetch('/api/auth/logout', { method: 'POST' });
    window.location.assign('/login');
  };

  return (
    <header className="sticky top-0 z-30 bg-slate-900 text-white shadow-md border-b border-slate-800">
      <div className="max-w-5xl mx-auto px-2.5 sm:px-6">
        <div className="flex items-center justify-between h-13 sm:h-15">
          {/* Brand */}
          <Link href="/" className="flex items-center gap-1.5 shrink-0">
            <div className="p-1.5 bg-gradient-to-tr from-emerald-500 to-teal-400 rounded-lg text-slate-950 font-bold flex items-center justify-center">
              <Store className="w-4 h-4 text-slate-950" />
            </div>
            <span className="font-black text-xs sm:text-base tracking-tight text-white whitespace-nowrap hidden sm:block">
              Cửa Hàng
            </span>
          </Link>

          {/* Nav links */}
          <nav className="flex items-center gap-1 sm:gap-1.5 overflow-x-auto py-1">
            <Link
              href="/"
              className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap ${
                pathname === '/'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-slate-300 hover:bg-slate-800 hover:text-white'
              }`}
            >
              <ShoppingCart className="w-3.5 h-3.5" />
              <span>Bán Hàng</span>
            </Link>

            <Link
              href="/inventory"
              className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap ${
                pathname === '/inventory'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-slate-300 hover:bg-slate-800 hover:text-white'
              }`}
            >
              <Boxes className="w-3.5 h-3.5" />
              <span>{isStaff ? 'Tồn Kho' : 'Xuất Nhập'}</span>
            </Link>

            <Link
              href="/orders"
              className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap ${
                pathname === '/orders'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-slate-300 hover:bg-slate-800 hover:text-white'
              }`}
            >
              <BarChart3 className="w-3.5 h-3.5" />
              <span>{isStaff ? 'Đơn Hàng' : 'Doanh Thu'}</span>
            </Link>

            <Link
              href="/shifts"
              className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap ${
                pathname === '/shifts'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-slate-300 hover:bg-slate-800 hover:text-white'
              }`}
            >
              <Calendar className="w-3.5 h-3.5" />
              <span>Xếp Ca</span>
            </Link>

            {!isStaff && (
              <Link
                href="/finance"
                className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap ${
                  pathname === '/finance'
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <Banknote className="w-3.5 h-3.5" />
                <span>Sổ Quỹ</span>
              </Link>
            )}

            {!isStaff && onOpenAddSidebar && (
              <button
                onClick={onOpenAddSidebar}
                className="flex items-center gap-1 px-2.5 py-1.5 bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-black rounded-lg text-xs transition-all active:scale-95 whitespace-nowrap"
              >
                <PlusCircle className="w-3.5 h-3.5" />
                <span>Thêm</span>
              </button>
            )}
            <button
              onClick={handleLogout}
              title="Đăng xuất"
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold text-slate-300 hover:bg-slate-800 hover:text-white whitespace-nowrap"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Thoát ({isStaff ? 'staff' : 'admin'})</span>
            </button>
          </nav>
        </div>
      </div>
    </header>
  );
}
