import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { downloadInvoicePdf, isMInvoiceConfigured } from '@/lib/minvoice/client';

export const preferredRegion = 'sin1';
export const runtime = 'nodejs';

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const invoice = await prisma.orderInvoice.findUnique({
      where: { orderId: id },
      include: { order: { select: { orderCode: true } } },
    });

    if (!invoice) {
      return NextResponse.json({ error: 'Đơn hàng chưa có hóa đơn điện tử' }, { status: 404 });
    }
    if (!isMInvoiceConfigured()) {
      return NextResponse.json(
        { error: 'Chưa cấu hình kết nối M-Invoice trong .env' },
        { status: 503 }
      );
    }

    const { buffer, contentType } = await downloadInvoicePdf({
      id: invoice.minvoiceId,
      keyApi: invoice.keyApi,
    });

    const filename = `${invoice.order.orderCode}-${invoice.invoiceNumber || 'draft'}.pdf`;
    return new NextResponse(buffer, {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'Content-Disposition': `inline; filename="${filename}"`,
        'Cache-Control': 'no-store',
      },
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error?.message || 'Không tải được file PDF hóa đơn' },
      { status: 502 }
    );
  }
}
