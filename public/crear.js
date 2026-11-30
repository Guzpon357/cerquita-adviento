import { el, toast } from '/common.js';

const app = document.getElementById('app');
const savedEl = document.getElementById('saved');
const qs = new URLSearchParams(location.search);
let id = qs.get('id');
let k = qs.get('k');
let cal = null;
let cfg = { price: 9.9, yapeNumber: '', yapeName: '', mp: false, whatsapp: '' };
let saveTimer = null, saving = false, dirty = false;

const IDEAS = [
  'Un mensaje para empezar diciembre juntos…', 'Vale por… (una cena, un abrazo, una videollamada)', 'Un recuerdo que nunca olvido es…',
  'Una canción que me recuerda a ti (pega el link abajo)', '3 cosas que admiro de ti…', 'Una foto nuestra que me encanta',
  'Un plan para cuando nos veamos…', 'Una pregunta para que me respondas hoy…', 'Lo que más extraño de ti es…',
  'Un chiste interno que solo tú entiendes', 'Una receta familiar para que la prepares', 'Graba una nota de voz cantando algo 🎤',
  'Un reto del día: mándame una foto de…', 'Gracias por…', 'Lo que te deseo para el próximo año…',
  'La primera vez que nos vimos…', 'Una película para ver hoy (y comentarla juntos)', 'Algo que nunca te he dicho…',
  'Un lugar al que quiero ir contigo…', 'Una foto antigua de la familia', 'Vale por un desayuno hecho por mí',
  'Cuenta regresiva: faltan pocos días…', 'Mañana es Nochebuena…', 'La puerta grande: tu mensaje más especial 🎄',
];

const fmtPrice = (p) => 'S/ ' + Number(p).toFixed(2);
const shareUrl = () => `${location.origin}/c/${id}`;
const editUrl = () => `${location.origin}/crear?id=${id}&k=${k}`;

async function api(path, opts = {}) {
  const r = await fetch(path, { ...opts, headers: { 'Content-Type': 'application/json', ...(opts.headers || {}) } });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || 'Ocurrió un error');
  return j;
}

async function init() {
  cfg = await api('/api/config').catch(() => cfg);
  if (!id || !k) {
    try {
      const last = JSON.parse(localStorage.getItem('cerquita:last') || 'null');
      if (last && last.id && last.k) return renderStart(last);
    } catch {}
    return renderStart(null);
  }
  try {
    cal = await api(`/api/edit?id=${encodeURIComponent(id)}&k=${encodeURIComponent(k)}`);
  } catch (e) {
    app.replaceChildren(el('div', { class: 'start' }, el('h1', {}, 'Enlace no válido'), el('p', {}, e.message), el('a', { class: 'btn dark', href: '/crear' }, 'Crear uno nuevo')));
    return;
  }
  try { localStorage.setItem('cerquita:last', JSON.stringify({ id, k, to: cal.to })); } catch {}
  const pid = qs.get('payment_id');
  if (pid && cal.status !== 'paid') {
    try { const v = await api('/api/pay', { method: 'POST', body: JSON.stringify({ method: 'mp-verify', id, paymentId: pid }) }); if (v.paid) cal.status = 'paid'; } catch {}
    history.replaceState(null, '', `/crear?id=${id}&k=${k}`);
  }
  renderEditor();
}

function renderStart(last) {
  const to = el('input', { type: 'text', maxlength: 40, placeholder: 'Ej: Lucía, Mamá, Abuelito Pepe' });
  const from = el('input', { type: 'text', maxlength: 40, placeholder: 'Ej: Andrés, Tu hija Cami' });
  const go = el('button', { class: 'btn block', style: 'margin-top:20px' }, 'Empezar mi calendario →');
  go.addEventListener('click', async () => {
    if (!to.value.trim() || !from.value.trim()) return toast('Escribe los dos nombres 🙂');
    go.disabled = true; go.textContent = 'Creando…';
    try {
      const j = await api('/api/create', { method: 'POST', body: JSON.stringify({ to: to.value, from: from.value }) });
      location.href = `/crear?id=${j.id}&k=${j.k}`;
    } catch (e) { toast(e.message); go.disabled = false; go.textContent = 'Empezar mi calendario →'; }
  });
  app.replaceChildren(el('div', { class: 'start' },
    last ? el('div', { class: 'linkbox', style: 'margin-bottom:18px' }, `Tienes un calendario en curso${last.to ? ' para ' + last.to : ''}. `, el('a', { href: `/crear?id=${last.id}&k=${last.k}` }, 'Seguir editándolo →')) : null,
    el('span', { class: 'step' }, 'Paso 1 de 3'),
    el('h1', {}, '¿Para quién es?'),
    el('p', { class: 'hint', style: 'font-size:15px' }, 'Lo armas gratis. Solo pagas ' + fmtPrice(cfg.price) + ' cuando quieras activarlo y compartirlo.'),
    el('label', {}, 'Su nombre (como aparecerá en el calendario)'), to,
    el('label', {}, 'Tu nombre'), from, go));
  to.focus();
}

