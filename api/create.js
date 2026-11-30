import { rid, hash, calPath, writeJSON, sanitize, send, limaToday } from '../lib/store.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') return send(res, 405, { error: 'method' });
  try {
    const id = rid(10);
    const k = rid(24);
    const now = new Date().toISOString();
    const cal = {
      id,
      keyHash: hash(k),
      year: Number(limaToday().slice(0, 4)),
      createdAt: now,
      updatedAt: now,
      ...sanitize(req.body || {}),
    };
    await writeJSON(calPath(id), cal);
    send(res, 200, { id, k });
  } catch (e) {
    console.error(e);
    send(res, 500, { error: 'No se pudo crear. Intenta de nuevo.' });
  }
}
