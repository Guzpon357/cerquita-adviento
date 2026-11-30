import { list, del, readJSON, writeJSON, statusPath, payPath, calPath, validId, send } from '../lib/store.js';

export default async function handler(req, res) {
  const key = process.env.ADMIN_KEY;
  if (!key || req.headers['x-admin-key'] !== key) return send(res, 401, { error: 'No autorizado' });
  try {
    if (req.method === 'GET') {
      if (req.query.id) {
        const id = req.query.id;
        if (!validId(id)) return send(res, 400, { error: 'id' });
        const [cal, st] = await Promise.all([readJSON(calPath(id)), readJSON(statusPath(id))]);
        if (!cal) return send(res, 404, { error: 'No existe' });
        const filled = cal.days.filter((d) => d.text || d.photo || d.audio || d.link).length;
        return send(res, 200, { id, to: cal.to, from: cal.from, createdAt: cal.createdAt, filled, status: (st && st.status) || 'draft', st });
      }
      const { blobs } = await list({ prefix: 'p/', limit: 200 });
      const items = (await Promise.all(blobs.map((b) => readJSON(b.pathname).catch(() => null)))).filter(Boolean);
      items.sort((a, b) => (a.at < b.at ? -1 : 1));
      return send(res, 200, { items });
    }
    if (req.method === 'POST') {
      const { id, action, reason } = req.body || {};
      if (!validId(id)) return send(res, 400, { error: 'id' });
      if (action === 'approve') {
        await writeJSON(statusPath(id), { status: 'paid', method: 'yape', at: new Date().toISOString() });
      } else if (action === 'reject') {
        await writeJSON(statusPath(id), { status: 'rejected', reason: String(reason || 'No encontramos el pago.').slice(0, 200), at: new Date().toISOString() });
      } else return send(res, 400, { error: 'action' });
      try { await del(payPath(id)); } catch {}
      return send(res, 200, { ok: true });
    }
    send(res, 405, { error: 'method' });
  } catch (e) {
    console.error(e);
    send(res, 500, { error: 'Error del servidor' });
  }
}
