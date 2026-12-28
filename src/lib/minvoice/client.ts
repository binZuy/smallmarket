import type { MInvoiceSavePayload } from './mapper';

export interface MInvoiceConfig {
  enabled: boolean;
  baseUrl: string;
  taxCode: string;
  username: string;
  password: string;
  maDvcs: string;
  autoSign: boolean;
}

export function getMInvoiceConfig(): MInvoiceConfig {
  return {
    enabled: process.env.MINVOICE_ENABLED === 'true',
    baseUrl: (process.env.MINVOICE_BASE_URL || '').replace(/\/+$/, ''),
    taxCode: (process.env.MINVOICE_TAX_CODE || '').trim(),
    username: (process.env.MINVOICE_USERNAME || '').trim(),
    password: process.env.MINVOICE_PASSWORD || '',
    maDvcs: (process.env.MINVOICE_MA_DVCS || 'VP').trim(),
    autoSign: process.env.MINVOICE_AUTO_SIGN === 'true',
  };
}

export function isMInvoiceConfigured(): boolean {
  const cfg = getMInvoiceConfig();
  return Boolean(cfg.enabled && cfg.baseUrl && cfg.taxCode && cfg.username && cfg.password);
}

// Cache bearer token trong bộ nhớ tiến trình server để hạn chế gọi Login liên tục
let cachedToken: { token: string; baseUrl: string; username: string; expiresAt: number } | null = null;
const TOKEN_TTL_MS = 45 * 60 * 1000;
const REQUEST_TIMEOUT_MS = 20000;

async function fetchWithTimeout(url: string, init: RequestInit): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    return await fetch(url, { ...init, signal: controller.signal, cache: 'no-store' });
  } finally {
    clearTimeout(timer);
  }
}

export async function loginMInvoice(forceRefresh = false): Promise<string> {
  const cfg = getMInvoiceConfig();
  if (!cfg.baseUrl || !cfg.username || !cfg.password) {
    throw new Error('Chưa cấu hình đầy đủ MINVOICE_BASE_URL, MINVOICE_USERNAME, MINVOICE_PASSWORD');
  }

  if (
    !forceRefresh &&
    cachedToken &&
    cachedToken.baseUrl === cfg.baseUrl &&
    cachedToken.username === cfg.username &&
    cachedToken.expiresAt > Date.now()
  ) {
    return cachedToken.token;
  }

  const res = await fetchWithTimeout(`${cfg.baseUrl}/api/Account/Login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      username: cfg.username,
      password: cfg.password,
      ma_dvcs: cfg.maDvcs,
    }),
  });

  const data = await res.json().catch(() => null);
  const token = data?.token || data?.access_token || data?.data?.token;
  if (!res.ok || (data?.code && data.code !== '00') || !token) {
    throw new Error(data?.message || `Đăng nhập M-Invoice thất bại (HTTP ${res.status})`);
  }

  cachedToken = {
    token,
    baseUrl: cfg.baseUrl,
    username: cfg.username,
    expiresAt: Date.now() + TOKEN_TTL_MS,
  };
  return token;
}

async function callMInvoiceJson<T = any>(
  path: string,
  options: { method: 'GET' | 'POST'; body?: unknown }
): Promise<T> {
  const cfg = getMInvoiceConfig();
  let token = await loginMInvoice(false);

  const doRequest = (bearer: string) =>
    fetchWithTimeout(`${cfg.baseUrl}${path}`, {
      method: options.method,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${bearer}`,
        TaxCode: cfg.taxCode,
      },
      ...(options.body !== undefined ? { body: JSON.stringify(options.body) } : {}),
    });

  let res = await doRequest(token);
  if (res.status === 401) {
    token = await loginMInvoice(true);
    res = await doRequest(token);
  }

  const data = await res.json().catch(() => null);
  if (!res.ok) {
    throw new Error(data?.message || `M-Invoice trả về lỗi HTTP ${res.status}`);
  }
  if (data?.code && data.code !== '00') {
    throw new Error(data?.message || `M-Invoice từ chối yêu cầu (code ${data.code})`);
  }
  return data as T;
}

export interface MInvoiceIssueResult {
  minvoiceId: string | null;
  invoiceSeries: string | null;
  invoiceNumber: string | null;
  taxAuthorityCode: string | null;
  lookupCode: string | null;
  raw: any;
}

function extractInvoiceFields(raw: any): MInvoiceIssueResult {
  const d = Array.isArray(raw?.data) ? raw.data[0] : raw?.data || raw || {};
  return {
    minvoiceId: d?.hoadon68_id || d?.id || null,
    invoiceSeries: d?.inv_invoiceSeries || d?.khieu || null,
    invoiceNumber: d?.inv_invoiceNumber ? String(d.inv_invoiceNumber) : d?.shdon ? String(d.shdon) : null,
    taxAuthorityCode: d?.ma_cqt || d?.macqt || null,
    lookupCode: d?.sbmat || d?.ma_tra_cuu || null,
    raw,
  };
}

export async function saveOrSignInvoice(
  payload: MInvoiceSavePayload,
  autoSign: boolean
): Promise<MInvoiceIssueResult> {
  const endpoint = autoSign ? '/api/InvoiceApi78/SaveSign' : '/api/InvoiceApi78/Save';
  const raw = await callMInvoiceJson(endpoint, { method: 'POST', body: payload });
  return extractInvoiceFields(raw);
}

export async function signDraftInvoice(hoadon68Id: string): Promise<MInvoiceIssueResult> {
  const raw = await callMInvoiceJson('/api/InvoiceApi78/Sign', {
    method: 'POST',
    body: { hoadon68_id: hoadon68Id },
  });
  return extractInvoiceFields(raw);
}

export async function getInvoiceInfo(params: { id?: string | null; keyApi?: string | null }): Promise<MInvoiceIssueResult> {
  const query = params.id
    ? `id=${encodeURIComponent(params.id)}`
    : `keyApi=${encodeURIComponent(params.keyApi || '')}`;
  const raw = await callMInvoiceJson(`/api/InvoiceApi78/GetInfoInvoice?${query}`, { method: 'GET' });
  return extractInvoiceFields(raw);
}

export async function downloadInvoicePdf(params: {
  id?: string | null;
  keyApi?: string | null;
}): Promise<{ buffer: ArrayBuffer; contentType: string }> {
  const cfg = getMInvoiceConfig();
  let token = await loginMInvoice(false);
  const query = params.id
    ? `id=${encodeURIComponent(params.id)}`
    : `keyApi=${encodeURIComponent(params.keyApi || '')}`;

  const doFetch = (bearer: string) =>
    fetchWithTimeout(`${cfg.baseUrl}/api/InvoiceApi78/PrintInvoice?${query}`, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${bearer}`,
        TaxCode: cfg.taxCode,
      },
    });

  let res = await doFetch(token);
  if (res.status === 401) {
    token = await loginMInvoice(true);
    res = await doFetch(token);
  }
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(errText || `Không tải được PDF hóa đơn (HTTP ${res.status})`);
  }

  const contentType = res.headers.get('content-type') || 'application/pdf';
  if (contentType.includes('application/json')) {
    const json = await res.json().catch(() => null);
    const base64 = json?.data || json?.pdf || json?.file;
    if (typeof base64 === 'string' && base64.length > 0) {
      const bytes = Buffer.from(base64, 'base64');
      return {
        buffer: bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
        contentType: 'application/pdf',
      };
    }
    throw new Error(json?.message || 'M-Invoice không trả về dữ liệu PDF');
  }

  return { buffer: await res.arrayBuffer(), contentType: 'application/pdf' };
}
