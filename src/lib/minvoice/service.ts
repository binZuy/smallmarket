import { prisma } from '@/lib/prisma';
import {
  getInvoiceInfo,
  getMInvoiceConfig,
  isMInvoiceConfigured,
  saveOrSignInvoice,
} from './client';
import { buildMInvoiceSavePayload, resolveInvoiceSeries } from './mapper';

export interface BuyerInvoiceInput {
  buyerType?: 'RETAIL' | 'BUSINESS';
  buyerDisplayName?: string | null;
  buyerLegalName?: string | null;
  buyerTaxCode?: string | null;
  buyerAddress?: string | null;
  buyerEmail?: string | null;
  buyerPhone?: string | null;
  buyerCitizenId?: string | null;
}

/**
 * Đẩy hoặc thử lại phát hành hóa đơn điện tử cho một đơn hàng lên M-Invoice.
 * Được tách hoàn toàn khỏi transaction tạo Order để lỗi mạng không làm mất đơn bán hàng.
 */
export async function issueInvoiceForOrder(orderId: string, buyerInput?: BuyerInvoiceInput) {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: {
      items: {
        include: {
          product: {
            select: { sku: true },
          },
        },
      },
      invoice: true,
    },
  });

  if (!order) {
    throw new Error('Không tìm thấy đơn hàng');
  }

  if (order.invoice?.status === 'ISSUED') {
    return order.invoice;
  }

  const buyerType = buyerInput?.buyerType || order.invoice?.buyerType || 'RETAIL';
  if (buyerType === 'BUSINESS') {
    const legalName = (buyerInput?.buyerLegalName ?? order.invoice?.buyerLegalName ?? '').trim();
    const taxCode = (buyerInput?.buyerTaxCode ?? order.invoice?.buyerTaxCode ?? '').trim();
    if (!legalName || !taxCode) {
      throw new Error('Hóa đơn công ty bắt buộc phải có Tên đơn vị và Mã số thuế');
    }
  }

  const series = order.invoice?.invoiceSeries || resolveInvoiceSeries(order.createdAt);

  const invoiceRecord = await prisma.orderInvoice.upsert({
    where: { orderId: order.id },
    create: {
      orderId: order.id,
      keyApi: order.orderCode,
      status: 'PENDING',
      invoiceSeries: series,
      buyerType,
      buyerDisplayName: buyerInput?.buyerDisplayName?.trim() || 'Khách lẻ không lấy hóa đơn',
      buyerLegalName: buyerInput?.buyerLegalName?.trim() || null,
      buyerTaxCode: buyerInput?.buyerTaxCode?.trim() || null,
      buyerAddress: buyerInput?.buyerAddress?.trim() || null,
      buyerEmail: buyerInput?.buyerEmail?.trim() || null,
      buyerPhone: buyerInput?.buyerPhone?.trim() || null,
      buyerCitizenId: buyerInput?.buyerCitizenId?.trim() || null,
      totalBeforeVat: order.totalBeforeVat || order.totalSellingPrice,
      totalVat: order.totalOutputVat || 0,
      totalAmount: order.totalSellingPrice,
    },
    update: {
      ...(buyerInput && {
        buyerType,
        buyerDisplayName:
          buyerInput.buyerDisplayName?.trim() || order.invoice?.buyerDisplayName || 'Khách lẻ không lấy hóa đơn',
        buyerLegalName: buyerInput.buyerLegalName?.trim() || null,
        buyerTaxCode: buyerInput.buyerTaxCode?.trim() || null,
        buyerAddress: buyerInput.buyerAddress?.trim() || null,
        buyerEmail: buyerInput.buyerEmail?.trim() || null,
        buyerPhone: buyerInput.buyerPhone?.trim() || null,
        buyerCitizenId: buyerInput.buyerCitizenId?.trim() || null,
      }),
      lastError: null,
    },
  });

  if (!isMInvoiceConfigured()) {
    return prisma.orderInvoice.update({
      where: { id: invoiceRecord.id },
      data: {
        status: 'FAILED',
        retryCount: { increment: 1 },
        lastError: 'Chưa bật kết nối M-Invoice (kiểm tra MINVOICE_ENABLED và tài khoản API trong .env)',
      },
    });
  }

  const cfg = getMInvoiceConfig();
  const payload = buildMInvoiceSavePayload(
    {
      id: order.id,
      orderCode: order.orderCode,
      paymentMethod: order.paymentMethod,
      totalBeforeVat: order.totalBeforeVat,
      totalOutputVat: order.totalOutputVat,
      totalSellingPrice: order.totalSellingPrice,
      createdAt: order.createdAt,
      items: order.items.map((item) => ({
        id: item.id,
        productId: item.productId,
        productName: item.productName,
        unit: item.unit,
        vatRate: item.vatRate,
        quantity: item.quantity,
        unitPriceBeforeVat: item.unitPriceBeforeVat,
        lineBeforeVat: item.lineBeforeVat,
        outputVat: item.outputVat,
        sellingPrice: item.sellingPrice,
        sku: item.product?.sku ?? null,
      })),
    },
    invoiceRecord
  );

  try {
    const result = await saveOrSignInvoice(payload, cfg.autoSign);
    const isIssued = cfg.autoSign || Boolean(result.taxAuthorityCode);

    return prisma.orderInvoice.update({
      where: { id: invoiceRecord.id },
      data: {
        status: isIssued ? 'ISSUED' : 'DRAFT',
        minvoiceId: result.minvoiceId || invoiceRecord.minvoiceId,
        invoiceSeries: result.invoiceSeries || series,
        invoiceNumber: result.invoiceNumber || invoiceRecord.invoiceNumber,
        taxAuthorityCode: result.taxAuthorityCode || invoiceRecord.taxAuthorityCode,
        lookupCode: result.lookupCode || invoiceRecord.lookupCode,
        issuedAt: isIssued ? new Date() : null,
        lastError: null,
        rawResponse: result.raw ?? undefined,
      },
    });
  } catch (err: any) {
    return prisma.orderInvoice.update({
      where: { id: invoiceRecord.id },
      data: {
        status: 'FAILED',
        retryCount: { increment: 1 },
        lastError: err?.message || 'Lỗi kết nối M-Invoice',
      },
    });
  }
}

