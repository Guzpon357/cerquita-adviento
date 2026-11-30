import { send, PRICE } from '../lib/store.js';
export default function handler(req, res) {
  send(res, 200, {
    price: PRICE,
    yapeNumber: process.env.YAPE_NUMBER || '',
    yapeName: process.env.YAPE_NAME || '',
    whatsapp: process.env.WHATSAPP || '',
    mp: Boolean(process.env.MP_ACCESS_TOKEN),
  });
}
