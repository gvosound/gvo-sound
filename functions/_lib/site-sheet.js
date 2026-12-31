// The site manager: tabs in GVO's form sheet that Cory and Ashley edit, read by the site.
//
// Apps Script (apps-script/FormSubmissions.gs, action "site") returns every manager tab as rows keyed by
// column name, plus the photos in the "GVO site photos" Drive folder. normalize() turns those rows into the
// same shapes the page keeps in its own code (EVENTS, TEAM, REL, ROOMS faq, SHOP_HRS, PDESC and the rest).
// A tab that's missing, empty or unreadable is left out, and the page keeps its own copy for that section.
//
// Columns are found by name, so moving a column or adding a new one never breaks the site.
// getSite() keeps a fresh copy for 5 minutes and a backup for 7 days, so a page never waits on Google
// once the cache is warm, and a Google outage shows the last good copy.

const FRESH = 300, STALE = 7 * 86400, WAIT_MS = 1500;
const KEY_FRESH = 'https://gvo-cache.internal/site/fresh', KEY_STALE = 'https://gvo-cache.internal/site/stale';

// Text from a cell, made safe to drop into the page's HTML.
const clean = v => String(v == null ? '' : v).replace(/^'/, '').trim();
const safe = v => clean(v).replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const yes = v => v === true || /^(true|yes|y|x|✓)$/i.test(clean(v));
const handle = v => clean(v).replace(/^@/, '').replace(/^https?:\/\/(www\.)?instagram\.com\//i, '').replace(/\/.*$/, '');
const num = (v, d = 999) => { const n = parseFloat(clean(v)); return isFinite(n) ? n : d; };
export const slug = s => clean(s).toLowerCase().replace(/&/g, ' and ').replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

// "9:30 PM", "9:30PM", "2:00 AM" -> "9:30 PM", "2 AM"
function time(v) {
  const m = clean(v).toUpperCase().match(/^(\d{1,2})(?::(\d{2}))?\s*([AP])\.?M\.?$/);
  if (!m) return clean(v);
  return `${+m[1]}${m[2] && m[2] !== '00' ? ':' + m[2] : ''} ${m[3]}M`;
}
// "2026-12-31", "Dec 31, 2026", "12/31/2026" -> "2026-12-31"
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
export function isoDate(v) {
  const s = clean(v);
  let m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (m) return `${m[3]}-${m[1].padStart(2, '0')}-${m[2].padStart(2, '0')}`;
  m = s.match(/^([a-z]{3})[a-z]*\.?\s+(\d{1,2}),?\s+(\d{4})$/i);
  if (m && MONTHS.includes(m[1].toLowerCase())) return `${m[3]}-${String(MONTHS.indexOf(m[1].toLowerCase()) + 1).padStart(2, '0')}-${m[2].padStart(2, '0')}`;
  return '';
}
const list = v => clean(v).split(/\s*(?:\n|·)\s*/).map(safe).filter(Boolean);

// A photo cell: a file in the Drive folder wins, otherwise it's one of the site's own photos (its short name).
function photo(v, photos) {
  const s = clean(v);
  if (!s) return '';
  const id = photos[s.toLowerCase()];
  if (id) return '/api/photo/' + id;
  return s.replace(/\.(webp|jpe?g|png|heic)$/i, '').replace(/[^\w-]/g, '');
}

// Product descriptions: a blank line starts a new paragraph, lines starting with "- " become a list,
// and @handles link to Instagram.
export function descHTML(v) {
  const ig = t => t.replace(/(^|[\s(])@([A-Za-z0-9._]{2,30})\b/g, (m, pre, h) => `${pre}<a href="https://www.instagram.com/${h.toLowerCase()}" target="_blank" rel="noopener">@${h}</a>`);
  const out = [];
  for (const block of clean(v).replace(/\r/g, '').split(/\n\s*\n/)) {
    const lines = block.split('\n').map(l => l.trim()).filter(Boolean);
    let ul = [];
    const flush = () => { if (ul.length) { out.push('<ul>' + ul.map(x => `<li>${ig(safe(x))}</li>`).join('') + '</ul>'); ul = []; } };
    let para = [];
    const flushP = () => { if (para.length) { out.push(`<p>${ig(safe(para.join(' ')))}</p>`); para = []; } };
    for (const l of lines) {
      if (/^[-•]\s+/.test(l)) { flushP(); ul.push(l.replace(/^[-•]\s+/, '')); }
      else { flush(); para.push(l); }
    }
    flushP(); flush();
  }
  return out.join('');
}

const ROOM = { all: 'all', photo: 'photo', recording: 'rec', rec: 'rec', content: 'pod', podcast: 'pod' };
const roomKey = v => ROOM[clean(v).toLowerCase().split(/\s/)[0]] || '';
const PAGE = { recording: 'recording-studio', photo: 'photo-studio', content: 'content-studio', podcast: 'content-studio' };
const DAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];

export function normalize(raw) {
  const tabs = (raw && raw.tabs) || {}, photos = {};
  Object.entries((raw && raw.photos) || {}).forEach(([k, id]) => { if (/^[\w-]{10,}$/.test(id)) photos[k.toLowerCase()] = id; });
  const rows = name => (Array.isArray(tabs[name]) ? tabs[name] : []);
  const out = {};

  // Events: ticked rows with a name and a date.
  const events = rows('Events').filter(r => yes(r['Show']) && clean(r['Event name']) && isoDate(r['Date'])).map(r => {
    const e = { t: safe(r['Event name']), d: isoDate(r['Date']) };
    const st = time(r['Starts']), en = time(r['Ends']);
    if (st) e.tm = en ? `${st} – ${en}` : st;
    e.v = safe(r['Venue']); e.a = safe(r['Street address']); e.c = safe(r['City, state']);
    const link = clean(r['Ticket or RSVP link']);
    const eb = link.match(/^https?:\/\/(?:www\.)?eventbrite\.com\/e\/([\w-]+)/i);
    if (eb) e.u = eb[1]; else if (/^https?:\/\//i.test(link)) e.url = link;
    if (clean(r['Button says'])) e.cta = safe(r['Button says']);
    if (clean(r['Top line'])) e.k = safe(r['Top line']);
    const fl = photo(r['Flyer photo'], photos); if (fl) e.fl = fl;
    if (clean(r['Details line'])) e.lu = safe(r['Details line']);
    if (clean(r['Note under the details'])) e.x = safe(r['Note under the details']);
    const tags = list(r['Tags']); if (tags.length) e.tags = tags;
    const crew = [['Presented by', 'Presented by'], ['Sounds', 'Sounds'], ['Hosts', 'Hosts'], ['Photos', 'Photos']]
      .filter(([col]) => clean(r[col])).map(([col, label]) => [label, safe(r[col])]);
    if (crew.length) e.crew = crew;
    return e;
  });
  if (events.length) out.events = events;

  // Team: ticked rows, in Order.
  const team = rows('Team').filter(r => yes(r['Show']) && clean(r['Name on the site']) && roomKey(r['Room']))
    .sort((a, b) => num(a['Order']) - num(b['Order'])).map(r => {
      const m = { n: safe(r['Name on the site']) };
      if (clean(r['Also known as'])) m.aka = safe(r['Also known as']);
      m.r = safe(r['Role']);
      const ig = handle(r['Instagram']); if (ig) m.ig = ig;
      const img = photo(r['Photo'], photos); if (img) m.img = img;
      m.g = roomKey(r['Room']);
      const also = roomKey(r['Also works in']); if (also && also !== 'all' && also !== m.g) m.also = also;
      if (/^https?:\/\//i.test(clean(r['Their own booking link']))) m.bk = clean(r['Their own booking link']);
      if (m.g === 'all') m.own = 1;
      return m;
    });
  if (team.length) out.team = team;

  // Music: ticked rows with a cover and a Spotify link, in Order.
  let featured = '', hero = '';
  // A song needs its cover photo: the music page and the song's own page are built around it.
  const rel = rows('Music').filter(r => yes(r['Show']) && clean(r['Song or project']) && clean(r['Cover photo']) && /open\.spotify\.com\/(track|album)\/\w+/.test(clean(r['Spotify link'])))
    .sort((a, b) => num(a['Order']) - num(b['Order'])).map(r => {
      const sp = clean(r['Spotify link']).match(/open\.spotify\.com\/(track|album)\/(\w+)/);
      const x = { id: slug(r['Song or project']), t: safe(r['Song or project']), a: safe(r['Artist']) };
      const c = photo(r['Cover photo'], photos); if (c) x.c = c;
      x.k = sp[1]; x.sp = sp[2]; x.tag = safe(r['Type']) || 'Single';
      if (clean(r['Preview clip'])) x.pv = clean(r['Preview clip']).replace(/[^\w-]/g, '');
      if (yes(r['Made at GVO for another artist'])) x.ext = 1;
      if (yes(r['Top of the music page']) && !featured) featured = x.id;
      if (yes(r['Home page player']) && !hero) hero = x.id;
      return x;
    });
  if (rel.length) out.music = { rel, featured: featured || rel[0].id, hero: hero || featured || rel[0].id };

  // FAQs: ticked rows per studio page, in Order.
  const faq = {};
  rows('FAQs').filter(r => yes(r['Show']) && clean(r['Question']) && clean(r['Answer'])).sort((a, b) => num(a['Order']) - num(b['Order'])).forEach(r => {
    const page = PAGE[clean(r['Page']).toLowerCase().split(/\s/)[0]];
    if (!page) return;
    const q = [safe(r['Question']), safe(r['Answer'])];
    if (yes(r['Holiday season only'])) q.push('season');
    (faq[page] = faq[page] || []).push(q);
  });
  if (Object.keys(faq).length) out.faq = faq;

  // Hours: the shop's hours for each day. A day is used only when it reads cleanly.
  const shopHrs = {};
  rows('Hours').forEach(r => {
    const d = DAYS.indexOf(clean(r['Day']).toLowerCase());
    if (d < 0) return;
    const o = clean(r['Shop opens']), c = clean(r['Shop closes']);
    if (/^closed$/i.test(o) || /^closed$/i.test(c)) { shopHrs[d] = 'Closed'; return; }
    const a = time(o), b = time(c), ok = t => /^\d{1,2}(:\d{2})? [AP]M$/.test(t);
    if (ok(a) && ok(b)) shopHrs[d] = `${a.replace(' ', '')} – ${b.replace(' ', '')}`;
  });
  if (Object.keys(shopHrs).length === 7) out.shopHrs = shopHrs;

  // Special dates: one-off shop hours and a note.
  const dates = rows('Special dates').filter(r => isoDate(r['Date']) && (clean(r['Shop hours']) || clean(r['Note on the site'])) && !/^example/i.test(clean(r['What'])))
    .map(r => ({ d: isoDate(r['Date']), what: safe(r['What']), shop: safe(r['Shop hours']), note: safe(r['Note on the site']) }));
  out.dates = dates; // an empty list is a real answer: no special dates

  // Shop extras: badge and description by the product's Square name.
  const extras = rows('Shop extras').filter(r => clean(r['Product, as named in Square'])).map(r => ({
    n: clean(r['Product, as named in Square']),
    flag: ({ new: 'New', restocked: 'Restocked' })[clean(r['Badge']).toLowerCase()] || '',
    desc: clean(r['Description']) ? descHTML(r['Description']) : '',
  }));
  if (extras.length) out.extras = extras;

  // Studio info: the settings that are safe to change from a cell.
  const info = {};
  rows('Studio info').forEach(r => {
    const k = clean(r['Setting']).toLowerCase(), v = clean(r['Value']);
    if (!v) return;
    if (k === 'booking policy') info.policy = safe(v);
    if (k === 'travel email' && /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(v)) info.travelEmail = v.toLowerCase();
  });
  if (Object.keys(info).length) out.info = info;
  return out;
}

async function readSheet(env) {
  if (!env.FORMS_URL || !env.FORMS_SECRET) return null;
  const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), 15000);
  try {
    const r = await fetch(env.FORMS_URL, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: ctl.signal,
      body: JSON.stringify({ secret: env.FORMS_SECRET, action: 'site' }),
    });
    const j = await r.json().catch(() => null);
    if (!j || !j.ok || !j.tabs) { console.log('site sheet: no tabs', j && j.error); return null; }
    return normalize(j);
  } catch (e) { console.log('site sheet: read failed', e && e.message); return null; }
  finally { clearTimeout(timer); }
}

async function store(data) {
  const body = JSON.stringify({ at: Date.now(), data });
  await Promise.all([
    caches.default.put(new Request(KEY_FRESH), new Response(body, { headers: { 'Cache-Control': `max-age=${FRESH}` } })),
    caches.default.put(new Request(KEY_STALE), new Response(body, { headers: { 'Cache-Control': `max-age=${STALE}` } })),
  ]);
}

// The site manager's content, or null when it has never been read. Never throws.
export async function getSite(env, waitUntil) {
  try {
    const fresh = await caches.default.match(new Request(KEY_FRESH));
    if (fresh) return (await fresh.json()).data;
    const stale = await caches.default.match(new Request(KEY_STALE));
    const refresh = readSheet(env).then(d => (d ? store(d).then(() => d) : null));
    waitUntil && waitUntil(refresh.catch(() => null));
    if (stale) return (await stale.json()).data;
    // Nothing kept yet: wait a moment for Google, then let the page use its own copy. The read carries on.
    return await Promise.race([refresh, new Promise(r => setTimeout(() => r(null), WAIT_MS))]);
  } catch (e) { console.log('site sheet:', e && e.message); return null; }
}

// For the page: a script tag that hands the content to the page before its own code runs.
export const siteScript = data => data ? `<script>window.GVO_SHEET=${JSON.stringify(data).replace(/</g, '\\u003c').replace(/\u2028|\u2029/g, '')}</script>` : '';
