/**
 * Service for Appmax API Gateway Integration (OAuth 2.0 Client Credentials)
 * Documentation: https://docs.appmax.com.br
 * Endpoints used:
 *  - POST {APPMAX_AUTH_URL}/oauth2/token
 *  - POST {APPMAX_API_URL}/v1/customers
 *  - POST {APPMAX_API_URL}/v1/orders
 *  - POST {APPMAX_API_URL}/v1/payments/pix
 *  - GET  {APPMAX_API_URL}/v1/orders/{order_id}
 *
 * Security: Credentials are read strictly from environment variables and never logged or exposed.
 */

import crypto from 'crypto';

const DEFAULT_AUTH_URL = 'https://auth.appmax.com.br';
const DEFAULT_API_URL = 'https://api.appmax.com.br';

// In-memory OAuth2 token cache (renewed automatically before expiry)
let cachedToken = {
  accessToken: null,
  expiresAtMs: 0,
  authUrl: null
};

function getAppmaxConfig() {
  const clientId = String(process.env.APPMAX_CLIENT_ID || '').trim();
  const clientSecret = String(process.env.APPMAX_CLIENT_SECRET || '').trim();
  const externalId = String(process.env.APPMAX_EXTERNAL_ID || '').trim();
  const authUrl = String(process.env.APPMAX_AUTH_URL || DEFAULT_AUTH_URL).trim().replace(/\/+$/, '');
  const apiUrl = String(process.env.APPMAX_API_URL || DEFAULT_API_URL).trim().replace(/\/+$/, '');
  const webhookSecret = String(process.env.APPMAX_WEBHOOK_SECRET || '').trim();
  const isSandbox = authUrl.includes('sandbox') || apiUrl.includes('sandbox');

  return {
    clientId,
    clientSecret,
    externalId,
    authUrl,
    apiUrl,
    webhookSecret,
    isSandbox,
    configured: Boolean(clientId && clientSecret)
  };
}

/**
 * Safe public status for Admin UI (never exposes client_id or client_secret)
 */
export function getAppmaxPublicStatus() {
  const cfg = getAppmaxConfig();
  return {
    configured: cfg.configured,
    environment: cfg.isSandbox ? 'sandbox' : 'production',
    apiUrl: cfg.apiUrl,
    authUrl: cfg.authUrl,
    externalId: cfg.externalId || '',
    webhookUrl: 'https://miraclebrasil.com/api/webhooks/appmax'
  };
}

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function isRetryableStatus(status) {
  return status === 408 || status === 429 || (status >= 500 && status <= 599);
}

/**
 * Fetch wrapper with exponential backoff retry on transient HTTP / network errors
 */
async function fetchWithRetry(url, options, maxAttempts = 3) {
  let lastError = null;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const res = await fetch(url, options);
      if (!isRetryableStatus(res.status) || attempt === maxAttempts) {
        return res;
      }
      const backoffMs = Math.min(4000, 400 * Math.pow(2, attempt - 1)) + Math.floor(Math.random() * 150);
      console.warn(`[Appmax HTTP] Status ${res.status} on attempt ${attempt}/${maxAttempts}. Retrying in ${backoffMs}ms...`);
      await sleep(backoffMs);
    } catch (err) {
      lastError = err;
      if (attempt === maxAttempts) throw err;
      const backoffMs = Math.min(4000, 400 * Math.pow(2, attempt - 1)) + Math.floor(Math.random() * 150);
      console.warn(`[Appmax Network] Error on attempt ${attempt}/${maxAttempts}: ${err.message}. Retrying in ${backoffMs}ms...`);
      await sleep(backoffMs);
    }
  }
  throw lastError || new Error('Appmax request failed after retries');
}

/**
 * Obtain OAuth 2.0 Bearer access token via client_credentials flow
 */
export async function getAccessToken(forceRefresh = false) {
  const cfg = getAppmaxConfig();
  if (!cfg.configured) {
    throw new Error('Credenciais Appmax não configuradas nas variáveis de ambiente (APPMAX_CLIENT_ID / APPMAX_CLIENT_SECRET).');
  }

  const now = Date.now();
  if (
    !forceRefresh &&
    cachedToken.accessToken &&
    cachedToken.authUrl === cfg.authUrl &&
    now < cachedToken.expiresAtMs - 60_000
  ) {
    return cachedToken.accessToken;
  }

  const body = new URLSearchParams({
    grant_type: 'client_credentials',
    client_id: cfg.clientId,
    client_secret: cfg.clientSecret
  });

  const res = await fetchWithRetry(`${cfg.authUrl}/oauth2/token`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      'Accept': 'application/json'
    },
    body
  });

  const text = await res.text();
  let data = {};
  try {
    data = JSON.parse(text);
  } catch {
    data = { raw: text };
  }

  if (!res.ok || !data.access_token) {
    const errMsg = data?.error_description || data?.message || data?.error || `HTTP ${res.status}`;
    throw new Error(`Falha na autenticação OAuth2 Appmax: ${errMsg}`);
  }

  const expiresInSec = Number(data.expires_in || 3600);
  cachedToken = {
    accessToken: data.access_token,
    expiresAtMs: Date.now() + expiresInSec * 1000,
    authUrl: cfg.authUrl
  };

  return cachedToken.accessToken;
}

