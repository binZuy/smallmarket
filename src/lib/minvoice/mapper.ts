import { vnDateKey } from '../time';
import { normalizeVatRate } from './tax';

export interface MInvoiceItemSource {
  id: string;
  productId: string | null;
  productName: string;
  unit: string;
  vatRate: string;
  quantity: number;
  unitPriceBeforeVat: number;
  lineBeforeVat: number;
  outputVat: number;
  sellingPrice: number;
  sku?: string | null;
}

export interface MInvoiceOrderSource {
  id: string;
  orderCode: string;
  paymentMethod: 'CASH' | 'TRANSFER' | 'CASH_AND_TRANSFER';
  totalBeforeVat: number;
  totalOutputVat: number;
  totalSellingPrice: number;
  createdAt: Date;
  items: MInvoiceItemSource[];
}

export interface MInvoiceRecordSource {
  keyApi: string;
  invoiceSeries?: string | null;
  buyerType: 'RETAIL' | 'BUSINESS';
  buyerDisplayName?: string | null;
  buyerLegalName?: string | null;
  buyerTaxCode?: string | null;
  buyerAddress?: string | null;
  buyerEmail?: string | null;
  buyerPhone?: string | null;
  buyerCitizenId?: string | null;
}

export function resolveInvoiceSeries(date: Date = new Date()): string {
  const configured = (process.env.MINVOICE_INVOICE_SERIES || '1C{YY}TMP').trim();
  const yy = vnDateKey(date).slice(2, 4);
  return configured.includes('{YY}') ? configured.replace('{YY}', yy) : configured;
}

export function mapPaymentMethodName(method: MInvoiceOrderSource['paymentMethod']): string {
  switch (method) {
    case 'CASH':
      return 'TM';
    case 'TRANSFER':
      return 'CK';
    case 'CASH_AND_TRANSFER':
    default:
      return 'TM/CK';
  }
}

function toMInvoiceTaxCode(vatRate: string): string {
  const normalized = normalizeVatRate(vatRate);
  if (normalized === 'KCT') return '-1';
  return normalized;
}

export interface MInvoiceSavePayload {
  editmode: 1 | 2 | 3;
  data: Array<Record<string, unknown>>;
}

export function buildMInvoiceSavePayload(
  order: MInvoiceOrderSource,
  invoice: MInvoiceRecordSource
): MInvoiceSavePayload {
  const issuedDate = vnDateKey(order.createdAt);
  const series = invoice.invoiceSeries || resolveInvoiceSeries(order.createdAt);

  const detailRows = order.items.map((item, idx) => {
    const lineBeforeVat =
      item.lineBeforeVat > 0 ? Math.round(item.lineBeforeVat) : Math.round(item.sellingPrice * item.quantity);
    const vatAmount = Math.round(item.outputVat || 0);
    const totalAmount = lineBeforeVat + vatAmount;
    const unitPrice =
      item.unitPriceBeforeVat > 0
        ? item.unitPriceBeforeVat
        : Number((lineBeforeVat / Math.max(1, item.quantity)).toFixed(2));

    return {
      tchat: 1,
      stt_rec0: String(idx + 1).padStart(4, '0'),
      inv_itemCode: item.sku || (item.productId ? `SP-${item.productId.slice(-6).toUpperCase()}` : `SP-${idx + 1}`),
      inv_itemName: item.productName,
      inv_unitCode: item.unit || 'cái',
      inv_quantity: item.quantity,
      inv_unitPrice: unitPrice,
      inv_discountPercentage: 0,
      inv_discountAmount: 0,
      inv_TotalAmountWithoutVat: lineBeforeVat,
      ma_thue: toMInvoiceTaxCode(item.vatRate),
      inv_vatAmount: vatAmount,
      inv_TotalAmount: totalAmount,
    };
  });

  const totalBeforeVat =
    order.totalBeforeVat > 0
      ? Math.round(order.totalBeforeVat)
      : detailRows.reduce((sum, r) => sum + r.inv_TotalAmountWithoutVat, 0);
  const totalVat = detailRows.reduce((sum, r) => sum + r.inv_vatAmount, 0);
  const totalAmount = totalBeforeVat + totalVat;

  const isBusiness = invoice.buyerType === 'BUSINESS';
  const buyerDisplayName =
    invoice.buyerDisplayName?.trim() ||
    (isBusiness ? '' : 'Khách lẻ không lấy hóa đơn');

  return {
    editmode: 1,
    data: [
      {
        key_api: invoice.keyApi || order.orderCode,
        inv_invoiceSeries: series,
        inv_invoiceIssuedDate: issuedDate,
        inv_currencyCode: 'VND',
        inv_exchangeRate: 1,
        inv_paymentMethodName: mapPaymentMethodName(order.paymentMethod),
        inv_buyerDisplayName: buyerDisplayName,
        inv_buyerLegalName: isBusiness ? invoice.buyerLegalName?.trim() || '' : '',
        inv_buyerTaxCode: isBusiness ? invoice.buyerTaxCode?.trim() || '' : '',
        inv_buyerAddressLine: invoice.buyerAddress?.trim() || '',
        inv_buyerEmail: invoice.buyerEmail?.trim() || '',
        inv_buyerPhoneNumber: invoice.buyerPhone?.trim() || '',
        inv_citizenId: invoice.buyerCitizenId?.trim() || '',
        inv_TotalAmountWithoutVat: totalBeforeVat,
        inv_discountAmount: 0,
        inv_vatAmount: totalVat,
        inv_TotalAmount: totalAmount,
        details: [{ data: detailRows }],
      },
    ],
  };
}
