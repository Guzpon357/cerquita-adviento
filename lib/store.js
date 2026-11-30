import { put, del, list } from '@vercel/blob';
import crypto from 'node:crypto';

const SECRET = process.env.SERVER_SECRET || process.env.BLOB_READ_WRITE_TOKEN || 'dev-secret';
function blobBase() {
  if (process.env.BLOB_BASE_URL) return process.env.BLOB_BASE_URL.replace(/\/$/, '');
  const m = /^vercel_blob_rw_([A-Za-z0-9]+)_/.exec(process.env.BLOB_READ_WRITE_TOKEN || '');
  return m ? `https://${m[1].toLowerCase()}.public.blob.vercel-storage.com` : '';
}
export const BASE = blobBase();
export const PRICE = 9.9;

export const sig = (s) => crypto.createHmac('sha256', SECRET).update(s).digest('hex').slice(0, 24);
export const hash = (s) => crypto.createHash('sha256').update(String(s)).digest('hex');

const ALPHA = 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export function rid(n) {
  const b = crypto.randomBytes(n);
  let o = '';
  for (let i = 0; i < n; i++) o += ALPHA[b[i] % ALPHA.length];
  return o;
}

export const calPath = (id) => `c/${id}-${sig('c' + id)}.json`;
export const statusPath = (id) => `s/${id}-${sig('s' + id)}.json`;
export const payPath = (id) => `p/${id}-${sig('p' + id)}.json`;

export async function readJSON(path) {
  const r = await fetch(`${BASE}/${path}?t=${Date.now()}`, { cache: 'no-store' });
  if (r.status === 404 || r.status === 403) return null;
  if (!r.ok) throw new Error('blob read ' + r.status);
  return r.json();
}

export async function writeJSON(path, data) {
  await put(path, JSON.stringify(data), {
    access: 'public',
    contentType: 'application/json',
    addRandomSuffix: false,
    allowOverwrite: true,
    cacheControlMaxAge: 60,
  });
}

export async function putMedia(path, buf, contentType) {
  const r = await put(path, buf, {
    access: 'public',
    contentType,
    addRandomSuffix: false,
    allowOverwrite: false,
    cacheControlMaxAge: 31536000,
  });
  return r.url;
}

export { del, list };

export const validId = (id) => typeof id === 'string' && /^[A-Za-z0-9]{6,20}$/.test(id);

export function limaToday() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Lima' }).format(new Date());
}

export async function loadForEdit(id, k) {
  if (!validId(id) || typeof k !== 'string' || k.length < 10) return null;
  const cal = await readJSON(calPath(id));
  if (!cal || cal.keyHash !== hash(k)) return null;
  return cal;
}

export async function getStatus(id) {
  return (await readJSON(statusPath(id))) || { status: 'draft' };
}

export function send(res, code, body) {
  res.status(code).setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(body));
}

const clip = (v, n) => (typeof v === 'string' ? v.slice(0, n) : '');
const okMedia = (u) => (typeof u === 'string' && BASE && u.startsWith(BASE + '/m/') ? u : '');
const okLink = (u) => {
  if (typeof u !== 'string' || !u.trim()) return '';
  try {
    const x = new URL(u.trim());
    return x.protocol === 'https:' ? x.toString().slice(0, 400) : '';
  } catch {
    return '';
  }
};

export const THEMES = ['noche', 'pino', 'cereza'];

export function sanitize(data) {
  const days = Array.from({ length: 24 }, (_, i) => {
    const d = (Array.isArray(data.days) && data.days[i]) || {};
    return {
      text: clip(d.text, 1500),
      photo: okMedia(d.photo),
      audio: okMedia(d.audio),
      link: okLink(d.link),
    };
  });
  return {
    to: clip(data.to, 40).trim(),
    from: clip(data.from, 40).trim(),
    intro: clip(data.intro, 500),
    theme: THEMES.includes(data.theme) ? data.theme : 'noche',
    days,
  };
}
