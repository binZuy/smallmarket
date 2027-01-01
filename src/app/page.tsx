'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import Navbar from '@/components/Navbar';
import ProductSidebar from '@/components/ProductSidebar';
import ProductIcon from '@/components/ProductIcon';
import InvoiceModal, { BuyerFormValue, DEFAULT_BUYER_FORM } from '@/components/InvoiceModal';
import BarcodeScannerModal, { ScanFeedback } from '@/components/BarcodeScannerModal';
import { useBarcodeScanner } from '@/hooks/useBarcodeScanner';
import { playScanBeep } from '@/lib/barcode-sound';
import { formatVND } from '@/lib/utils';
import {
  CheckSquare,
  Square,
  Search,
  CheckCircle2,
  Plus,
  Minus,
  RefreshCw,
  ShoppingBag,
  Sparkles,
  FileText,
  Printer,
  Banknote,
  CreditCard,
  Barcode,
  Camera,
  AlertCircle,
  X,
} from 'lucide-react';

interface Product {
  id: string;
  sku?: string | null;
  name: string;
  costPrice: number;
  sellingPrice: number;
  unit: string;
  stockQuantity: number;
  minStockLevel: number;
}

interface CartItem extends Product {
  quantity: number;
}

type ScanNotice =
  | {
      type: 'found';
      code: string;
      productId: string;
      productName: string;
    }
  | {
      type: 'not_found';
      code: string;
    };

