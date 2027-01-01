'use client';

import { useEffect, useRef } from 'react';

interface UseBarcodeScannerOptions {
  /** Bật/tắt lắng nghe toàn trang (tắt khi đang mở popup/modal nhập liệu) */
  enabled?: boolean;
  /** Độ dài tối thiểu của chuỗi mã vạch (mặc định: 4 ký tự) */
  minLength?: number;
  /** Khoảng cách tối đa giữa 2 ký tự liên tiếp từ súng quét HID (ms) */
  maxIntervalMs?: number;
  /** Hàm xử lý khi nhận diện xong 1 mã vạch */
  onScan: (barcode: string) => void;
}

/**
 * Lắng nghe súng quét mã vạch / đầu đọc POS (chế độ HID Keyboard Wedge) trên toàn trang.
 * Người bán không cần click chuột vào ô tìm kiếm — chỉ cần bóp cò súng quét.
 */
export function useBarcodeScanner({
  enabled = true,
  minLength = 4,
  maxIntervalMs = 85,
  onScan,
}: UseBarcodeScannerOptions) {
  const onScanRef = useRef(onScan);
  onScanRef.current = onScan;

  const bufferRef = useRef('');
  const firstKeyTimeRef = useRef(0);
  const lastKeyTimeRef = useRef(0);

  useEffect(() => {
    if (!enabled) {
      bufferRef.current = '';
      return;
    }

    const isEditableTarget = (target: EventTarget | null): boolean => {
      const el = target as HTMLElement | null;
      if (!el) return false;
      const tag = el.tagName;
      return (
        tag === 'INPUT' ||
        tag === 'TEXTAREA' ||
        tag === 'SELECT' ||
        Boolean(el.isContentEditable)
      );
    };

    const resolveScannerChar = (e: KeyboardEvent): string | null => {
      // Bảo vệ trường hợp máy Windows vô tình bật bộ gõ "VIE" mặc định của Windows
      // (biến phím số 1-0 hàng trên thành ă, â, ê, ô, dấu thanh, đ): ưu tiên lấy mã phím vật lý Digit0-9
      if (!e.shiftKey && /^Digit[0-9]$/.test(e.code)) {
        return e.code.slice(5);
      }
      if (/^Numpad[0-9]$/.test(e.code)) {
        return e.code.slice(6);
      }
      if (e.key.length === 1) {
        return e.key;
      }
      return null;
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      // Nếu người dùng đang gõ trong input / textarea / select thì để ô đó tự xử lý
      if (isEditableTarget(e.target)) return;
      if (e.ctrlKey || e.altKey || e.metaKey) return;

      const now = performance.now();
      const elapsed = now - lastKeyTimeRef.current;

      // Súng quét kết thúc bằng phím Enter hoặc Tab (cho phép trễ tới 300ms với súng Bluetooth / 2.4G)
      if (e.key === 'Enter' || e.key === 'Tab') {
        const code = bufferRef.current.trim();
        const totalDuration = now - firstKeyTimeRef.current;
        bufferRef.current = '';
        firstKeyTimeRef.current = 0;
        lastKeyTimeRef.current = 0;

        const avgPerChar = code.length > 1 ? totalDuration / code.length : elapsed;
        if (code.length >= minLength && elapsed <= 300 && avgPerChar <= maxIntervalMs) {
          e.preventDefault();
          e.stopPropagation();
          onScanRef.current(code);
        }
        return;
      }

      const ch = resolveScannerChar(e);
      if (ch !== null) {
        if (elapsed > maxIntervalMs || bufferRef.current.length === 0) {
          // Quá chậm -> người gõ phím tay hoặc bắt đầu một lần quét mới
          bufferRef.current = ch;
          firstKeyTimeRef.current = now;
        } else {
          bufferRef.current += ch;
        }
        lastKeyTimeRef.current = now;
      } else if (e.key !== 'Shift') {
        // Phím điều hướng khác -> reset
        bufferRef.current = '';
        firstKeyTimeRef.current = 0;
      }
    };

    // Hỗ trợ thêm một số máy POS Android (Sunmi / iMin) đặt đầu đọc ở chế độ Paste/Clipboard
    const handlePaste = (e: ClipboardEvent) => {
      if (isEditableTarget(e.target)) return;
      const pasted = e.clipboardData?.getData('text')?.trim() || '';
      if (pasted.length >= minLength && /^[A-Za-z0-9\-_.]+$/.test(pasted)) {
        e.preventDefault();
        onScanRef.current(pasted);
      }
    };

    window.addEventListener('keydown', handleKeyDown, true);
    window.addEventListener('paste', handlePaste, true);
    return () => {
      window.removeEventListener('keydown', handleKeyDown, true);
      window.removeEventListener('paste', handlePaste, true);
    };
  }, [enabled, minLength, maxIntervalMs]);
}
