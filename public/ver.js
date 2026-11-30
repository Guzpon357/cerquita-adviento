import { layout, toast, snow, embedFor, el } from '/common.js';

const app = document.getElementById('app');
const modal = document.getElementById('modal');
const card = document.getElementById('card');
const id = location.pathname.split('/').filter(Boolean).pop();
const k = new URLSearchParams(location.search).get('k') || '';
const MONTH = 'diciembre';

const storeKey = `cerquita:opened:${id}`;
const opened = new Set(JSON.parse(localStorage.getItem(storeKey) || '[]'));
const saveOpened = () => { try { localStorage.setItem(storeKey, JSON.stringify([...opened])); } catch {} };

function daysUntil(today, year, n) {
  const a = new Date(today + 'T00:00:00Z'), b = new Date(Date.UTC(year, 11, n));
  return Math.round((b - a) / 86400000);
}

async function main() {
  snow();
  let data;
  try {
    const r = await fetch(`/api/view?id=${encodeURIComponent(id)}${k ? '&k=' + encodeURIComponent(k) : ''}`);
    data = await r.json();
    if (!r.ok) throw new Error(data.error);
  } catch {
    app.replaceChildren(el('div', { class: 'state' }, el('div', {}, el('h1', {}, 'No encontramos este calendario'), el('p', { class: 'tap' }, 'Revisa que el enlace esté completo.'), el('p', {}, el('a', { href: '/', class: 'btn sm' }, 'Ir a Cerquita')))));
    return;
  }
  document.documentElement.dataset.theme = data.theme || 'noche';
  if (data.locked) {
    app.replaceChildren(el('div', { class: 'state' }, el('div', {},
      el('p', { class: 'eyebrow' }, 'Casi listo'),
      el('h1', {}, `${data.from || 'Alguien'} está preparando algo para ${data.to || 'ti'}`),
      el('p', { class: 'tap' }, 'Este calendario todavía no está activo. Vuelve a abrir este enlace en un ratito. ✨'))));
    return;
  }
  renderIntro(data);
}

function renderIntro(data) {
  const env = el('button', { class: 'env', 'aria-label': 'Abrir el sobre' },
    el('div', { class: 'body' }), el('div', { class: 'flap' }),
    el('div', { class: 'seal' }, (data.to || '♥').trim().charAt(0).toUpperCase()),
    el('div', { class: 'name' }, data.to || ''));
  const intro = el('section', { class: 'intro' },
    el('p', { class: 'eyebrow' }, `Diciembre ${data.year || ''} ha llegado`),
    el('h1', {}, `${data.from || 'Alguien'} te dejó`, el('br'), 'algo dentro'),
    env, el('p', { class: 'tap' }, 'Toca el sello para abrir'));
  const cal = renderCalendar(data);
  app.replaceChildren(...(data.preview && !data.demo ? [el('div', { class: 'banner' }, 'Vista previa: tú ves todas las puertas abiertas. Quien lo reciba las abrirá día a día.')] : []), intro, cal);
  if (data.demo) app.prepend(el('div', { class: 'banner' }, 'Esto es un ejemplo. ', el('a', { href: '/crear' }, 'Crea el tuyo por S/ 9.90 →')));
  env.addEventListener('click', () => {
    env.classList.add('open');
    setTimeout(() => intro.classList.add('leave'), 650);
    setTimeout(() => { intro.remove(); cal.classList.add('show'); scrollTo(0, 0); }, 1200);
  }, { once: true });
}

function renderCalendar(data) {
  const byN = Object.fromEntries(data.days.map((d) => [d.n, d]));
  const grid = el('div', { class: 'grid' });
  for (const t of layout(data.id)) {
    const d = byN[t.n];
    const isOpened = d.open && opened.has(t.n);
    const btn = el('button', {
      class: ['tile', t.size, t.color, t.n === 24 ? 'gift' : '', d.open ? (isOpened ? 'opened' : 'ready') : 'locked'].join(' '),
      'aria-label': `Día ${t.n}`,
    },
      el('div', { class: 'back' }, d.open ? (d.photo ? '' : '✦') : ''),
      el('div', { class: 'door' }, el('span', { class: 'pat' }), String(t.n), d.open ? '' : el('span', { class: 'lock' }, '🔒')));
    if (d.open && d.photo) btn.querySelector('.back').style.backgroundImage = `url("${d.photo}")`;
    btn.addEventListener('click', () => {
      if (!d.open) {
        const n = daysUntil(data.today, data.year, t.n);
        btn.classList.remove('shake'); void btn.offsetWidth; btn.classList.add('shake');
        toast(n === 1 ? `Esta puerta se abre mañana 🤫` : `Paciencia… se abre el ${t.n} de ${MONTH} (faltan ${n} días)`);
        return;
      }
      if (!btn.classList.contains('opened')) {
        btn.classList.remove('ready'); btn.classList.add('opened');
        opened.add(t.n); saveOpened();
        setTimeout(() => showDay(d, data), 650);
      } else showDay(d, data);
    });
    grid.append(btn);
  }
  const openCount = data.days.filter((d) => d.open).length;
  return el('section', { class: 'cal' },
    el('div', { class: 'wrap' },
      el('header', {},
        el('p', { class: 'eyebrow' }, `Para ti, de ${data.from || ''}`),
        el('h1', {}, data.to || 'Para ti'),
        data.intro ? el('p', {}, data.intro) : null),
      grid,
      el('p', { class: 'meta' }, data.preview ? 'Vista previa · todas abiertas' : `${openCount} de 24 puertas disponibles · vuelve mañana por la siguiente`),
      el('p', { class: 'foot' }, '¿Quieres regalar uno así? ', el('a', { href: '/' }, 'Hazlo en Cerquita por S/ 9.90'))));
}

function showDay(d, data) {
  const kids = [
    el('button', { class: 'x', 'aria-label': 'Cerrar', onclick: close }, '✕'),
    el('div', { class: 'eyebrow', style: 'color:#9b6a1c' }, `${d.n} de ${MONTH}`),
    el('div', { class: 'num' }, String(d.n)),
  ];
  if (d.empty) {
    kids.push(el('p', { class: 'text' }, `Esta puerta todavía se está preparando ✨\n${data.from || 'Alguien'} te está guardando algo aquí. Vuelve un poquito más tarde.`));
  } else {
    if (d.photo) kids.push(el('img', { class: 'photo', src: d.photo, alt: `Foto del día ${d.n}` }));
    if (d.text) kids.push(el('p', { class: 'text' }, d.text));
    if (d.audio) kids.push(el('p', { class: 'hint', style: 'margin-top:16px' }, `🎙️ Nota de voz de ${data.from || ''}`), el('audio', { controls: '', src: d.audio, preload: 'none' }));
    if (d.link) {
      const em = embedFor(d.link);
      kids.push(em ? el('iframe', { src: em.src, height: em.h, allow: 'autoplay; encrypted-media; picture-in-picture', allowfullscreen: '', loading: 'lazy' })
        : el('p', { style: 'margin-top:16px' }, el('a', { class: 'btn sm dark', href: d.link, target: '_blank', rel: 'noopener' }, 'Abrir enlace sorpresa ↗')));
    }
    kids.push(el('p', { class: 'from' }, `— ${data.from || ''}`));
  }
  card.replaceChildren(...kids);
  modal.classList.add('show');
}

function close() {
  modal.classList.remove('show');
  card.querySelectorAll('audio').forEach((a) => a.pause());
  card.replaceChildren();
}
modal.addEventListener('click', (e) => { if (e.target === modal) close(); });
addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });

main();