function scheduleSave() {
  dirty = true; savedEl.textContent = 'Sin guardar…';
  clearTimeout(saveTimer); saveTimer = setTimeout(save, 1100);
}
async function save() {
  if (saving) { scheduleSave(); return; }
  saving = true; savedEl.textContent = 'Guardando…';
  try {
    await api('/api/edit', { method: 'PUT', body: JSON.stringify({ id, k, data: cal }) });
    dirty = false; savedEl.textContent = 'Guardado ✓';
  } catch (e) { savedEl.textContent = 'No se pudo guardar'; toast(e.message); }
  saving = false;
}
addEventListener('beforeunload', (e) => { if (dirty) { e.preventDefault(); e.returnValue = ''; } });

const filled = (d) => Boolean(d.text || d.photo || d.audio || d.link);

function renderEditor() {
  const field = (label, key, tag = 'input', extra = {}) => {
    const inp = el(tag, { type: 'text', ...extra });
    inp.value = cal[key] || '';
    inp.addEventListener('input', () => { cal[key] = inp.value; scheduleSave(); });
    return [el('label', {}, label), inp];
  };
  const themes = el('div', { class: 'themes' }, ...[['noche', 'Noche', '#0e1a2f', '#e0ad4f'], ['pino', 'Pino', '#11281f', '#b8433a'], ['cereza', 'Cereza', '#3d0d18', '#e8b65a']].map(([v, n, a, b]) => {
    const s = el('button', { class: 'sw' + (cal.theme === v ? ' on' : ''), type: 'button' }, el('i', { style: `background:linear-gradient(135deg,${a} 55%,${b} 55%)` }), n);
    s.addEventListener('click', () => { cal.theme = v; themes.querySelectorAll('.sw').forEach((x) => x.classList.remove('on')); s.classList.add('on'); scheduleSave(); });
    return s;
  }));

  const prog = el('i'); const progTxt = el('span');
  const updateProg = () => { const n = cal.days.filter(filled).length; prog.style.width = (n / 24 * 100) + '%'; progTxt.textContent = `${n} de 24 puertas con sorpresa`; };
  updateProg();

  const days = cal.days.map((d, i) => dayCard(d, i, updateProg));

  const payBox = el('section', { class: 'box pay', id: 'activar' });
  renderPay(payBox);

  const copyEdit = el('button', { class: 'btn sm ghost', type: 'button' }, 'Copiar enlace de edición');
  copyEdit.addEventListener('click', () => copy(editUrl(), 'Enlace de edición copiado'));

  app.replaceChildren(
    el('section', { class: 'box' },
      el('span', { class: 'step' }, 'Paso 1 · Portada'),
      el('h2', {}, `Para ${cal.to || '…'}`),
      el('div', { class: 'row2' }, el('div', {}, ...field('Para', 'to', 'input', { maxlength: 40 })), el('div', {}, ...field('De', 'from', 'input', { maxlength: 40 }))),
      ...field('Mensaje de bienvenida (opcional)', 'intro', 'textarea', { maxlength: 500, placeholder: 'Ej: Este diciembre cada mañana tienes una puerta nueva. Prometo que vale la pena esperar…' }),
      el('label', {}, 'Estilo'), themes,
      el('div', { class: 'linkbox' }, '🔑 Guarda tu enlace privado para seguir editando desde cualquier celular:', el('code', {}, editUrl()), copyEdit)),
    el('section', { class: 'box' },
      el('span', { class: 'step' }, 'Paso 2 · Las 24 puertas'),
      el('h2', {}, 'Llena cada día'),
      el('p', { class: 'hint' }, 'Texto, foto, nota de voz o una canción. No tienes que llenarlas todas hoy: puedes seguir agregando sorpresas durante diciembre, incluso después de activarlo.'),
      el('div', { class: 'prog' }, prog), el('div', { class: 'hint' }, progTxt),
      ...days),
    payBox);

  const prev = el('a', { class: 'btn ghost', href: `/c/${id}?k=${k}`, target: '_blank' }, 'Vista previa');
  prev.addEventListener('click', () => { if (dirty) save(); });
  const act = el('a', { class: 'btn', href: '#activar' }, cal.status === 'paid' ? 'Compartir' : 'Activar · ' + fmtPrice(cfg.price));
  document.querySelector('.bar')?.remove();
  document.body.append(el('div', { class: 'bar' }, el('div', { class: 'wrap' }, prev, act)));
  savedEl.textContent = 'Guardado ✓';
}