/**
 * Đồng bộ lại trạng thái, số hóa đơn và mã CQT từ M-Invoice (dùng cho hóa đơn Chờ ký sau khi kế toán ký USB Token).
 */
export async function syncInvoiceFromMInvoice(orderId: string) {
  const invoice = await prisma.orderInvoice.findUnique({ where: { orderId } });
  if (!invoice) {
    throw new Error('Đơn hàng chưa có bản ghi hóa đơn điện tử');
  }
  if (!isMInvoiceConfigured()) {
    throw new Error('Chưa cấu hình kết nối M-Invoice trong .env');
  }

  const info = await getInvoiceInfo({
    id: invoice.minvoiceId,
    keyApi: invoice.keyApi,
  });

  const isIssued = Boolean(info.taxAuthorityCode || info.invoiceNumber);

  return prisma.orderInvoice.update({
    where: { id: invoice.id },
    data: {
      minvoiceId: info.minvoiceId || invoice.minvoiceId,
      invoiceSeries: info.invoiceSeries || invoice.invoiceSeries,
      invoiceNumber: info.invoiceNumber || invoice.invoiceNumber,
      taxAuthorityCode: info.taxAuthorityCode || invoice.taxAuthorityCode,
      lookupCode: info.lookupCode || invoice.lookupCode,
      status: isIssued ? 'ISSUED' : invoice.status,
      issuedAt: isIssued ? invoice.issuedAt || new Date() : invoice.issuedAt,
      lastError: null,
      rawResponse: info.raw ?? undefined,
    },
  });
}
