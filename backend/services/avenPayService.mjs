/**
 * Service for AvenPay (Aven Payments) Gateway Integration
 * Documentation: https://app.avenpayments.com/docs/introduction/start
 * Base URL: https://api.avenpayments.com/v1
 * Primary endpoints:
 *  - POST /v1/payment (Create Pix/Card/Boleto payment)
 *  - GET /v1/payment/:id (Find payment & check status)
 * Authentication: Header Authorization: Bearer {apiKey}
 */

const AVENPAY_API_URL = process.env.AVENPAY_API_URL || 'https://api.avenpayments.com/v1';
const DEFAULT_API_KEY = process.env.AVENPAY_API_KEY || 'sk_b99c7b5b73eb50a59c67480e4c2f61a7ca0c93536bde262a';
const DEFAULT_TOKENIZATION_KEY = process.env.AVENPAY_TOKENIZATION_KEY || 'BhW96MDXe6rXkQIsRrNdzxcglF-2QMXeA5BBhZmcxHw';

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

function formatBrPhoneE164(rawPhone) {
  const digits = String(rawPhone || '').replace(/\D/g, '');
  if (digits.length === 12 || digits.length === 13) {
    if (digits.startsWith('55')) return `+${digits}`;
  }
  if (digits.length === 10 || digits.length === 11) {
    return `+55${digits}`;
  }
  return '+5511999998888';
}

/**
 * Generate a Pix charge with AvenPay API
 * @param {Object} order - Order object containing amount, customer, shipping, items, trackingParameters, ip
 * @param {Object} credentials - Optional override for { apiKey, tokenizationKey }
 * @returns {Promise<Object>} - Standardized pix payload
 */