function dayCard(d, i, updateProg) {
  const n = i + 1;
  const sum = el('span', { class: 'sum' });
  const icons = el('span', { class: 'icons' });
  const det = el('details', { class: 'day' });
  const refresh = () => {
    det.classList.toggle('filled', filled(d));
    sum.textContent = d.text ? d.text.slice(0, 60) : (filled(d) ? '' : 'Vacía — toca para llenar');
    icons.textContent = (d.photo ? '📷' : '') + (d.audio ? '🎙️' : '') + (d.link ? '🎵' : '');
    updateProg();
  };
  const changed = () => { refresh(); scheduleSave(); };

  const ta = el('textarea', { maxlength: 1500, placeholder: IDEAS[i] });
  ta.value = d.text || '';
  ta.addEventListener('input', () => { d.text = ta.value; changed(); });
  const link = el('input', { type: 'url', placeholder: 'Link de YouTube, Spotify u otro (opcional)' });
  link.value = d.link || '';
  link.addEventListener('input', () => { d.link = link.value.trim(); changed(); });

  const media = el('div', { class: 'media' });
  const renderMedia = () => {
    media.replaceChildren();
    if (d.photo) media.append(el('img', { src: d.photo, alt: '' }), el('button', { class: 'rm', type: 'button', onclick: () => { d.photo = ''; renderMedia(); changed(); } }, 'Quitar foto'));
    if (d.audio) media.append(el('audio', { controls: '', src: d.audio }), el('button', { class: 'rm', type: 'button', onclick: () => { d.audio = ''; renderMedia(); changed(); } }, 'Quitar audio'));
  };
  renderMedia();

  const file = el('input', { type: 'file', accept: 'image/*', hidden: '' });
  const photoBtn = el('button', { class: 'tool', type: 'button', onclick: () => file.click() }, '📷 Foto');
  file.addEventListener('change', async () => {
    const f = file.files[0]; file.value = '';
    if (!f) return;
    photoBtn.disabled = true; photoBtn.textContent = 'Subiendo…';
    try { d.photo = await uploadImage(f); renderMedia(); changed(); }
    catch (e) { toast(e.message || 'No se pudo subir la foto'); }
    photoBtn.disabled = false; photoBtn.textContent = '📷 Foto';
  });

  const recBtn = el('button', { class: 'tool', type: 'button' }, '🎙️ Nota de voz');
  recBtn.addEventListener('click', () => toggleRecord(recBtn, async (blob, mime) => {
    recBtn.disabled = true; recBtn.textContent = 'Subiendo…';
    try { d.audio = await uploadBlob(blob, mime); renderMedia(); changed(); }
    catch (e) { toast(e.message || 'No se pudo subir el audio'); }
    recBtn.disabled = false; recBtn.textContent = '🎙️ Nota de voz';
  }));

  det.append(
    el('summary', {}, el('span', { class: 'n' }, String(n)), sum, icons),
    el('div', { class: 'inner' }, ta, el('div', { class: 'tools' }, photoBtn, recBtn, file), media, el('label', { style: 'font-weight:500' }, 'Canción o video'), link));
  refresh();
  return det;
}

