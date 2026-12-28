import { NextResponse } from 'next/server';
import { issueInvoiceForOrder, syncInvoiceFromMInvoice } from '@/lib/minvoice/service';

export const preferredRegion = 'sin1';
export const runtime = 'nodejs';

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await request.json().catch(() => ({}));
    const invoice = await issueInvoiceForOrder(id, body?.buyer);
    const status = invoice.status === 'FAILED' ? 502 : 200;
    return NextResponse.json(invoice, { status });
  } catch (error: any) {
    return NextResponse.json(
      { error: error?.message || 'Không thể phát hành hóa đơn điện tử' },
      { status: 400 }
    );
  }
}

export async function PATCH(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const invoice = await syncInvoiceFromMInvoice(id);
    return NextResponse.json(invoice);
  } catch (error: any) {
    return NextResponse.json(
      { error: error?.message || 'Không thể đồng bộ trạng thái hóa đơn' },
      { status: 400 }
    );
  }
}
