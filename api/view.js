import { readJSON, calPath, getStatus, hash, validId, limaToday, send } from '../lib/store.js';

const DEMO_TEXTS = [
  'Primera puerta. Empieza diciembre y, aunque estemos lejos, quiero que cada día sientas que estoy cerquita. ❤️',
  'Vale por una videollamada larga, sin mirar el reloj.',
  '¿Te acuerdas de aquella vez que nos perdimos buscando el restaurante? Fue el mejor error del año.',
  'Hoy te toca descansar. Ponte tu pijama favorito y mira una película. Yo invito las canchitas (a la distancia).',
  'Tres cosas que admiro de ti: tu paciencia, tu risa y cómo cuidas a los demás.',
  'Canción del día: la que siempre cantamos desafinando en el carro.',
  'Vale por un desayuno hecho por mí cuando nos veamos.',
  'Hoy es el día de la Inmaculada. Feriado, así que nada de trabajo: solo cosas bonitas.',
  'Si cierras los ojos y piensas en la casa de la abuela, ¿qué olor sientes? Yo, a panetón con chocolate caliente.',
  'Faltan pocos días. Cuenta conmigo: 10, 9, 8…',
  'Un recuerdo: la primera vez que me hiciste reír tanto que me dolió la barriga.',
  'Hoy mándame una foto de lo que estás viendo ahora mismo. Yo te mando la mía.',
  'Vale por un abrazo de esos que duran más de diez segundos.',
  'Mitad de camino. Gracias por existir, de verdad.',
  'Receta secreta de la familia: el chocolate caliente lleva canela, clavo y mucho cariño.',
  'Lo que más extraño de estar cerca: las conversaciones sin motivo.',
  'Hoy sal a caminar diez minutos y piensa en algo que te haga ilusión del próximo año.',
  'Una pregunta: ¿cuál ha sido tu momento favorito de este año?',
  'Vale por elegir tú la película la próxima vez (sin quejas mías).',
  'Ya casi. La casa ya huele a Navidad y tu silla te está esperando.',
  'Lo que deseo para ti el próximo año: calma, salud y muchas razones para reír.',
  'Antevíspera. Prepara el pijama navideño.',
  'Mañana es Nochebuena. Esta noche duerme temprano, que mañana se celebra.',
  '¡Feliz Nochebuena! Esta es la puerta más grande porque es la más importante: estemos donde estemos, estamos juntos. Te quiero. 🎄',
];

function demo() {
  return {
    id: 'demo', to: 'Lucía', from: 'Andrés', theme: 'noche', year: 2026, preview: true, demo: true, paid: true,
    intro: 'Este diciembre cada mañana tienes una puerta nueva. Ábrelas una por día… o al menos inténtalo. 😉',
    today: limaToday(),
    days: DEMO_TEXTS.map((text, i) => ({ n: i + 1, open: true, text, photo: '', audio: '', link: '' })),
  };
}

export default async function handler(req, res) {
  try {
    const { id, k } = req.query;
    if (id === 'demo') return send(res, 200, demo());
    if (!validId(id)) return send(res, 404, { error: 'not_found' });
    const [cal, st] = await Promise.all([readJSON(calPath(id)), getStatus(id)]);
    if (!cal) return send(res, 404, { error: 'not_found' });
    const preview = typeof k === 'string' && k.length > 10 && hash(k) === cal.keyHash;
    const paid = st.status === 'paid';
    if (!paid && !preview) return send(res, 200, { locked: true, status: st.status, to: cal.to, from: cal.from, theme: cal.theme });
    const today = limaToday();
    const days = cal.days.map((d, i) => {
      const n = i + 1;
      const date = `${cal.year}-12-${String(n).padStart(2, '0')}`;
      const open = preview || today >= date;
      const empty = !d.text && !d.photo && !d.audio && !d.link;
      return open ? { n, open: true, empty, ...d } : { n, open: false };
    });
    send(res, 200, { id, to: cal.to, from: cal.from, intro: cal.intro, theme: cal.theme, year: cal.year, today, preview, paid, days });
  } catch (e) {
    console.error(e);
    send(res, 500, { error: 'server' });
  }
}