// ---------- media ----------
const toB64 = (blob) => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1]); r.onerror = rej; r.readAsDataURL(blob); });

async function uploadBlob(blob, mime) {
  const data = await toB64(blob);
  const j = await api('/api/upload', { method: 'POST', body: JSON.stringify({ id, k, mime, data }) });
  return j.url;
}

async function uploadImage(file) {
  const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('Formato de imagen no soportado')); i.src = URL.createObjectURL(file); });
  const max = 1280; const s = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
  const c = document.createElement('canvas'); c.width = Math.round(img.naturalWidth * s); c.height = Math.round(img.naturalHeight * s);
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  URL.revokeObjectURL(img.src);
  const blob = await new Promise((res) => c.toBlob(res, 'image/jpeg', .82));
  return uploadBlob(blob, 'image/jpeg');
}

let rec = null;
async function toggleRecord(btn, done) {
  if (rec) { rec.stop(); return; }
  if (!navigator.mediaDevices || !window.MediaRecorder) return toast('Tu navegador no permite grabar audio');
  let stream;
  try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch { return toast('Necesitamos permiso para usar el micrófono'); }
  const mime = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/webm', 'audio/ogg'].find((m) => MediaRecorder.isTypeSupported(m)) || '';
  const chunks = [];
  rec = new MediaRecorder(stream, mime ? { mimeType: mime, audioBitsPerSecond: 48000 } : {});
  let secs = 0;
  const timer = setInterval(() => { secs++; btn.textContent = `⏹ Detener (${secs}s / 90s)`; if (secs >= 90) rec && rec.stop(); }, 1000);
  rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  rec.onstop = () => {
    clearInterval(timer); stream.getTracks().forEach((t) => t.stop());
    const type = (rec.mimeType || mime || 'audio/webm').split(';')[0];
    rec = null; btn.classList.remove('rec');
    if (secs < 1) { btn.textContent = '🎙️ Nota de voz'; return toast('Muy corto, intenta de nuevo'); }
    done(new Blob(chunks, { type }), type);
  };
  rec.start(); btn.classList.add('rec'); btn.textContent = '⏹ Detener (0s / 90s)';
}

// ---------- payment ----------
function copy(text, msg) {
  (navigator.clipboard?.writeText(text) || Promise.reject()).then(() => toast(msg)).catch(() => prompt('Copia este enlace:', text));
}

