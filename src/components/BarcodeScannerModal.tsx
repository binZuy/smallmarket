'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { Camera, RefreshCw, Repeat, X, AlertCircle, CheckCircle2 } from 'lucide-react';

export interface ScanFeedback {
  type: 'success' | 'warning';
  message: string;
}

interface BarcodeScannerModalProps {
  isOpen: boolean;
  onClose: () => void;
  /** Callback khi quét được mã. Có thể trả về thông báo hiển thị ngay trên khung camera (hữu ích khi quét liên tục). */
  onDetected: (code: string) => ScanFeedback | void;
  title?: string;
  /** Cho phép giữ camera mở để quét liên tiếp nhiều sản phẩm vào giỏ hàng */
  defaultContinuous?: boolean;
  allowContinuousToggle?: boolean;
}

export default function BarcodeScannerModal({
  isOpen,
  onClose,
  onDetected,
  title = 'Quét Mã Vạch Bằng Camera',
  defaultContinuous = false,
  allowContinuousToggle = false,
}: BarcodeScannerModalProps) {
  const reactId = useId().replace(/:/g, '');
  const readerId = `sm-barcode-reader-${reactId}`;

  const [continuous, setContinuous] = useState(defaultContinuous);
  const [starting, setStarting] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<ScanFeedback | null>(null);

  const continuousRef = useRef(continuous);
  continuousRef.current = continuous;

  const onDetectedRef = useRef(onDetected);
  onDetectedRef.current = onDetected;

  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const lastScanRef = useRef<{ code: string; time: number }>({ code: '', time: 0 });

  useEffect(() => {
    setContinuous(defaultContinuous);
  }, [defaultContinuous, isOpen]);

  useEffect(() => {
    if (!isOpen) {
      setFeedback(null);
      setCameraError(null);
      return;
    }

    let cancelled = false;
    let html5QrCode: any = null;

    const startScanner = async () => {
      try {
        setStarting(true);
        setCameraError(null);

        const { Html5Qrcode, Html5QrcodeSupportedFormats } = await import('html5-qrcode');
        if (cancelled) return;

        // Đảm bảo DOM container đã render
        const el = document.getElementById(readerId);
        if (!el) return;

        html5QrCode = new Html5Qrcode(readerId, {
          formatsToSupport: [
            Html5QrcodeSupportedFormats.EAN_13,
            Html5QrcodeSupportedFormats.EAN_8,
            Html5QrcodeSupportedFormats.UPC_A,
            Html5QrcodeSupportedFormats.UPC_E,
            Html5QrcodeSupportedFormats.CODE_128,
            Html5QrcodeSupportedFormats.CODE_39,
            Html5QrcodeSupportedFormats.CODE_93,
            Html5QrcodeSupportedFormats.ITF,
            Html5QrcodeSupportedFormats.QR_CODE,
          ],
          useBarCodeDetectorIfSupported: true,
          verbose: false,
        });

        const config = {
          fps: 12,
          qrbox: (viewfinderWidth: number, viewfinderHeight: number) => {
            const width = Math.min(280, Math.max(180, Math.floor(viewfinderWidth * 0.82)));
            const height = Math.min(150, Math.max(100, Math.floor(viewfinderHeight * 0.45)));
            return { width, height };
          },
        };

        const handleDecoded = (decodedText: string) => {
          if (cancelled) return;
          const code = decodedText.trim();
          if (!code) return;

          const now = Date.now();
          // Chống trùng khi giữ camera trên cùng 1 mã vạch trong 1.5 giây
          if (
            lastScanRef.current.code === code &&
            now - lastScanRef.current.time < 1500
          ) {
            return;
          }
          lastScanRef.current = { code, time: now };

          const result = onDetectedRef.current(code);
          if (result) {
            setFeedback(result);
          } else {
            setFeedback({ type: 'success', message: `Đã nhận mã: ${code}` });
          }

          if (!continuousRef.current) {
            onCloseRef.current();
          }
        };

        try {
          // Ưu tiên camera sau của điện thoại / máy POS cầm tay
          await html5QrCode.start(
            { facingMode: 'environment' },
            config,
            handleDecoded,
            () => {}
          );
        } catch {
          // Dự phòng webcam laptop / camera trước nếu thiết bị không có camera sau
          const cameras = await Html5Qrcode.getCameras();
          if (!cameras || cameras.length === 0) {
            throw new Error('Không tìm thấy camera trên thiết bị này.');
          }
          await html5QrCode.start(
            cameras[cameras.length - 1].id,
            config,
            handleDecoded,
            () => {}
          );
        }
      } catch (err: any) {
        if (!cancelled) {
          const msg = String(err?.message || err || '');
          if (msg.toLowerCase().includes('permission') || msg.toLowerCase().includes('notallowed')) {
            setCameraError('Trình duyệt chưa được cấp quyền Camera. Vui lòng bấm cho phép truy cập Camera trên thanh địa chỉ.');
          } else {
            setCameraError(
              msg || 'Không mở được Camera. Hãy đảm bảo bạn truy cập qua HTTPS (hoặc localhost) và đã cấp quyền Camera.'
            );
          }
        }
      } finally {
        if (!cancelled) {
          setStarting(false);
        }
      }
    };

    startScanner();

    return () => {
      cancelled = true;
      lastScanRef.current = { code: '', time: 0 };
      if (html5QrCode) {
        Promise.resolve()
          .then(async () => {
            if (html5QrCode.isScanning) {
              await html5QrCode.stop();
            }
            html5QrCode.clear();
          })
          .catch(() => {});
      }
    };
  }, [isOpen, readerId]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-3">
      <div className="w-full max-w-sm bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden">
        {/* Header */}
        <div className="px-4 py-3 bg-[#0f172a] text-white flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Camera className="w-4 h-4 text-emerald-400" />
            <h3 className="text-xs sm:text-sm font-black">{title}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Camera Viewport */}
        <div className="p-3 space-y-2.5">
          <div className="relative w-full min-h-[230px] bg-slate-950 rounded-xl overflow-hidden flex items-center justify-center">
            <div id={readerId} className="w-full" />

            {starting && (
              <div className="absolute inset-0 bg-slate-950/80 flex flex-col items-center justify-center gap-2 text-white text-xs font-semibold">
                <RefreshCw className="w-5 h-5 text-emerald-400 animate-spin" />
                <span>Đang khởi động camera...</span>
              </div>
            )}

            {cameraError && (
              <div className="absolute inset-0 bg-slate-950/95 p-4 flex flex-col items-center justify-center text-center gap-2">
                <AlertCircle className="w-6 h-6 text-amber-400" />
                <p className="text-xs font-semibold text-slate-200 leading-relaxed">
                  {cameraError}
                </p>
              </div>
            )}
          </div>

          {/* Live Scan Feedback */}
          {feedback && (
            <div
              className={`px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-2 border ${
                feedback.type === 'success'
                  ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                  : 'bg-amber-50 border-amber-300 text-amber-900'
              }`}
            >
              {feedback.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
              )}
              <span className="truncate">{feedback.message}</span>
            </div>
          )}

          <p className="text-[11px] text-slate-500 font-medium text-center">
            Đưa mã vạch (EAN-13, Code-128, QR...) vào giữa khung ngắm để tự động nhận diện.
          </p>

          {/* Footer Controls */}
          <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-100">
            {allowContinuousToggle ? (
              <button
                type="button"
                onClick={() => setContinuous((prev) => !prev)}
                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold flex items-center gap-1.5 border transition-colors ${
                  continuous
                    ? 'bg-emerald-50 border-emerald-400 text-emerald-700'
                    : 'bg-slate-100 border-slate-200 text-slate-600'
                }`}
              >
                <Repeat className="w-3.5 h-3.5" />
                <span>{continuous ? 'Quét liên tục: Bật' : 'Quét 1 món rồi đóng'}</span>
              </button>
            ) : (
              <span className="text-[11px] text-slate-400 font-semibold">Tự điền khi thấy mã</span>
            )}

            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-1.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-black rounded-lg"
            >
              Xong
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
