import { verifyMpPayment } from './pay.js';

export default async function handler(req, res) {
  try {
    const q = req.query || {};
    const b = req.body || {};
    const type = b.type || b.topic || q.type || q.topic;
    const pid = (b.data && b.data.id) || q['data.id'] || q.id;
    if (type === 'payment' && pid) await verifyMpPayment(pid);
  } catch (e) {
    console.error(e);
  }
  res.status(200).end('ok');
}
