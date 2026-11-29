// Receives the license request from finuff.com, checks it, forwards it to Zoho Forms and tells the page
// whether Zoho really accepted it. The browser cannot read Zoho's reply (no CORS), which is how a 400
// once showed "Request received" while the request was lost.
const ZF = 'https://forms.zohopublic.in/FINUFF/form/finufflicense/formperma/aZpE2r_NDwOn9KR3hB83GJxmOkr5d6iDVOVuxlOAwEI/records';
const PLANS = ['Trial (14 Days)', 'Pro (365 Days)', 'Max (2 Years)'];
const OSES = ['Windows', 'Mac', 'Linux'];
const ORIGINS = ['https://finuff.com', 'https://www.finuff.com'];

const reply = (obj, status = 200) => new Response(JSON.stringify(obj), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
const str = (v, max) => typeof v === 'string' && v.length <= max;

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (url.pathname !== '/api/license') return env.ASSETS.fetch(req);
    if (req.method !== 'POST') return reply({ ok: false, error: 'method' }, 405);
    const origin = req.headers.get('Origin');
    if (!ORIGINS.includes(origin) && url.hostname !== 'localhost') return reply({ ok: false, error: 'origin' }, 403);

    let b;
    try { b = await req.json(); } catch (_) { return reply({ ok: false, error: 'json' }, 400); }
    const name = (b.name || '').trim(), email = (b.email || '').trim(), phrase = (b.phrase || '').trim();
    const phone = String(b.phone || '').replace(/\D/g, '');
    const ok = str(b.name, 100) && name.length > 1 && str(b.email, 254) && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
      && (phone === '' || (phone.length >= 7 && phone.length <= 15))
      && PLANS.includes(b.plan) && OSES.includes(b.os) && str(b.phrase, 200) && phrase.length > 0
      && /^\d{2}-\d{2}-\d{4}$/.test(b.dob || '');
    if (!ok) return reply({ ok: false, error: 'invalid' }, 400);

    let z;
    try {
      z = await fetch(ZF, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ SingleLine: name, Email: email, PhoneNumber: phone, Checkbox: [b.plan], Checkbox1: [b.os], SingleLine1: phrase, Date1: b.dob }),
      });
    } catch (_) { return reply({ ok: false, error: 'upstream' }, 502); }
    // ponytail: status only; add a Zoho body check if a 200 ever turns out not to mean "saved"
    return z.ok ? reply({ ok: true }) : reply({ ok: false, error: 'zoho', status: z.status }, 502);
  },
};
