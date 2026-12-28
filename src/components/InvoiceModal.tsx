'use client';

import { useState, useEffect } from 'react';
import { Building2, User, Search, X, FileText, RefreshCw } from 'lucide-react';

export interface BuyerFormValue {
  buyerType: 'RETAIL' | 'BUSINESS';
  buyerDisplayName: string;
  buyerLegalName: string;
  buyerTaxCode: string;
  buyerAddress: string;
  buyerEmail: string;
  buyerPhone: string;
  buyerCitizenId: string;
}

export const DEFAULT_BUYER_FORM: BuyerFormValue = {
  buyerType: 'RETAIL',
  buyerDisplayName: 'Khách lẻ không lấy hóa đơn',
  buyerLegalName: '',
  buyerTaxCode: '',
  buyerAddress: '',
  buyerEmail: '',
  buyerPhone: '',
  buyerCitizenId: '',
};

interface InvoiceModalProps {
  isOpen: boolean;
  onClose: () => void;
  value: BuyerFormValue;
  onSave: (value: BuyerFormValue) => void;
  submitLabel?: string;
  loading?: boolean;
}

export default function InvoiceModal({
  isOpen,
  onClose,
  value,
  onSave,
  submitLabel = 'Lưu thông tin hóa đơn',
  loading = false,
}: InvoiceModalProps) {
  const [form, setForm] = useState<BuyerFormValue>(value);
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupError, setLookupError] = useState('');

  useEffect(() => {
    if (isOpen) {
      setForm(value);
      setLookupError('');
    }
  }, [isOpen, value]);

  if (!isOpen) return null;

  const handleLookupTaxCode = async () => {
    const mst = form.buyerTaxCode.trim();
    if (!mst) {
      setLookupError('Vui lòng nhập Mã số thuế trước');
      return;
    }
    try {
      setLookupLoading(true);
      setLookupError('');
      const res = await fetch(`/api/tax-lookup?mst=${encodeURIComponent(mst)}`);
      const data = await res.json();
      if (!res.ok) {
        setLookupError(data.error || 'Không tra cứu được MST');
        return;
      }
      setForm((prev) => ({
        ...prev,
        buyerTaxCode: data.taxCode || mst,
        buyerLegalName: data.legalName || prev.buyerLegalName,
        buyerAddress: data.address || prev.buyerAddress,
      }));
    } catch {
      setLookupError('Lỗi kết nối dịch vụ tra cứu MST');
    } finally {
      setLookupLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (form.buyerType === 'BUSINESS' && (!form.buyerTaxCode.trim() || !form.buyerLegalName.trim())) {
      setLookupError('Hóa đơn công ty cần nhập đủ Mã số thuế và Tên đơn vị');
      return;
    }
    onSave(form);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-3">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden">
        <div className="px-4 py-3 bg-slate-900 text-white flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FileText className="w-4 h-4 text-emerald-400" />
            <h3 className="text-sm font-black">Thông Tin Xuất Hóa Đơn GTGT</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 space-y-3">
          {/* Buyer Type Tabs */}
          <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 rounded-xl">
            <button
              type="button"
              onClick={() =>
                setForm((prev) => ({
                  ...prev,
                  buyerType: 'RETAIL',
                  buyerDisplayName: prev.buyerDisplayName || 'Khách lẻ không lấy hóa đơn',
                }))
              }
              className={`py-2 px-3 rounded-lg text-xs font-black flex items-center justify-center gap-1.5 transition-all ${
                form.buyerType === 'RETAIL'
                  ? 'bg-white text-emerald-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <User className="w-3.5 h-3.5" />
              <span>Khách Lẻ</span>
            </button>
            <button
              type="button"
              onClick={() => setForm((prev) => ({ ...prev, buyerType: 'BUSINESS' }))}
              className={`py-2 px-3 rounded-lg text-xs font-black flex items-center justify-center gap-1.5 transition-all ${
                form.buyerType === 'BUSINESS'
                  ? 'bg-white text-emerald-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Building2 className="w-3.5 h-3.5" />
              <span>Công Ty (Có MST)</span>
            </button>
          </div>

          {form.buyerType === 'BUSINESS' ? (
            <div className="space-y-2.5">
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Mã số thuế *
                </label>
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={form.buyerTaxCode}
                    onChange={(e) => setForm({ ...form, buyerTaxCode: e.target.value })}
                    placeholder="VD: 0101234567"
                    className="flex-1 px-3 py-2 text-xs border border-slate-200 rounded-lg font-bold focus:outline-none focus:border-emerald-600"
                  />
                  <button
                    type="button"
                    onClick={handleLookupTaxCode}
                    disabled={lookupLoading}
                    className="px-3 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-black flex items-center gap-1 shrink-0 disabled:opacity-50"
                  >
                    {lookupLoading ? (
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Search className="w-3.5 h-3.5" />
                    )}
                    <span>Tra MST</span>
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Tên công ty / đơn vị *
                </label>
                <input
                  type="text"
                  value={form.buyerLegalName}
                  onChange={(e) => setForm({ ...form, buyerLegalName: e.target.value })}
                  placeholder="CÔNG TY TNHH ..."
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg font-semibold focus:outline-none focus:border-emerald-600"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Địa chỉ xuất hóa đơn
                </label>
                <input
                  type="text"
                  value={form.buyerAddress}
                  onChange={(e) => setForm({ ...form, buyerAddress: e.target.value })}
                  placeholder="Địa chỉ đăng ký kinh doanh..."
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg font-medium focus:outline-none focus:border-emerald-600"
                />
              </div>
            </div>
          ) : (
            <div className="space-y-2.5">
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Tên người mua (hoặc để mặc định)
                </label>
                <input
                  type="text"
                  value={form.buyerDisplayName}
                  onChange={(e) => setForm({ ...form, buyerDisplayName: e.target.value })}
                  placeholder="Khách lẻ không lấy hóa đơn"
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg font-semibold focus:outline-none focus:border-emerald-600"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Số CCCD (tùy chọn)
                </label>
                <input
                  type="text"
                  value={form.buyerCitizenId}
                  onChange={(e) => setForm({ ...form, buyerCitizenId: e.target.value })}
                  placeholder="Nhập nếu khách cá nhân yêu cầu"
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg font-medium focus:outline-none focus:border-emerald-600"
                />
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                Email nhận HĐĐT
              </label>
              <input
                type="email"
                value={form.buyerEmail}
                onChange={(e) => setForm({ ...form, buyerEmail: e.target.value })}
                placeholder="ketoan@..."
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg font-medium focus:outline-none focus:border-emerald-600"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                Số điện thoại
              </label>
              <input
                type="text"
                value={form.buyerPhone}
                onChange={(e) => setForm({ ...form, buyerPhone: e.target.value })}
                placeholder="09xx..."
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg font-medium focus:outline-none focus:border-emerald-600"
              />
            </div>
          </div>

          {lookupError && (
            <p className="text-xs font-bold text-red-600 bg-red-50 p-2 rounded-lg border border-red-200">
              {lookupError}
            </p>
          )}

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-lg"
            >
              Đóng
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-4 py-2 text-xs font-black bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg shadow-xs disabled:opacity-50 flex items-center gap-1.5"
            >
              {loading && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
              <span>{submitLabel}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
