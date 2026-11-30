import { loadForEdit, putMedia, rid, send } from '../lib/store.js';

const TYPES = {
  'image/jpeg': ['jpg', 1_800_000],
  'image/webp': ['webp', 1_800_000],
  'audio/webm': ['webm', 2_500_000],
  'audio/mp4': ['m4a', 2_500_000],
  'audio/ogg': ['ogg', 2_500_000],
  'audio/mpeg': ['mp3', 2_500_000],
};

export default async function handler(req, res) {
  if (req.method !== 'POST') return send(res, 405, { error: 'method' });
  try {
    const { id, k, mime, data } = req.body || {};
    const base = String(mime || '').split(';')[0];
    const t = TYPES[base];
    if (!t || typeof data !== 'string') return send(res, 400, { error: 'Tipo de archivo no permitido.' });
    const cal = await loadForEdit(id, k);
    if (!cal) return send(res, 404, { error: 'Enlace inválido.' });
    const buf = Buffer.from(data, 'base64');
    if (buf.length > t[1]) return send(res, 413, { error: 'Archivo muy pesado.' });
    const url = await putMedia(`m/${id}/${rid(16)}.${t[0]}`, buf, base);
    send(res, 200, { url });
  } catch (e) {
    console.error(e);
    send(res, 500, { error: 'No se pudo subir el archivo.' });
  }
}

export const config = { api: { bodyParser: { sizeLimit: '4mb' } } };
