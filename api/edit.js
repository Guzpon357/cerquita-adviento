import { loadForEdit, calPath, writeJSON, sanitize, send, getStatus } from '../lib/store.js';

export default async function handler(req, res) {
  try {
    if (req.method === 'GET') {
      const { id, k } = req.query;
      const cal = await loadForEdit(id, k);
      if (!cal) return send(res, 404, { error: 'Calendario no encontrado o enlace inválido.' });
      const st = await getStatus(id);
      const { keyHash, ...pub } = cal;
      return send(res, 200, { ...pub, status: st.status, reason: st.reason || '' });
    }
    if (req.method === 'PUT') {
      const { id, k, data } = req.body || {};
      const cal = await loadForEdit(id, k);
      if (!cal) return send(res, 404, { error: 'Enlace inválido.' });
      const next = { ...cal, ...sanitize(data || {}), updatedAt: new Date().toISOString() };
      await writeJSON(calPath(id), next);
      return send(res, 200, { ok: true, updatedAt: next.updatedAt });
    }
    send(res, 405, { error: 'method' });
  } catch (e) {
    console.error(e);
    send(res, 500, { error: 'Error del servidor' });
  }
}
