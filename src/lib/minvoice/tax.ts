export type VatRateCode = '0' | '5' | '8' | '10' | 'KCT';
export type TaxMode = 'INCLUSIVE' | 'EXCLUSIVE';

export const VALID_VAT_RATES: readonly VatRateCode[] = ['10', '8', '5', '0', 'KCT'];

export function normalizeVatRate(raw?: string | null): VatRateCode {
  const value = (raw || '').trim().toUpperCase();
  if (value === '0' || value === '5' || value === '8' || value === '10' || value === 'KCT') {
    return value;
  }
  const fallback = (process.env.MINVOICE_DEFAULT_VAT_RATE || '10').trim().toUpperCase();
  if (fallback === '0' || fallback === '5' || fallback === '8' || fallback === '10' || fallback === 'KCT') {
    return fallback;
  }
  return '10';
}

export function vatRateToDecimal(vatRate: string): number {
  switch (vatRate.trim().toUpperCase()) {
    case '10':
      return 0.1;
    case '8':
      return 0.08;
    case '5':
      return 0.05;
    case '0':
    case 'KCT':
    default:
      return 0;
  }
}

export interface LineTaxInput {
  sellingPrice: number;
  costPrice: number;
  quantity: number;
  vatRate: string;
  taxMode: TaxMode;
  hasInputInvoice?: boolean;
  costIncludesVat?: boolean;
}

export interface LineTaxBreakdown {
  vatRate: VatRateCode;
  unitPriceBeforeVat: number;
  lineBeforeVat: number;
  outputVat: number;
  lineTotal: number;
  costBeforeVat: number;
  inputVat: number;
  realProfit: number;
}

/**
 * Tách thuế GTGT chuẩn kế toán Việt Nam (không lệch 1đ làm tròn):
 * - INCLUSIVE: giá bán đã gồm VAT -> tách ngược tiền trước thuế & VAT đầu ra = lineTotal - lineBeforeVat
 * - EXCLUSIVE: giá bán chưa gồm VAT -> cộng thêm VAT đầu ra
 */
export function calculateLineTax(input: LineTaxInput): LineTaxBreakdown {
  const vatRate = normalizeVatRate(input.vatRate);
  const rate = vatRateToDecimal(vatRate);
  const qty = Math.max(1, Math.round(input.quantity));
  const rawSellingTotal = Math.round(input.sellingPrice * qty);

  let lineBeforeVat = rawSellingTotal;
  let outputVat = 0;
  let lineTotal = rawSellingTotal;

  if (input.taxMode === 'INCLUSIVE') {
    lineBeforeVat = rate > 0 ? Math.round(rawSellingTotal / (1 + rate)) : rawSellingTotal;
    outputVat = rawSellingTotal - lineBeforeVat;
    lineTotal = rawSellingTotal;
  } else {
    lineBeforeVat = rawSellingTotal;
    outputVat = rate > 0 ? Math.round(rawSellingTotal * rate) : 0;
    lineTotal = lineBeforeVat + outputVat;
  }

  const unitPriceBeforeVat = Number((lineBeforeVat / qty).toFixed(2));

  // Tính VAT đầu vào được khấu trừ và giá vốn thực trước thuế
  const rawCostTotal = Math.round(input.costPrice * qty);
  const hasInputInvoice = input.hasInputInvoice !== false;
  const costIncludesVat = input.costIncludesVat !== false;

  let costBeforeVat = rawCostTotal;
  let inputVat = 0;

  if (hasInputInvoice && rate > 0) {
    if (costIncludesVat) {
      costBeforeVat = Math.round(rawCostTotal / (1 + rate));
      inputVat = rawCostTotal - costBeforeVat;
    } else {
      costBeforeVat = rawCostTotal;
      inputVat = Math.round(rawCostTotal * rate);
    }
  }

  return {
    vatRate,
    unitPriceBeforeVat,
    lineBeforeVat,
    outputVat,
    lineTotal,
    costBeforeVat,
    inputVat,
    realProfit: lineBeforeVat - costBeforeVat,
  };
}
