export function rng(seedStr) {
  let h = 1779033703 ^ seedStr.length;
  for (let i = 0; i < seedStr.length; i++) { h = Math.imul(h ^ seedStr.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
  return () => { h = Math.imul(h ^ (h >>> 16), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
}

// Returns 24 tiles in display order: { n, size: ''|'w2'|'h2'|'big', color: 'c0'..'c4' }
export function layout(seed) {
  const r = rng(String(seed || 'x'));
  const order = Array.from({ length: 24 }, (_, i) => i + 1);
  for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  const others = order.filter((n) => n !== 24);
  const w2 = new Set(others.slice(0, 3));
  const h2 = new Set(others.slice(3, 5));
  let prev = '';
  return order.map((n) => {
    let color;
    do { color = 'c' + Math.floor(r() * 5); } while (color === prev);
    prev = color;
    const size = n === 24 ? 'big' : w2.has(n) ? 'w2' : h2.has(n) ? 'h2' : '';
    return { n, size, color };
  });
}

export function toast(msg, ms = 2600) {
  let t = document.querySelector('.toast');
  if (!t) { t = document.createElement('div'); t.className = 'toast'; document.body.append(t); }
  t.textContent = msg; t.classList.add('show');
  clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('show'), ms);
}

export function snow(count = 60) {
  const c = document.createElement('canvas'); c.className = 'snow'; document.body.prepend(c);
  const x = c.getContext('2d'); let w, h, flakes;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const init = () => {
    w = c.width = innerWidth * devicePixelRatio; h = c.height = innerHeight * devicePixelRatio;
    c.style.width = innerWidth + 'px'; c.style.height = innerHeight + 'px';
    flakes = Array.from({ length: count }, () => ({ x: Math.random() * w, y: Math.random() * h, r: (Math.random() * 1.8 + .6) * devicePixelRatio, s: Math.random() * .5 + .25, d: Math.random() * 6.28 }));
  };
  init(); addEventListener('resize', init);
  const tick = () => {
    x.clearRect(0, 0, w, h); x.fillStyle = 'rgba(255,255,255,.55)';
    for (const f of flakes) {
      if (!reduce) { f.y += f.s * devicePixelRatio; f.d += .01; f.x += Math.sin(f.d) * .3; if (f.y > h) { f.y = -5; f.x = Math.random() * w; } }
      x.beginPath(); x.arc(f.x, f.y, f.r, 0, 6.28); x.fill();
    }
    if (!reduce) requestAnimationFrame(tick);
  };
  tick();
}

export function embedFor(url) {
  try {
    const u = new URL(url);
    const host = u.hostname.replace(/^www\.|^m\./, '');
    if (host === 'youtube.com' && u.searchParams.get('v')) return { src: `https://www.youtube.com/embed/${u.searchParams.get('v')}`, h: 280 };
    if (host === 'youtu.be') return { src: `https://www.youtube.com/embed${u.pathname}`, h: 280 };
    if (host === 'youtube.com' && u.pathname.startsWith('/shorts/')) return { src: `https://www.youtube.com/embed/${u.pathname.split('/')[2]}`, h: 480 };
    if (host === 'open.spotify.com') return { src: `https://open.spotify.com/embed${u.pathname.replace(/^\/intl-[a-z]+/, '')}`, h: 152 };
  } catch {}
  return null;
}

export const el = (tag, attrs = {}, ...kids) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') e.className = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (v !== false && v != null) e.setAttribute(k, v);
  }
  for (const k of kids.flat()) if (k != null && k !== false) e.append(k.nodeType ? k : document.createTextNode(k));
  return e;
};
