import { NextResponse } from 'next/server';

export const preferredRegion = 'sin1';
export const runtime = 'nodejs';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const mst = (searchParams.get('mst') || '').trim();

  if (!/^\d{10}(-\d{3})?$/.test(mst)) {
    return NextResponse.json(
      { error: 'Mã số thuế không hợp lệ (cần 10 hoặc 13 chữ số)' },
      { status: 400 }
    );
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    const res = await fetch(`https://api.vietqr.io/v2/business/${encodeURIComponent(mst)}`, {
      signal: controller.signal,
      cache: 'no-store',
    });
    clearTimeout(timer);

    const payload = await res.json().catch(() => null);
    if (!res.ok || payload?.code !== '00' || !payload?.data) {
      return NextResponse.json(
        { error: payload?.desc || 'Không tìm thấy thông tin doanh nghiệp theo MST này' },
        { status: 404 }
      );
    }

    return NextResponse.json({
      taxCode: payload.data.id || mst,
      legalName: payload.data.name || '',
      address: payload.data.address || '',
    });
  } catch {
    return NextResponse.json(
      { error: 'Không kết nối được dịch vụ tra cứu MST, vui lòng tự nhập thông tin' },
      { status: 502 }
    );
  }
}