/**
 * Authenticated Appmax API request with automatic 401 token refresh + retry
 */
async function appmaxRequest(method, path, payload = null, extraHeaders = {}) {
  const cfg = getAppmaxConfig();
  const url = `${cfg.apiUrl}${path}`;

  for (let authAttempt = 1; authAttempt <= 2; authAttempt++) {
    const token = await getAccessToken(authAttempt > 1);
    const headers = {
      'Authorization': `Bearer ${token}`,
      'Accept': 'application/json',
      ...extraHeaders
    };
    const options = { method, headers };
    if (payload !== null && method !== 'GET') {
      headers['Content-Type'] = 'application/json';
      options.body = JSON.stringify(payload);
    }

    const res = await fetchWithRetry(url, options, 3);
    if (res.status === 401 && authAttempt === 1) {
      console.warn('[Appmax Auth] Received 401; renewing OAuth2 access token and retrying...');
      cachedToken.accessToken = null;
      cachedToken.expiresAtMs = 0;
      continue;
    }

    const text = await res.text();
    let data = {};
    try {
      data = JSON.parse(text);
    } catch {
      data = { raw: text };
    }

    return { ok: res.ok, status: res.status, data };
  }

  return { ok: false, status: 401, data: { error: 'Unauthorized' } };
}

function isValidCpf(cpf) {
  cpf = String(cpf || '').replace(/\D/g, '');
  if (cpf.length !== 11 || /^(\d)\1{10}$/.test(cpf)) return false;
  let soma = 0;
  for (let i = 1; i <= 9; i++) soma += parseInt(cpf.substring(i - 1, i), 10) * (11 - i);
  let resto = (soma * 10) % 11;
  if (resto === 10 || resto === 11) resto = 0;
  if (resto !== parseInt(cpf.substring(9, 10), 10)) return false;
  soma = 0;
  for (let i = 1; i <= 10; i++) soma += parseInt(cpf.substring(i - 1, i), 10) * (12 - i);
  resto = (soma * 10) % 11;
  if (resto === 10 || resto === 11) resto = 0;
  if (resto !== parseInt(cpf.substring(10, 11), 10)) return false;
  return true;
}

function splitName(fullName) {
  const parts = String(fullName || 'Cliente Miracle').trim().split(/\s+/).filter(Boolean);
  const firstName = parts[0] || 'Cliente';
  const lastName = parts.length > 1 ? parts.slice(1).join(' ') : 'Miracle';
  return { firstName, lastName };
}

function sanitizePhone(rawPhone) {
  let digits = String(rawPhone || '').replace(/\D/g, '');
  if (digits.startsWith('55') && (digits.length === 12 || digits.length === 13)) {
    digits = digits.slice(2);
  }
  if (digits.startsWith('0') && digits.length >= 11) {
    digits = digits.slice(1);
  }
  if (digits.length >= 10 && digits.length <= 11) return digits;
  return '11999998888';
}

function sanitizeIp(rawIp) {
  const s = String(rawIp || '').split(',')[0].trim();
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(s)) return s;
  if (s.includes(':')) return s;
  return '127.0.0.1';
}

function extractApiError(data, fallback) {
  if (!data || typeof data !== 'object') return fallback;
  if (data.error?.message) return String(data.error.message);
  if (data.errors?.message) return String(data.errors.message);
  if (data.message) return String(data.message);
  if (typeof data.error === 'string') return data.error;
  if (data.errors && typeof data.errors === 'object') {
    const firstVal = Object.values(data.errors).flat()[0];
    if (firstVal) return String(firstVal);
  }
  return fallback;
}

/**
 * Generate a Pix charge with Appmax API (Customer -> Order -> Pix Payment)
 * @param {Object} order - Order object containing amount, customer, shipping, items, ip, etc.
 * @returns {Promise<Object>} - Standardized pix payload
 */
