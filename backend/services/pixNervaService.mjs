/**
 * Service for PixNerva (Nerva Pagamentos) Gateway Integration
 * Documentation: https://pixnerva.com.br/docs
 * Base URL: https://pixnerva.com.br/api
 * Primary endpoints:
 *  - POST /sales (Create Pix payment; amount in REAIS, e.g. 75.91)
 *  - GET /sales/:id (Check payment status)
 * Authentication: Header x-api-key: {apiKey}
 */

import crypto from 'crypto';

const PIXNERVA_API_URL = process.env.PIXNERVA_API_URL || 'https://pixnerva.com.br/api';
const DEFAULT_API_KEY = process.env.PIXNERVA_API_KEY || '';
const DEFAULT_WEBHOOK_SECRET = process.env.PIXNERVA_WEBHOOK_SECRET || '';

/**
 * Verify PixNerva Webhook HMAC-SHA256 signature (x-pixnerva-timestamp + "." + body)
 */
export function verifyWebhookSignature(rawBody, parsedBody, headers = {}, secretOverride = '') {
  const secret = String(secretOverride || DEFAULT_WEBHOOK_SECRET || '').trim();
  const timestamp = String(headers['x-pixnerva-timestamp'] || '').trim();
  const signature = String(headers['x-pixnerva-signature'] || '').trim();

  if (!secret || !timestamp || !signature) {
    return { checked: false, valid: false, reason: 'missing_secret_or_headers' };
  }

  // Replay protection (5 minutes tolerance)
  const age = Math.abs(Date.now() / 1000 - Number(timestamp));
  if (!Number.isFinite(age) || age > 300) {
    return { checked: true, valid: false, reason: 'timestamp_expired' };
  }

  const candidates = [];
  if (rawBody) {
    candidates.push(Buffer.isBuffer(rawBody) ? rawBody.toString('utf8') : String(rawBody));
  }
  if (parsedBody && typeof parsedBody === 'object') {
    const serialized = JSON.stringify(parsedBody);
    if (!candidates.includes(serialized)) candidates.push(serialized);
  }

  const sigBuf = Buffer.from(signature, 'utf8');
  for (const bodyStr of candidates) {
    const expected = crypto
      .createHmac('sha256', secret)
      .update(`${timestamp}.${bodyStr}`)
      .digest('hex');
    const expBuf = Buffer.from(expected, 'utf8');
    if (sigBuf.length === expBuf.length && crypto.timingSafeEqual(sigBuf, expBuf)) {
      return { checked: true, valid: true };
    }
  }

  return { checked: true, valid: false, reason: 'signature_mismatch' };
}

function isValidCpf(cpf) {
  cpf = String(cpf || '').replace(/\D/g, '');
  if (cpf.length !== 11 || !!cpf.match(/(\d)\1{10}/)) return false;
  let soma = 0;
  for (let i = 1; i <= 9; i++) soma += parseInt(cpf.substring(i - 1, i)) * (11 - i);
  let resto = (soma * 10) % 11;
  if (resto === 10 || resto === 11) resto = 0;
  if (resto !== parseInt(cpf.substring(9, 10))) return false;
  soma = 0;
  for (let i = 1; i <= 10; i++) soma += parseInt(cpf.substring(i - 1, i)) * (12 - i);
  resto = (soma * 10) % 11;
  if (resto === 10 || resto === 11) resto = 0;
  if (resto !== parseInt(cpf.substring(10, 11))) return false;
  return true;
}

function cleanBrPhone(rawPhone) {
  let digits = String(rawPhone || '').replace(/\D/g, '');
  if (digits.startsWith('55') && (digits.length === 12 || digits.length === 13)) {
    digits = digits.slice(2);
  }
  if (digits.length === 10 || digits.length === 11) return digits;
  return '11999998888';
}

/**
 * Generate a Pix charge with PixNerva API
 * @param {Object} order - Order object containing id, amount (in Reais), customer, items
 * @param {Object} credentials - Optional override for { apiKey }
 * @returns {Promise<Object>} - Standardized pix payload
 */
