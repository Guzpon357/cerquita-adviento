import { loadForEdit, writeJSON, readJSON, payPath, statusPath, getStatus, validId, send, PRICE } from '../lib/store.js';

const MP = 'https://api.mercadopago.com';
const clip = (v, n) => (typeof v === 'string' ? v.trim().slice(0, n) : '');

export async function verifyMpPayment(paymentId) {
  const token = process.env.MP_ACCESS_TOKEN;
  if (!token || !/^\d+$/.test(String(paymentId))) return null;
  const r = await fetch(`${MP}/v1/payments/${paymentId}`, { headers: { Authorization: `Bearer ${token}` } });
  if (!r.ok) return null;
  const p = await r.json();
  const id = p.external_reference;
  if (p.status === 'approved' && validId(id) && p.currency_id === 'PEN' && Number(p.transaction_amount) >= PRICE - 0.001) {
    await writeJSON(statusPath(id), { status: 'paid', method: 'mercadopago', paymentId: String(p.id), at: new Date().toISOString() });
    return id;
  }
  return null;
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return send(res, 405, { error: 'method' });
  try {
    const b = req.body || {};

    if (b.method === 'mp-verify') {
      const id = await verifyMpPayment(b.paymentId);
      return send(res, 200, { paid: Boolean(id && id === b.id) });
    }

    const cal = await loadForEdit(b.id, b.k);
    if (!cal) return send(res, 404, { error: 'Enlace inválido.' });
    const st = await getStatus(cal.id);
    if (st.status === 'paid') return send(res, 200, { status: 'paid' });

    if (b.method === 'yape') {
      const op = clip(b.op, 20).replace(/\D/g, '');
      const name = clip(b.name, 60);
      const phone = clip(b.phone, 20);
      if (op.length < 4 || !name) return send(res, 400, { error: 'Completa el número de operación y el nombre con el que yapeaste.' });
      const at = new Date().toISOString();
      await writeJSON(payPath(cal.id), { id: cal.id, op, name, phone, to: cal.to, from: cal.from, at });
      await writeJSON(statusPath(cal.id), { status: 'pending', method: 'yape', at });
      return send(res, 200, { status: 'pending' });
    }

    if (b.method === 'mp') {
      const token = process.env.MP_ACCESS_TOKEN;
      if (!token) return send(res, 400, { error: 'Mercado Pago no está disponible.' });
      const origin = `https://${req.headers['x-forwarded-host'] || req.headers.host}`;
      const back = `${origin}/crear?id=${cal.id}&k=${encodeURIComponent(b.k)}`;
      const r = await fetch(`${MP}/checkout/preferences`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: [{ id: 'calendario', title: `Calendario de adviento para ${cal.to || 'ti'}`, quantity: 1, unit_price: PRICE, currency_id: 'PEN' }],
          external_reference: cal.id,
          back_urls: { success: back, pending: back, failure: back },
          auto_return: 'approved',
          notification_url: `${origin}/api/mp-webhook`,
          statement_descriptor: 'CERQUITA',
        }),
      });
      const pref = await r.json();
      if (!r.ok) {
        console.error('mp pref', pref);
        return send(res, 502, { error: 'No se pudo iniciar el pago.' });
      }
      return send(res, 200, { url: pref.init_point });
    }

    send(res, 400, { error: 'Método no válido' });
  } catch (e) {
    console.error(e);
    send(res, 500, { error: 'Error del servidor' });
  }
}