export default function POSPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedItems, setSelectedItems] = useState<Record<string, CartItem>>({});
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [pendingNewSku, setPendingNewSku] = useState('');
  const [isCameraOpen, setIsCameraOpen] = useState(false);
  const [scanNotice, setScanNotice] = useState<ScanNotice | null>(null);
  const scanTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [orderSuccess, setOrderSuccess] = useState<{
    orderId: string;
    orderCode: string;
    invoiceStatus?: string;
    invoiceError?: string | null;
  } | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<'CASH' | 'TRANSFER'>('CASH');
  const [issueInvoice, setIssueInvoice] = useState(false);
  const [buyerForm, setBuyerForm] = useState<BuyerFormValue>(DEFAULT_BUYER_FORM);
  const [isInvoiceModalOpen, setIsInvoiceModalOpen] = useState(false);
  const [isStaff, setIsStaff] = useState(false);

  // Fetch products from database
  const fetchProducts = async () => {
    try {
      setLoading(true);
      const res = await fetch('/api/products');
      if (res.ok) {
        const data = await res.json();
        setProducts(data);
      }
    } catch (err) {
      console.error('Failed to fetch products:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setIsStaff(document.cookie.includes('sm_role=staff'));
    fetchProducts();
    return () => {
      if (scanTimerRef.current) clearTimeout(scanTimerRef.current);
    };
  }, []);

  const showTemporaryScanNotice = useCallback((notice: ScanNotice) => {
    setScanNotice(notice);
    if (scanTimerRef.current) clearTimeout(scanTimerRef.current);
    scanTimerRef.current = setTimeout(() => {
      setScanNotice(null);
    }, 6500);
  }, []);

  // Cộng +1 sản phẩm vào giỏ hàng (dùng chung cho súng quét mã vạch & camera)
  const incrementProductInCart = useCallback((product: Product) => {
    setSelectedItems((prev) => {
      const existing = prev[product.id];
      const nextQty = existing ? existing.quantity + 1 : 1;
      return {
        ...prev,
        [product.id]: {
          ...product,
          quantity: nextQty,
        },
      };
    });
  }, []);

  // Xử lý khi nhận mã vạch từ súng quét HID hoặc Camera điện thoại
  const handleBarcodeDetected = useCallback(
    (rawCode: string): ScanFeedback => {
      const code = rawCode.trim();
      const matched = products.find(
        (p) => p.sku && p.sku.trim().toLowerCase() === code.toLowerCase()
      );

      if (matched) {
        incrementProductInCart(matched);
        playScanBeep('success');
        showTemporaryScanNotice({
          type: 'found',
          code,
          productId: matched.id,
          productName: matched.name,
        });
        return {
          type: 'success',
          message: `Đã thêm: ${matched.name} (+1)`,
        };
      }

      playScanBeep('warning');
      showTemporaryScanNotice({
        type: 'not_found',
        code,
      });
      return {
        type: 'warning',
        message: `Chưa có sản phẩm gắn mã: ${code}`,
      };
    },
    [products, incrementProductInCart, showTemporaryScanNotice]
  );

  // Lắng nghe súng quét mã vạch toàn trang (không cần đặt chuột vào ô tìm kiếm)
  useBarcodeScanner({
    enabled: !isSidebarOpen && !isInvoiceModalOpen && !isCameraOpen && !submitting,
    onScan: (code) => {
      handleBarcodeDetected(code);
    },
  });

  // Filter products by search query (tên hoặc mã vạch SKU)
  const normalizedQuery = searchQuery.trim().toLowerCase();
  const filteredProducts = products.filter((p) => {
    if (!normalizedQuery) return true;
    return (
      p.name.toLowerCase().includes(normalizedQuery) ||
      Boolean(p.sku && p.sku.toLowerCase().includes(normalizedQuery))
    );
  });

  // Xử lý khi đặt trỏ chuột trong ô Search và bắn súng mã vạch (súng gửi phím Enter cuối chuỗi)
  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Enter') return;
    const q = searchQuery.trim();
    if (!q) return;

    // 1. Khớp chính xác mã vạch SKU -> cộng thẳng vào giỏ & xóa ô tìm kiếm
    const exactSkuMatch = products.find(
      (p) => p.sku && p.sku.trim().toLowerCase() === q.toLowerCase()
    );
    if (exactSkuMatch) {
      e.preventDefault();
      handleBarcodeDetected(q);
      setSearchQuery('');
      return;
    }

    // 2. Nếu chỉ lọc ra đúng 1 sản phẩm duy nhất -> Enter cộng luôn sản phẩm đó
    if (filteredProducts.length === 1) {
      e.preventDefault();
      const target = filteredProducts[0];
      incrementProductInCart(target);
      playScanBeep('success');
      showTemporaryScanNotice({
        type: 'found',
        code: target.sku || q,
        productId: target.id,
        productName: target.name,
      });
      setSearchQuery('');
      return;
    }

    // 3. Nếu chuỗi giống mã vạch (không dấu cách, >= 5 ký tự) mà không khớp sản phẩm nào
    if (/^[A-Za-z0-9\-_.]{5,}$/.test(q) && filteredProducts.length === 0) {
      e.preventDefault();
      handleBarcodeDetected(q);
      setSearchQuery('');
    }
  };

  // Toggle tick product
  const toggleTickProduct = (product: Product) => {
    setSelectedItems((prev) => {
      const copy = { ...prev };
      if (copy[product.id]) {
        delete copy[product.id];
      } else {
        copy[product.id] = { ...product, quantity: 1 };
      }
      return copy;
    });
  };

  // Update item quantity in selection
  const updateQuantity = (id: string, delta: number) => {
    setSelectedItems((prev) => {
      if (!prev[id]) return prev;
      const newQty = prev[id].quantity + delta;
      if (newQty <= 0) {
        const copy = { ...prev };
        delete copy[id];
        return copy;
      }
      return {
        ...prev,
        [id]: { ...prev[id], quantity: newQty },
      };
    });
  };

  // Clear selection
  const clearSelection = () => {
    setSelectedItems({});
  };

  // Calculate totals
  const tickedList = Object.values(selectedItems);
  const totalSellingPrice = tickedList.reduce(
    (acc, item) => acc + item.sellingPrice * item.quantity,
    0
  );
  const totalQuantity = tickedList.reduce((acc, item) => acc + item.quantity, 0);

  // Submit Order
  const handleCheckoutOrder = async () => {
    if (tickedList.length === 0) return;

    // Hàng đang ở tay khách nên vẫn cho bán, nhưng phải xác nhận vì tồn trên máy không đủ
    const short = tickedList.filter((item) => item.quantity > item.stockQuantity);
    if (
      short.length > 0 &&
      !window.confirm(
        `Tồn kho trên máy không đủ:\n${short
          .map((i) => `• ${i.name}: còn ${i.stockQuantity}, đang bán ${i.quantity}`)
          .join('\n')}\n\nVẫn chốt đơn?`
      )
    ) {
      return;
    }

    try {
      setSubmitting(true);
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: tickedList.map((item) => ({
            productId: item.id,
            quantity: item.quantity,
          })),
          expectedTotal: totalSellingPrice,
          paymentMethod,
          taxMode: 'INCLUSIVE',
          issueInvoice,
          ...(issueInvoice ? { buyer: buyerForm } : {}),
        }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => null);
        if (res.status === 409 && Array.isArray(data?.prices)) {
          // Cập nhật giá mới vào giỏ để thu ngân kiểm tra lại
          setSelectedItems((prev) => {
            const next = { ...prev };
            for (const { id, sellingPrice } of data.prices) {
              if (next[id]) next[id] = { ...next[id], sellingPrice };
            }
            return next;
          });
          fetchProducts();
        }
        throw new Error(data?.error || 'Lỗi khi tạo đơn hàng');
      }

      const orderData = await res.json();
      let invoiceStatus: string | undefined;
      let invoiceError: string | null = null;

      // Bước 2 tách rời: Nếu đơn có bật xuất HĐĐT (hoặc server tự tạo OrderInvoice) thì gọi đẩy sang M-Invoice
      if (issueInvoice || orderData.invoice) {
        const invRes = await fetch(`/api/orders/${orderData.id}/invoice`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ buyer: buyerForm }),
        });
        const invData = await invRes.json().catch(() => null);
        invoiceStatus = invData?.status || (invRes.ok ? 'DRAFT' : 'FAILED');
        invoiceError = invData?.lastError || invData?.error || null;
      }

      setOrderSuccess({
        orderId: orderData.id,
        orderCode: orderData.orderCode,
        invoiceStatus,
        invoiceError,
      });
      setSelectedItems({});
      setScanNotice(null);
      setBuyerForm(DEFAULT_BUYER_FORM);
      setProducts((prev) =>
        prev.map((p) => {
          const sold = tickedList.find((i) => i.id === p.id);
          return sold ? { ...p, stockQuantity: p.stockQuantity - sold.quantity } : p;
        })
      );

      setTimeout(() => {
        setOrderSuccess(null);
      }, 6000);
    } catch (err: any) {
      alert(err.message || 'Không thể thanh toán');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#f8fafc] flex flex-col font-sans pb-28">
      <Navbar
        onOpenAddSidebar={
          isStaff
            ? undefined
            : () => {
                setPendingNewSku('');
                setIsSidebarOpen(true);
              }
        }
      />

      {/* Main Container */}
      <main className="flex-1 max-w-5xl w-full mx-auto px-2.5 sm:px-6 py-3 space-y-2.5">
        {/* Toast Alert */}
        {orderSuccess && (
          <div className="p-3 bg-gradient-to-r from-emerald-600 to-teal-500 text-white rounded-xl shadow-md flex items-center justify-between gap-2 animate-pop">
            <div className="flex items-center gap-2 min-w-0">
              <CheckCircle2 className="w-4.5 h-4.5 text-amber-200 shrink-0" />
              <div className="text-xs font-bold truncate">
                <span>Đã lưu: {orderSuccess.orderCode}</span>
                {orderSuccess.invoiceStatus === 'ISSUED' && (
                  <span className="ml-2 px-1.5 py-0.5 bg-emerald-500 text-white rounded text-[10px]">
                    Đã xuất HĐĐT
                  </span>
                )}
                {orderSuccess.invoiceStatus === 'DRAFT' && (
                  <span className="ml-2 px-1.5 py-0.5 bg-amber-300 text-slate-950 rounded text-[10px]">
                    HĐ Chờ ký
                  </span>
                )}
                {orderSuccess.invoiceStatus === 'FAILED' && (
                  <span className="ml-2 px-1.5 py-0.5 bg-rose-900 text-rose-100 rounded text-[10px]">
                    Lỗi HĐĐT: {orderSuccess.invoiceError || 'Thử lại ở mục Đơn Hàng'}
                  </span>
                )}
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {(orderSuccess.invoiceStatus === 'ISSUED' || orderSuccess.invoiceStatus === 'DRAFT') && (
                <a
                  href={`/api/orders/${orderSuccess.orderId}/invoice/pdf`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs font-black bg-white text-emerald-700 px-2 py-1 rounded flex items-center gap-1"
                >
                  <Printer className="w-3 h-3" /> In PDF
                </a>
              )}
              <button
                onClick={() => setOrderSuccess(null)}
                className="text-xs font-bold bg-white/20 px-2 py-1 rounded"
              >
                Đóng
              </button>
            </div>
          </div>
        )}

        {/* Short Header & Search Row */}
        <div className="bg-white p-2.5 sm:p-3.5 rounded-xl shadow-xs border border-slate-200 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 shrink-0">
            <h1 className="text-xs sm:text-sm font-black text-slate-800 tracking-tight">
              Sản Phẩm
            </h1>
            <span
              className="hidden md:inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-[10px] font-bold text-emerald-700"
              title="Cầm máy quét mã vạch bắn trực tiếp tại trang này mà không cần click vào ô tìm kiếm"
            >
              <Barcode className="w-3 h-3" />
              Súng quét: Sẵn sàng
            </span>
          </div>

          {/* Search Box + Camera Barcode Button */}
          <div className="flex items-center gap-1.5 flex-1 max-w-md">
            <div className="relative flex-1">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Tìm tên hoặc bắn mã vạch..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={handleSearchKeyDown}
                className="w-full pl-7 pr-7 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-emerald-400 font-medium"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  title="Xóa tìm kiếm"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => setIsCameraOpen(true)}
              className="px-2.5 py-1.5 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-lg shadow-xs flex items-center gap-1 shrink-0"
              title="Dùng Camera điện thoại quét mã vạch để thêm vào đơn"
            >
              <Camera className="w-3.5 h-3.5 text-emerald-400" />
              <span className="hidden sm:inline">Quét Cam</span>
            </button>
          </div>

          {!isStaff && (
            <button
              onClick={() => {
                setPendingNewSku('');
                setIsSidebarOpen(true);
              }}
              className="px-2.5 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs rounded-lg shadow-xs flex items-center gap-0.5 shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Thêm</span>
            </button>
          )}

          <button
            onClick={fetchProducts}
            className="p-1.5 text-slate-500 hover:text-emerald-600 bg-slate-100 rounded-lg transition-colors shrink-0"
            title="Tải lại"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>

        {/* Live Barcode Scan Notice Banner */}
        {scanNotice && (
          <div
            className={`px-3 py-2 rounded-xl border text-xs flex items-center justify-between gap-2 shadow-2xs ${
              scanNotice.type === 'found'
                ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                : 'bg-amber-50 border-amber-300 text-amber-950'
            }`}
          >
            {scanNotice.type === 'found' ? (
              <>
                <div className="flex items-center gap-2 min-w-0">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <div className="truncate">
                    <span className="font-black">Đã quét: {scanNotice.productName}</span>
                    <span className="ml-1.5 text-[11px] font-mono text-emerald-700">
                      ({scanNotice.code})
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {selectedItems[scanNotice.productId] && (
                    <div className="flex items-center gap-1 bg-white border border-emerald-200 rounded-lg px-1.5 py-0.5">
                      <button
                        type="button"
                        onClick={() => updateQuantity(scanNotice.productId, -1)}
                        className="p-0.5 hover:bg-slate-100 rounded text-emerald-700"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className="font-black text-xs px-1">
                        SL: {selectedItems[scanNotice.productId].quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => updateQuantity(scanNotice.productId, 1)}
                        className="p-0.5 hover:bg-slate-100 rounded text-emerald-700"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => setScanNotice(null)}
                    className="p-1 text-slate-400 hover:text-slate-700"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </>
            ) : (
              <>
                <div className="flex items-center gap-2 min-w-0">
                  <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                  <span className="font-bold truncate">
                    Mã vạch <b className="font-mono">{scanNotice.code}</b> chưa gắn cho sản phẩm nào
                  </span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {!isStaff && (
                    <button
                      type="button"
                      onClick={() => {
                        setPendingNewSku(scanNotice.code);
                        setIsSidebarOpen(true);
                        setScanNotice(null);
                      }}
                      className="px-2.5 py-1 bg-amber-400 hover:bg-amber-300 text-slate-950 font-black rounded-lg text-[11px] flex items-center gap-1"
                    >
                      <Plus className="w-3 h-3" />
                      <span>Thêm SP với mã này</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setScanNotice(null)}
                    className="p-1 text-slate-400 hover:text-slate-700"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </>
            )}
          </div>
        )}

        {/* ULTRA-COMPACT 1-LINE PRODUCT CARDS WITH COMFORTABLE PADDING */}
        {loading ? (
          <div className="bg-white p-8 rounded-xl border border-slate-200 text-center space-y-1">
            <RefreshCw className="w-5 h-5 text-slate-500 animate-spin mx-auto" />
            <p className="text-xs text-slate-500 font-medium">Đang tải...</p>
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="bg-white p-6 rounded-xl border border-slate-200 text-center space-y-2">
            <p className="text-xs font-bold text-slate-600">Không thấy sản phẩm</p>
            {!isStaff && (
              <button
                onClick={() => {
                  setPendingNewSku(
                    /^[A-Za-z0-9\-_.]{5,}$/.test(searchQuery.trim()) ? searchQuery.trim() : ''
                  );
                  setIsSidebarOpen(true);
                }}
                className="px-3 py-1.5 bg-amber-400 text-slate-950 font-bold text-xs rounded-lg inline-flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" /> Thêm Mới
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            {filteredProducts.map((p) => {
              const isSelected = !!selectedItems[p.id];
              const cartItem = selectedItems[p.id];

              return (
                <div
                  key={p.id}
                  onClick={() => toggleTickProduct(p)}
                  className={`px-3 py-3 sm:py-3.5 rounded-xl border transition-all cursor-pointer select-none flex items-center justify-between gap-2.5 ${
                    isSelected
                      ? 'bg-gradient-to-r from-emerald-50 to-teal-50 border-emerald-400 ring-1 ring-emerald-400 shadow-xs'
                      : 'bg-white border-slate-200 hover:border-slate-200'
                  }`}
                >
                  {/* Single Row: Checkbox + Icon + Name + Price with comfortable padding */}
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    <div className="shrink-0">
                      {isSelected ? (
                        <CheckSquare className="w-4.5 h-4.5 text-emerald-600 fill-rose-100" />
                      ) : (
                        <Square className="w-4.5 h-4.5 text-slate-300" />
                      )}
                    </div>

                    <ProductIcon name={p.name} className="w-4.5 h-4.5 shrink-0" />

                    <div className="min-w-0 flex-1 flex items-baseline gap-2 truncate">
                      <span
                        className={`font-bold text-xs sm:text-sm truncate ${
                          isSelected ? 'text-slate-900 font-black' : 'text-slate-800'
                        }`}
                      >
                        {p.name}
                      </span>

                      <span className="text-xs font-black text-emerald-600 shrink-0">
                        {p.sellingPrice > 0 ? formatVND(p.sellingPrice) : 'Chưa giá'}
                      </span>

                      {p.stockQuantity !== undefined && (
                        <span
                          className={`text-[10px] px-1.5 py-0.5 rounded font-bold shrink-0 ${
                            p.stockQuantity <= 0
                              ? 'bg-rose-100 text-emerald-700 font-extrabold'
                              : p.stockQuantity <= (p.minStockLevel || 5)
                              ? 'bg-amber-100 text-amber-700'
                              : 'bg-slate-100 text-slate-500'
                          }`}
                        >
                          {p.stockQuantity <= 0 ? 'Hết hàng' : `Còn ${p.stockQuantity}`}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Inline Stepper right next to name */}
                  {isSelected && (
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className="flex items-center gap-1 bg-white border border-slate-200 rounded-lg p-1 shrink-0 shadow-2xs"
                    >
                      <button
                        onClick={() => updateQuantity(p.id, -1)}
                        className="p-1 hover:bg-rose-100 rounded text-emerald-700 transition-colors"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="px-1.5 font-black text-xs text-slate-900 min-w-[14px] text-center">
                        {cartItem.quantity}
                      </span>
                      <button
                        onClick={() => updateQuantity(p.id, 1)}
                        className="p-1 hover:bg-rose-100 rounded text-emerald-700 transition-colors"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </main>

      {/* Floating Bottom Sticky Summary Bar */}
      <div className="fixed bottom-0 left-0 right-0 z-40 bg-[#0f172a] text-white border-t border-[#1e293b] shadow-2xl">
        <div className="max-w-5xl mx-auto px-3 py-2.5">
          <div className="flex items-center justify-between gap-2">
            {/* Short Summary */}
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="p-1.5 bg-slate-800 text-amber-300 rounded-lg shrink-0">
                <ShoppingBag className="w-4.5 h-4.5" />
              </div>

              <div className="min-w-0">
                <div className="text-[10px] text-slate-300 font-bold truncate">
                  {totalQuantity} món chọn
                </div>
                <div className="text-sm font-black text-white truncate">
                  {formatVND(totalSellingPrice)}
                </div>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex items-center gap-1.5 shrink-0 flex-wrap justify-end">
              <div className="flex items-center bg-[#1e293b] rounded-lg p-0.5 text-[11px] font-bold">
                <button
                  type="button"
                  onClick={() => setPaymentMethod('CASH')}
                  className={`px-2 py-1 rounded-md flex items-center gap-1 transition-colors ${
                    paymentMethod === 'CASH' ? 'bg-amber-400 text-slate-950 font-black' : 'text-slate-300'
                  }`}
                >
                  <Banknote className="w-3 h-3" /> TM
                </button>
                <button
                  type="button"
                  onClick={() => setPaymentMethod('TRANSFER')}
                  className={`px-2 py-1 rounded-md flex items-center gap-1 transition-colors ${
                    paymentMethod === 'TRANSFER' ? 'bg-amber-400 text-slate-950 font-black' : 'text-slate-300'
                  }`}
                >
                  <CreditCard className="w-3 h-3" /> CK
                </button>
              </div>

              <button
                type="button"
                onClick={() => {
                  if (!issueInvoice) {
                    setIssueInvoice(true);
                    setIsInvoiceModalOpen(true);
                  } else {
                    setIsInvoiceModalOpen(true);
                  }
                }}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1 border transition-colors ${
                  issueInvoice
                    ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                    : 'bg-[#1e293b] border-transparent text-slate-300 hover:text-white'
                }`}
                title="Bật/sửa thông tin xuất hóa đơn điện tử"
              >
                <FileText className="w-3.5 h-3.5" />
                <span>
                  {issueInvoice
                    ? buyerForm.buyerType === 'BUSINESS'
                      ? buyerForm.buyerTaxCode || 'HĐ Công ty'
                      : 'HĐĐT: Bật'
                    : 'HĐĐT'}
                </span>
              </button>

              {issueInvoice && (
                <button
                  type="button"
                  onClick={() => setIssueInvoice(false)}
                  className="px-2 py-1.5 text-[11px] text-slate-400 hover:text-white bg-[#1e293b] rounded-lg font-bold"
                  title="Tắt xuất HĐĐT"
                >
                  Tắt HĐ
                </button>
              )}

              {totalQuantity > 0 && (
                <button
                  onClick={clearSelection}
                  className="px-2.5 py-1.5 text-xs text-slate-300 hover:text-white bg-[#1e293b] rounded-lg font-bold"
                >
                  Xóa
                </button>
              )}

              <button
                onClick={handleCheckoutOrder}
                disabled={totalQuantity === 0 || submitting}
                className="px-4 py-2 bg-gradient-to-r from-emerald-500 to-teal-400 text-slate-950 font-black text-xs rounded-lg shadow-sm flex items-center gap-1 active:scale-95 disabled:opacity-50"
              >
                {submitting ? (
                  <RefreshCw className="w-3.5 h-3.5 animate-spin text-slate-950" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5 text-slate-950 fill-slate-950" />
                )}
                <span>Chốt Đơn</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      <ProductSidebar
        isOpen={isSidebarOpen}
        onClose={() => {
          setIsSidebarOpen(false);
          setPendingNewSku('');
        }}
        products={products}
        onProductAdded={fetchProducts}
        initialSku={pendingNewSku}
      />

      <BarcodeScannerModal
        isOpen={isCameraOpen}
        onClose={() => setIsCameraOpen(false)}
        title="Quét Mã Vạch Thêm Vào Đơn"
        defaultContinuous={true}
        allowContinuousToggle={true}
        onDetected={(code) => handleBarcodeDetected(code)}
      />

      <InvoiceModal
        isOpen={isInvoiceModalOpen}
        onClose={() => setIsInvoiceModalOpen(false)}
        value={buyerForm}
        onSave={(val) => {
          setBuyerForm(val);
          setIssueInvoice(true);
          setIsInvoiceModalOpen(false);
        }}
        submitLabel="Áp dụng cho đơn này"
      />
    </div>
  );
}