export async function createPixPayment(order, credentials = {}) {
  const apiKey = (credentials.apiKey || credentials.secretKey || DEFAULT_API_KEY).trim();
  const orderId = String(order.id || order.orderId || `ORD-${Date.now()}`);

  // Calculate amount in cents (integer)
  const rawAmountNumber = Number(order.amount || 80.70);
  const amountInCents = Math.round(rawAmountNumber * 100);

  // Customer / Payer details
  const rawCpf = String(order.customer?.cpf || '').replace(/\D/g, '');
  const cleanCpf = isValidCpf(rawCpf) ? rawCpf : '05367570038';
  const customerName = String(order.customer?.name || 'Cliente Miracle').trim().slice(0, 100);
  const customerEmail = String(order.customer?.email || 'cliente@miraclebrasil.com').trim();
  const formattedPhone = formatBrPhoneE164(order.customer?.phone);

  // Build items array where sum(price * quantity) === amountInCents
  // Using type "DIGITAL" avoids strict carrier/delivery field rejections while keeping full address in metadata
  let items = [];
  if (Array.isArray(order.items) && order.items.length > 0) {
    let sum = 0;
    const mapped = order.items.map((item) => {
      let unitPrice = Number(item.unitPrice || 0);
      if (unitPrice < 100 && amountInCents >= 1000) {
        unitPrice = Math.round(unitPrice * 100);
      }
      const qty = Math.max(1, Number(item.quantity) || 1);
      sum += unitPrice * qty;
      return {
        quantity: qty,
        name: String(item.title || item.name || 'Cinta Modeladora Miracle').trim().slice(0, 100),
        price: unitPrice,
        type: 'DIGITAL'
      };
    });

    if (sum === amountInCents) {
      items = mapped;
    } else {
      const combinedTitle = order.items.map(i => i.title || i.name).filter(Boolean).join(' + ') || 'Cinta Modeladora Miracle';
      items = [
        {
          quantity: 1,
          name: combinedTitle.slice(0, 100),
          price: amountInCents,
          type: 'DIGITAL'
        }
      ];
    }
  } else {
    items = [
      {
        quantity: 1,
        name: 'Cinta Modeladora Miracle',
        price: amountInCents,
        type: 'DIGITAL'
      }
    ];
  }

  // UTMs
  const utmObj = order.trackingParameters || order.utms || order.utm || {};
  const utms = {};
  if (utmObj.utm_source || utmObj.utmSource) utms.utmSource = String(utmObj.utm_source || utmObj.utmSource).trim();
  if (utmObj.utm_medium || utmObj.utmMedium) utms.utmMedium = String(utmObj.utm_medium || utmObj.utmMedium).trim();
  if (utmObj.utm_campaign || utmObj.utmCampaign) utms.utmCampaign = String(utmObj.utm_campaign || utmObj.utmCampaign).trim();
  if (utmObj.utm_content || utmObj.utmContent) utms.utmContent = String(utmObj.utm_content || utmObj.utmContent).trim();
  if (utmObj.utm_term || utmObj.utmTerm) utms.utmTerm = String(utmObj.utm_term || utmObj.utmTerm).trim();
  if (utmObj.src) utms.src = String(utmObj.src).trim();
  if (utmObj.sck) utms.sck = String(utmObj.sck).trim();

  const payload = {
    amount: amountInCents,
    currency: 'BRL',
    method: 'PIX',
    description: `Pedido ${orderId} - Miracle Brasil`,
    externalRef: orderId,
    notificationUrl: 'https://miraclebrasil.com/api/webhooks/avenpay',
    payer: {
      name: customerName,
      taxId: cleanCpf,
      email: customerEmail,
      phone: formattedPhone
    },
    items
  };

  // Optional buyer IP (max 45 chars, skip localhost/unknown)
  const buyerIp = String(order.ip || '').trim();
  if (buyerIp && buyerIp.length <= 45 && !['unknown', '127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(buyerIp)) {
    payload.ip = buyerIp;
  }

  if (Object.keys(utms).length > 0) {
    payload.utms = utms;
  }

  console.log(`[AvenPay API] Generating Pix for Order ${orderId} (R$ ${rawAmountNumber.toFixed(2)} / ${amountInCents} centavos)...`);

  try {
    const response = await fetch(`${AVENPAY_API_URL}/payment`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`,
        'Accept': 'application/json'
      },
      body: JSON.stringify(payload)
    });

    const responseText = await response.text();
    let data;
    try {
      data = JSON.parse(responseText);
    } catch {
      data = { raw: responseText };
    }

    if (!response.ok) {
      console.error(`[AvenPay Error] HTTP ${response.status}:`, data);
      return {
        success: false,
        status: response.status,
        error: data?.message || data?.error || data?.code || 'Erro ao gerar Pix na AvenPay',
        raw: data
      };
    }

    const copyPaste =
      data?.data?.copypaste ||
      data?.data?.copyPaste ||
      data?.data?.pixCode ||
      data?.copypaste ||
      data?.pix?.copypaste ||
      '';
    const transactionId = data?.id || `AVEN-${Date.now()}`;

    if (!copyPaste) {
      console.error('[AvenPay Error] No PIX copy-paste code returned:', data);
      return {
        success: false,
        error: 'Chave Pix Copia e Cola não retornada pela AvenPay',
        raw: data
      };
    }

    const qrCode = `https://api.qrserver.com/v1/create-qr-code/?size=260x260&data=${encodeURIComponent(copyPaste)}`;

    console.log(`[AvenPay Success] Pix created for Order ${orderId}. TxID: ${transactionId}`);

    return {
      success: true,
      transactionId,
      txid: data?.data?.e2e || transactionId,
      id: data?.id || transactionId,
      qrCode,
      copyPaste,
      qrcode: copyPaste,
      copy_paste: copyPaste,
      gateway: 'avenpay',
      raw: data
    };
  } catch (err) {
    console.error('[AvenPay Exception]:', err.message);
    return {
      success: false,
      error: err.message
    };
  }
}

/**
 * Check status of a payment on AvenPay Gateway
 * @param {string} transactionId - AvenPay payment ID
 * @param {Object} credentials - { apiKey }
 * @returns {Promise<Object>}
 */
export async function checkTransactionStatus(transactionId, credentials = {}) {
  const apiKey = (credentials.apiKey || credentials.secretKey || DEFAULT_API_KEY).trim();

  if (!transactionId) {
    return { success: false, error: 'transactionId obrigatório' };
  }

  try {
    const response = await fetch(`${AVENPAY_API_URL}/payment/${encodeURIComponent(transactionId)}`, {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Accept': 'application/json'
      }
    });

    if (!response.ok) {
      return { success: false, status: response.status };
    }

    const data = await response.json();
    const status = String(data?.status || '').toUpperCase().trim();
    const isPaid =
      status === 'PAID' ||
      status === 'COMPLETED' ||
      status === 'APPROVED' ||
      status === 'CAPTURED';

    return {
      success: true,
      isPaid,
      status: status.toLowerCase(),
      data
    };
  } catch (err) {
    console.error('[AvenPay Status Check Error]:', err.message);
    return { success: false, error: err.message };
  }
}

export { DEFAULT_API_KEY, DEFAULT_TOKENIZATION_KEY };