let pollT = null;
function renderPay(box) {
  clearTimeout(pollT);
  const st = cal.status;
  const head = [el('span', { class: 'step' }, 'Paso 3 · Activar y compartir')];

  if (st === 'paid') {
    const msg = `🎁 ${cal.to}, te preparé un calendario de adviento. Abre una puerta cada día de diciembre: ${shareUrl()}`;
    box.replaceChildren(...head, el('h2', {}, '¡Tu calendario está activo! 🎉'),
      el('div', { class: 'status paid' }, 'Envíale este enlace a ', el('b', {}, cal.to || 'tu persona especial'), '. Cada día se abrirá una puerta nueva.'),
      el('div', { class: 'linkbox' }, 'Enlace para regalar:', el('code', {}, shareUrl())),
      el('div', { class: 'share' },
        el('button', { class: 'btn', type: 'button', onclick: () => copy(shareUrl(), 'Enlace copiado') }, 'Copiar enlace'),
        el('a', { class: 'btn dark', href: 'https://wa.me/?text=' + encodeURIComponent(msg), target: '_blank', rel: 'noopener' }, 'Enviar por WhatsApp')),
      el('p', { class: 'hint', style: 'margin-top:12px' }, 'Puedes seguir editando las puertas que aún no se han abierto. Los cambios aparecen solos.'));
    return;
  }

  if (st === 'pending') {
    box.replaceChildren(...head, el('h2', {}, 'Estamos verificando tu pago'),
      el('div', { class: 'status pending' }, '⏳ Recibimos tu número de operación. Normalmente lo activamos en pocos minutos. Esta página se actualiza sola.'),
      cfg.whatsapp ? el('p', { class: 'hint' }, '¿Apurado? ', el('a', { href: `https://wa.me/${cfg.whatsapp.replace(/\D/g, '')}?text=${encodeURIComponent('Hola, ya yapeé mi calendario Cerquita: ' + id)}`, target: '_blank' }, 'Escríbenos por WhatsApp')) : null);
    const poll = async () => {
      try { const j = await api(`/api/edit?id=${id}&k=${k}`); if (j.status !== 'pending') { cal.status = j.status; cal.reason = j.reason; renderPay(box); renderBarLabel(); return; } } catch {}
      pollT = setTimeout(poll, 15000);
    };
    pollT = setTimeout(poll, 15000);
    return;
  }

  const kids = [...head, el('h2', {}, 'Actívalo para regalarlo'),
    el('div', { class: 'price' }, fmtPrice(cfg.price), ' ', el('small', {}, 'pago único · sin suscripción')),
    el('p', { class: 'hint' }, 'Incluye las 24 puertas con fotos, notas de voz y canciones, y edición durante todo diciembre.')];
  if (st === 'rejected') kids.push(el('div', { class: 'status rejected' }, '❌ No pudimos confirmar tu pago: ', cal.reason || '', ' Revisa los datos e inténtalo otra vez.'));

  if (cfg.mp) {
    const b = el('button', { class: 'btn block', type: 'button', style: 'margin-top:14px' }, 'Pagar con tarjeta o Yape (Mercado Pago)');
    b.addEventListener('click', async () => {
      b.disabled = true; b.textContent = 'Abriendo…';
      try { await save(); const j = await api('/api/pay', { method: 'POST', body: JSON.stringify({ method: 'mp', id, k }) }); location.href = j.url; }
      catch (e) { toast(e.message); b.disabled = false; b.textContent = 'Pagar con tarjeta o Yape (Mercado Pago)'; }
    });
    kids.push(b);
  }

  if (cfg.yapeNumber) {
    const op = el('input', { type: 'tel', inputmode: 'numeric', placeholder: 'Ej: 01234567', maxlength: 20 });
    const name = el('input', { type: 'text', placeholder: 'Nombre que aparece en tu Yape', maxlength: 60 });
    const phone = el('input', { type: 'tel', placeholder: 'Tu WhatsApp (opcional, para avisarte)', maxlength: 20 });
    const send = el('button', { class: 'btn yape block', type: 'button', style: 'margin-top:14px' }, 'Ya yapeé, activar mi calendario');
    send.addEventListener('click', async () => {
      send.disabled = true; send.textContent = 'Enviando…';
      try {
        await save();
        const j = await api('/api/pay', { method: 'POST', body: JSON.stringify({ method: 'yape', id, k, op: op.value, name: name.value, phone: phone.value }) });
        cal.status = j.status; renderPay(box); renderBarLabel();
      } catch (e) { toast(e.message); send.disabled = false; send.textContent = 'Ya yapeé, activar mi calendario'; }
    });
    kids.push(el('div', { class: 'yapebox' },
      el('b', {}, cfg.mp ? 'O paga directo con Yape' : 'Paga con Yape o Plin'),
      el('ol', {},
        el('li', {}, 'Yapea ', el('b', {}, fmtPrice(cfg.price)), ' a:', el('div', { class: 'num' }, cfg.yapeNumber), cfg.yapeName ? el('div', { class: 'hint' }, cfg.yapeName) : null),
        el('li', {}, 'Copia el ', el('b', {}, 'número de operación'), ' que aparece en tu constancia y pégalo aquí.')),
      el('label', {}, 'Número de operación'), op,
      el('label', {}, 'Tu nombre'), name,
      el('label', {}, 'WhatsApp'), phone, send));
  }

  if (!cfg.mp && !cfg.yapeNumber) kids.push(el('div', { class: 'status pending' }, 'Los pagos se habilitan en unos minutos. Tu calendario queda guardado: vuelve con tu enlace de edición.'));
  box.replaceChildren(...kids);
}

function renderBarLabel() {
  const a = document.querySelector('.bar .btn:not(.ghost)');
  if (a) a.textContent = cal.status === 'paid' ? 'Compartir' : cal.status === 'pending' ? 'Verificando pago…' : 'Activar · ' + fmtPrice(cfg.price);
}

init();