export async function createPixPayment(order) {
  const orderId = String(order.id || order.orderId || `ORD-${Date.now()}`);
  const rawAmountNumber = Number(order.amount || 79.11);
  const amountInCents = Math.round(rawAmountNumber * 100);

  const rawCpf = String(order.customer?.cpf || '').replace(/\D/g, '');
  const cleanCpf = isValidCpf(rawCpf) ? rawCpf : '05367570038';
  const { firstName, lastName } = splitName(order.customer?.name);
  const customerEmail = String(order.customer?.email || 'cliente@miraclebrasil.com').trim();
  const cleanPhone = sanitizePhone(order.customer?.phone);
  const clientIp = sanitizeIp(order.ip);

  // Build customer payload per POST /v1/customers
  const customerPayload = {
    first_name: firstName.slice(0, 80),
    last_name: lastName.slice(0, 80),
    email: customerEmail,
    phone: cleanPhone,
    ip: clientIp,
    document_number: cleanCpf
  };

  const postcode = String(order.shipping?.zipcode || order.shipping?.zipCode || order.shipping?.cep || '').replace(/\D/g, '');
  const street = String(order.shipping?.street || order.shipping?.address || '').trim();
  const number = String(order.shipping?.number || '').trim();
  const complement = String(order.shipping?.complement || '').trim();
  const district = String(order.shipping?.neighborhood || order.shipping?.district || '').trim();
  const city = String(order.shipping?.city || '').trim();
  const state = String(order.shipping?.state || '').trim().toUpperCase().slice(0, 2);

  if (postcode.length === 8 || street || city) {
    customerPayload.address = {};
    if (postcode.length === 8) customerPayload.address.postcode = postcode;
    if (street) customerPayload.address.street = street;
    if (number) customerPayload.address.number = number;
    if (complement) customerPayload.address.complement = complement;
    if (district) customerPayload.address.district = district;
    if (city) customerPayload.address.city = city;
    if (state.length === 2) customerPayload.address.state = state;
  }

  console.log(`[Appmax API] Generating Pix for Order ${orderId} (R$ ${rawAmountNumber.toFixed(2)} / ${amountInCents} centavos)...`);

  try {
    // 1. Create or update customer
    const custRes = await appmaxRequest('POST', '/v1/customers', customerPayload);
    const appmaxCustomerId = custRes.data?.data?.customer?.id || custRes.data?.data?.id;

    if (!custRes.ok || !appmaxCustomerId) {
      const errMsg = extractApiError(custRes.data, 'Erro ao criar cliente na Appmax');
      console.error(`[Appmax Error] Customer HTTP ${custRes.status}: ${errMsg}`);
      return { success: false, status: custRes.status, error: errMsg, raw: custRes.data };
    }

    // 2. Build products list ensuring total matches amountInCents
    let products = [];
    if (Array.isArray(order.items) && order.items.length > 0) {
      let sum = 0;
      const mapped = order.items.map((item, idx) => {
        let unitVal = Number(item.unitPrice || item.price || 0);
        if (unitVal < 100 && amountInCents >= 1000) {
          unitVal = Math.round(unitVal * 100);
        } else {
          unitVal = Math.round(unitVal);
        }
        const qty = Math.max(1, parseInt(String(item.quantity || 1), 10) || 1);
        sum += unitVal * qty;
        return {
          sku: String(item.sku || item.productId || `MIRACLE-${idx + 1}`).slice(0, 60),
          name: String(item.title || item.name || 'Cinta Modeladora Miracle').trim().slice(0, 100),
          quantity: qty,
          unit_value: unitVal,
          type: 'physical'
        };
      });

      if (sum === amountInCents) {
        products = mapped;
      } else {
        const combinedTitle = order.items.map(i => i.title || i.name).filter(Boolean).join(' + ') || 'Cinta Modeladora Miracle';
        products = [{
          sku: `MIRACLE-${orderId}`.slice(0, 60),
          name: combinedTitle.slice(0, 100),
          quantity: 1,
          unit_value: amountInCents,
          type: 'physical'
        }];
      }
    } else {
      products = [{
        sku: 'CMFBPM001-BFPP',
        name: 'Cinta Modeladora Miracle',
        quantity: 1,
        unit_value: amountInCents,
        type: 'physical'
      }];
    }

    const orderPayload = {
      customer_id: Number(appmaxCustomerId),
      products_value: amountInCents,
      discount_value: 0,
      shipping_value: 0,
      products,
      metadata: {
        miracle_order_id: orderId,
        tracking_reference: String(order.trackingReference || '').slice(0, 100)
      }
    };

    const orderRes = await appmaxRequest('POST', '/v1/orders', orderPayload, {
      'Idempotency-Key': `order-${orderId}`
    });
    const appmaxOrderId = orderRes.data?.data?.order?.id || orderRes.data?.data?.id;

    if (!orderRes.ok || !appmaxOrderId) {
      const errMsg = extractApiError(orderRes.data, 'Erro ao criar pedido na Appmax');
      console.error(`[Appmax Error] Order HTTP ${orderRes.status}: ${errMsg}`);
      return { success: false, status: orderRes.status, error: errMsg, raw: orderRes.data };
    }

    // 3. Create Pix payment
    const pixPayload = {
      order_id: Number(appmaxOrderId),
      payment_data: {
        pix: {
          document_number: cleanCpf
        }
      },
      metadata: {
        miracle_order_id: orderId
      }
    };

    const pixRes = await appmaxRequest('POST', '/v1/payments/pix', pixPayload, {
      'Idempotency-Key': `pix-${orderId}`
    });

    const paymentObj = pixRes.data?.data?.payment || pixRes.data?.data || {};
    const pixEmv = String(paymentObj.pix_emv || '').trim();
    const pixQrBase64 = String(paymentObj.pix_qrcode || '').trim();
    const payReference = String(paymentObj.pay_reference || '').trim();
    const expiresAt = paymentObj.pix_expiration_date || null;

    if (!pixRes.ok || !pixEmv) {
      const errMsg = extractApiError(pixRes.data, 'Erro ao gerar Pix na Appmax');
      console.error(`[Appmax Error] Pix HTTP ${pixRes.status}: ${errMsg}`);
      return { success: false, status: pixRes.status, error: errMsg, raw: pixRes.data };
    }

    const qrCode = pixQrBase64
      ? (pixQrBase64.startsWith('data:') ? pixQrBase64 : `data:image/png;base64,${pixQrBase64}`)
      : `https://api.qrserver.com/v1/create-qr-code/?size=260x260&data=${encodeURIComponent(pixEmv)}`;

    const transactionId = String(appmaxOrderId);
    console.log(`[Appmax Success] Pix created for Order ${orderId}. Appmax Order ID: ${transactionId}`);

    return {
      success: true,
      transactionId,
      txid: payReference || transactionId,
      id: transactionId,
      appmaxOrderId: Number(appmaxOrderId),
      appmaxCustomerId: Number(appmaxCustomerId),
      payReference,
      qrCode,
      copyPaste: pixEmv,
      qrcode: pixEmv,
      copy_paste: pixEmv,
      expiresAt,
      gateway: 'appmax',
      raw: {
        customerId: appmaxCustomerId,
        orderId: appmaxOrderId,
        payReference,
        expiresAt
      }
    };
  } catch (err) {
    console.error('[Appmax Exception]:', err.message);
    return {
      success: false,
      error: err.message
    };
  }
}