export async function createPixPayment(order, credentials = {}) {
  const apiKey = String(credentials.apiKey || credentials.secretKey || DEFAULT_API_KEY).trim();
  const orderId = String(order.id || order.orderId || `ORD-${Date.now()}`);

  // PixNerva expects amount in REAIS (number, e.g., 75.91)
  const amountReais = Number(Number(order.amount || 75.91).toFixed(2));

  const rawCpf = String(order.customer?.cpf || '').replace(/\D/g, '');
  const cleanCpf = isValidCpf(rawCpf) ? rawCpf : '05367570038';
  const customerName = String(order.customer?.name || 'Cliente Miracle').trim().slice(0, 100);
  const customerEmail = String(order.customer?.email || 'cliente@miraclebrasil.com').trim();
  const cleanPhone = cleanBrPhone(order.customer?.phone);

  const combinedTitle =
    (Array.isArray(order.items) && order.items.length > 0
      ? order.items.map(i => i.title || i.name).filter(Boolean).join(' + ')
      : 'Cinta Modeladora Miracle'
    ).slice(0, 120) || 'Cinta Modeladora Miracle';

  const items = [
    {
      description: combinedTitle,
      quantity: 1,
      unitPrice: amountReais,
      tangible: true
    }
  ];

  const payload = {
    amount: amountReais,
    description: `Pedido ${orderId} - Miracle Brasil`,
    expirationInSeconds: 1800,
    externalId: orderId,
    postbackUrl: 'https://miraclebrasil.com/api/webhooks/pixnerva',
    customer: {
      name: customerName,
      document: cleanCpf,
      email: customerEmail,
      phone: cleanPhone
    },
    items
  };

  console.log(`[PixNerva API] Generating Pix for Order ${orderId} (R$ ${amountReais.toFixed(2)})...`);

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 15000);

    const response = await fetch(`${PIXNERVA_API_URL}/sales`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
        'x-api-key': apiKey,
        'idempotency-key': orderId
      },
      body: JSON.stringify(payload),
      signal: controller.signal
    });
    clearTimeout(timeoutId);

    const responseText = await response.text();
    let data = {};
    try {
      data = JSON.parse(responseText);
    } catch {
      data = { raw: responseText };
    }

    if (!response.ok) {
      console.error(`[PixNerva Error] HTTP ${response.status}:`, data);
      return {
        success: false,
        status: response.status,
        error: data?.message || data?.error || `HTTP ${response.status}`,
        raw: data
      };
    }

    const saleId = String(data.id || data.saleId || data.transactionId || '').trim();
    const txid = String(data.transactionId || saleId).trim();
    const copyPaste = String(data.pixCode || data.copyPaste || data.qrcode || data.emv || '').trim();
    const qrCode =
      data.pixQrCode ||
      (copyPaste
        ? `https://api.qrserver.com/v1/create-qr-code/?size=260x260&data=${encodeURIComponent(copyPaste)}`
        : '');

    if (!copyPaste) {
      console.warn('[PixNerva Warning] Response succeeded but missing pixCode:', data);
      return {
        success: false,
        status: response.status,
        error: 'Resposta PixNerva sem código Pix Copia e Cola',
        raw: data
      };
    }

    console.log(`[PixNerva Success] Pix created for Order ${orderId}. Sale ID: ${saleId} | TxID: ${txid}`);

    return {
      success: true,
      transactionId: saleId,
      txid,
      id: saleId,
      qrCode,
      copyPaste,
      qrcode: copyPaste,
      copy_paste: copyPaste,
      gateway: 'pixnerva',
      raw: data
    };
  } catch (err) {
    console.error('[PixNerva Exception]:', err.message);
    return {
      success: false,
      error: err.name === 'AbortError' ? 'Timeout na API PixNerva' : err.message
    };
  }
}

/**
 * Check sale status on PixNerva API via GET /sales/:id
 * @param {string} saleId - Sale UUID returned at creation
 * @param {Object} credentials - Optional override for { apiKey }
 */
export async function checkTransactionStatus(saleId, credentials = {}) {
  const apiKey = String(credentials.apiKey || credentials.secretKey || DEFAULT_API_KEY).trim();
  const cleanId = String(saleId || '').trim();
  if (!cleanId) return { success: false, paid: false, status: 'invalid_id' };

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 10000);

    const response = await fetch(`${PIXNERVA_API_URL}/sales/${encodeURIComponent(cleanId)}`, {
      method: 'GET',
      headers: {
        'Accept': 'application/json',
        'x-api-key': apiKey
      },
      signal: controller.signal
    });
    clearTimeout(timeoutId);

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      return { success: false, paid: false, status: `http_${response.status}`, raw: data };
    }

    const st = String(data.status || '').toLowerCase().trim();
    const isPaid = ['paid', 'approved', 'completed', 'settled'].includes(st);

    return {
      success: true,
      paid: isPaid,
      status: st || 'pending',
      raw: data
    };
  } catch (err) {
    return { success: false, paid: false, status: 'error', error: err.message };
  }
}