/**
 * Check status of an order on Appmax API
 * @param {string|number} appmaxOrderId - Appmax numeric order ID
 * @returns {Promise<Object>}
 */
export async function checkTransactionStatus(appmaxOrderId) {
  if (!appmaxOrderId) {
    return { success: false, error: 'appmaxOrderId obrigatório' };
  }

  try {
    const res = await appmaxRequest('GET', `/v1/orders/${encodeURIComponent(String(appmaxOrderId))}`);
    if (!res.ok) {
      return { success: false, status: res.status };
    }

    const orderData = res.data?.data?.order || res.data?.data || {};
    const status = String(orderData.status || '').toLowerCase().trim();
    const paidStatuses = ['aprovado', 'integrado', 'pago', 'paid', 'approved', 'integrated'];
    const isPaid = paidStatuses.includes(status);

    return {
      success: true,
      status,
      isPaid,
      paidAt: res.data?.data?.payment?.paid_at || orderData.updated_at || null,
      transaction: res.data?.data || orderData
    };
  } catch (err) {
    console.error('[Appmax Status Check Exception]:', err.message);
    return { success: false, error: err.message };
  }
}

/**
 * Verify optional Appmax Panel Webhook HMAC Signature header
 */
export function verifyWebhookSignature(rawBody, signatureHeader) {
  const cfg = getAppmaxConfig();
  if (!cfg.webhookSecret) return true;
  if (!signatureHeader) return false;
  try {
    const payload = Buffer.isBuffer(rawBody)
      ? rawBody
      : (typeof rawBody === 'string' ? rawBody : JSON.stringify(rawBody));
    const expected = crypto
      .createHmac('sha256', cfg.webhookSecret)
      .update(payload)
      .digest('hex');
    const provided = String(signatureHeader).replace(/^sha256=/i, '').trim().toLowerCase();
    if (expected.length !== provided.length) return false;
    return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(provided));
  } catch {
    return false;
  }
}
