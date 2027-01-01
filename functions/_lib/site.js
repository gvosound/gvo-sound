// Turns the site manager Sheet (as apps-script/SiteManager.gs sends it) into the shapes index.html already uses.
// Each tab is its own piece: a tab that is missing, empty or unreadable comes back as null, and the page keeps
// its built-in copy of that part. Columns are read by their name in row 2 of the Sheet.

const s = (v, n = 2000) => String(v == null ? '' : v).replace(/^'/, '').trim().slice(0, n);
const yes = v => v === true || /^(true|yes|y|x)$/i.test(s(v));
const num = v => { const n = parseFloat(s(v)); return Number.isFinite(n) ? n : 9999; };
const https = v => (/^https:\/\/[^\s<>"]+$/i.test(s(v)) ? s(v) : '');
const handle = v => s(v, 60).replace(/^https?:\/\/(www\.)?instagram\.com\//i, '').replace(/^@/, '').replace(/[/?#].*$/, '');
const slug = t => s(t).toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/['’!?.]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);
// A photo already on the site is its short name (t_cory). A new one from the Drive photos folder keeps its file name (dym.jpg).
const photo = v => { const x = s(v, 300); return /^https:\/\//i.test(x) ? x : /\.(jpe?g|png|webp)$/i.test(x) ? x.replace(/[^\w .\-]/g, '') : x.replace(/[^a-z0-9_\-]/gi, ''); };
const byOrder = (a, b) => num(a.Order) - num(b.Order);
const shown = rows => rows.filter(r => yes(r.Show));

const MON = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
// "Jan 16, 2027", "January 16, 2027", "1/16/2027" or "2027-01-16" -> "2027-01-16". Anything else -> "".
export function isoDate(v) {
  const x = s(v, 40);
  let m = x.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (m) return `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`;
  m = x.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (m) return `${m[3]}-${m[1].padStart(2, '0')}-${m[2].padStart(2, '0')}`;
  m = x.match(/^([A-Za-z]{3})[a-z]*\.?\s+(\d{1,2}),?\s+(\d{4})$/);
  if (m && MON[m[1].toLowerCase()]) return `${m[3]}-${String(MON[m[1].toLowerCase()]).padStart(2, '0')}-${m[2].padStart(2, '0')}`;
  return '';
}
// "10:00 PM" -> "10 PM", "9:30 pm" -> "9:30 PM". The site writes event times this way.
export function shortTime(v) {
  const m = s(v, 20).match(/^(\d{1,2})(?::(\d{2}))?\s*([ap])\.?m?\.?$/i);
  if (!m) return s(v, 20);
  return m[1] + (m[2] && m[2] !== '00' ? ':' + m[2] : '') + ' ' + m[3].toUpperCase() + 'M';
}
const shopTime = v => shortTime(v).replace(' ', '');

const ROOM = { all: 'all', photo: 'photo', 'photo studio': 'photo', recording: 'rec', 'recording studio': 'rec', content: 'pod', 'content studio': 'pod', podcast: 'pod' };
const room = v => ROOM[s(v).toLowerCase()] || '';

function team(rows) {
  return shown(rows).sort(byOrder).filter(r => s(r['Name on the site'])).map(r => {
    const m = { n: s(r['Name on the site'], 80), r: s(r.Role, 80), g: room(r.Room) || 'rec' };
    const aka = s(r['Also known as'], 80), ig = handle(r.Instagram), img = photo(r.Photo), also = room(r['Also works in']), bk = https(r['Their own booking link']);
    if (aka) m.aka = aka;
    if (ig) m.ig = ig;
    if (img) m.img = img;
    if (also && also !== m.g) m.also = also;
    if (bk) m.bk = bk;
    if (m.g === 'all') m.own = 1;
    return m;
  });
}

function events(rows) {
  return shown(rows).map(r => {
    const d = isoDate(r.Date);
    if (!d || !s(r['Event name'])) return null;
    const e = { t: s(r['Event name'], 140), d, v: s(r.Venue, 120), a: s(r['Street address'], 160), c: s(r['City, state'], 80) };
    const st = shortTime(r.Starts), en = shortTime(r.Ends);
    e.tm = st && en ? `${st} – ${en}` : st || '';
    const url = https(r['Ticket or RSVP link']);
    if (url) e.url = url;
    const opt = { cta: 'Button says', k: 'Top line', lu: 'Details line', x: 'Note under the details' };
    Object.entries(opt).forEach(([k, col]) => { const v = s(r[col], 400); if (v) e[k] = v; });
    const fl = photo(r['Flyer photo']);
    if (fl) e.fl = fl;
    const tags = s(r.Tags, 400).split(/\s*·\s*/).filter(Boolean);
    if (tags.length) e.tags = tags;
    const crew = ['Presented by', 'Sounds', 'Hosts', 'Photos'].map(k => [k, s(r[k], 200)]).filter(c => c[1]);
    if (crew.length) e.crew = crew;
    return e;
  }).filter(Boolean);
}

// Spotify links: open.spotify.com/track/ID or /album/ID (with or without /intl-xx/ and ?si=...).
const spotify = v => { const m = s(v).match(/open\.spotify\.com\/(?:intl-[a-z]+\/)?(track|album|artist)\/([A-Za-z0-9]{22})/); return m ? { k: m[1], id: m[2] } : null; };
const appleId = v => { const m = s(v).match(/music\.apple\.com\/.*?\/(\d{6,})(?:\?|$)/); return m ? m[1] : ''; };
const ytId = v => { const m = s(v).match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|shorts\/|live\/))([\w-]{11})/); return m ? m[1] : ''; };
const ytHandle = v => { const m = s(v).match(/youtube\.com\/(@[\w.\-]+)/); return m ? m[1] : /^@[\w.\-]+$/.test(s(v)) ? s(v) : ''; };

function music(rows) {
  const out = [], seen = new Set();
  let featured = '', hero = '';
  shown(rows).sort(byOrder).forEach(r => {
    const t = s(r['Song or project'], 120), sp = spotify(r['Spotify link']), am = https(r['Apple Music link']), yt = https(r['YouTube link']);
    if (!t || !photo(r['Cover photo']) || !(sp || am || yt)) return;
    let id = slug(t) || 'song';
    while (seen.has(id)) id += '-2';
    seen.add(id);
    const x = { id, t, a: s(r.Artist, 160), c: photo(r['Cover photo']), tag: s(r.Type, 40) };
    if (sp && sp.k !== 'artist') { x.k = sp.k; x.sp = sp.id; }
    if (am) x.am = am;
    if (yt) x.yt = yt;
    if (yes(r['Made at GVO for another artist'])) x.ext = 1;
    if (!featured && yes(r['Top of the music page'])) featured = id;
    if (!hero && yes(r['Home page player'])) hero = id;
    out.push(x);
  });
  return out.length ? { rel: out, featured: featured || out[0].id, hero: hero || featured || out[0].id } : null;
}

function artists(rows) {
  return shown(rows).sort(byOrder).filter(r => s(r.Artist)).map(r => {
    const a = { n: s(r.Artist, 80), r: s(r['One line about them'], 200) };
    const sp = spotify(r['Spotify link']), am = appleId(r['Apple Music link']), yt = ytHandle(r['YouTube channel']), ig = handle(r.Instagram), img = photo(r.Photo);
    if (sp && sp.k === 'artist') a.sp = 'artist/' + sp.id;
    if (am) a.am = am;
    if (yt) a.yt = yt;
    if (ig) a.ig = ig;
    if (img) a.img = img;
    const live = ytId(r['Live at GVO video']);
    if (live) a.live = { id: live, t: s(r['Live video title'], 120) || 'Live at GVO', s: 'Live performance at GVO' };
    const songs = s(r['Songs made at GVO'], 4000).split(/\n+/).map(l => {
      const m = l.match(/^(.*?):\s*(https?:\/\/\S+)/), sp2 = m && spotify(m[2]);
      return m && sp2 && sp2.k === 'track' ? [s(m[1], 120), sp2.id] : null;
    }).filter(Boolean);
    if (songs.length) { a.songs = songs; const from = s(r['Album for those songs'], 120); if (from) a.songsFrom = from; }
    return a;
  });
}

const DAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
function hours(rows) {
  const h = {};
  rows.forEach(r => {
    const d = DAYS.indexOf(s(r.Day).toLowerCase());
    if (d < 0) return;
    const o = s(r['Shop opens']), c = s(r['Shop closes']);
    h[d] = /closed/i.test(o + c) || !o ? 'Closed' : `${shopTime(o)} – ${shopTime(c)}`;
  });
  return Object.keys(h).length === 7 ? h : null;
}

function specialDates(rows) {
  return rows.map(r => {
    const d = isoDate(r.Date);
    if (!d) return null;
    const hrs = s(r['Shop hours'], 60);
    return { d, what: s(r.What, 80), hrs: /closed/i.test(hrs) ? 'Closed' : hrs.replace(/(\d)\s*([AP]M)/gi, (m, n, ap) => n + ap.toUpperCase()).replace(/\s*-\s*/, ' – ') || 'Closed', note: s(r['Note on the site'], 200) };
  }).filter(Boolean);
}

const PAGE = { 'recording studio': 'recording-studio', 'photo studio': 'photo-studio', 'content studio': 'content-studio', 'girls night': 'girls-night', 'studio party': 'girls-night' };
function faqs(rows) {
  const out = {};
  shown(rows).sort(byOrder).forEach(r => {
    const p = PAGE[s(r.Page).toLowerCase()], q = s(r.Question, 300), a = s(r.Answer, 1500);
    if (!p || !q || !a) return;
    (out[p] = out[p] || []).push(yes(r['Holiday season only']) ? [q, a, 'season'] : [q, a]);
  });
  return Object.keys(out).length ? out : null;
}

function studio(rows) {
  const o = {};
  rows.forEach(r => {
    const k = s(r.Setting).toLowerCase(), v = s(r.Value, 600);
    if (!v) return;
    if (k === 'booking policy') o.policy = v;
    if (k === 'travel email' && /^[^\s@]+@gvosound\.com$/i.test(v)) o.travelEmail = v;
  });
  return o;
}

// Shop descriptions: a blank line between paragraphs, "- " starts a list line, @handles link to Instagram.
const esc = t => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
export function descHTML(text) {
  const ig = t => t.replace(/(^|[\s(])@([A-Za-z0-9._]{2,30})(?=$|[\s),.!?])/g, (m, pre, h) => `${pre}<a href="https://www.instagram.com/${h.replace(/\.$/, '').toLowerCase()}" target="_blank" rel="noopener">@${h}</a>`);
  return s(text, 4000).split(/\n\s*\n/).map(block => {
    const lines = block.split('\n').map(l => l.trim()).filter(Boolean);
    if (!lines.length) return '';
    if (lines.every(l => /^[-•]\s+/.test(l))) return '<ul>' + lines.map(l => '<li>' + ig(esc(l.replace(/^[-•]\s+/, ''))) + '</li>').join('') + '</ul>';
    const out = [], list = [];
    const flush = () => { if (list.length) { out.push('<ul>' + list.map(l => '<li>' + ig(esc(l)) + '</li>').join('') + '</ul>'); list.length = 0; } };
    lines.forEach(l => { if (/^[-•]\s+/.test(l)) list.push(l.replace(/^[-•]\s+/, '')); else { flush(); out.push('<p>' + ig(esc(l)) + '</p>'); } });
    flush();
    return out.join('');
  }).join('');
}

function extras(rows) {
  const o = {};
  rows.forEach(r => {
    const n = s(r['Product, as named in Square'], 140);
    if (!n) return;
    o[n.toLowerCase()] = { badge: s(r.Badge, 30), desc: s(r.Description) ? descHTML(r.Description) : '' };
  });
  return Object.keys(o).length ? o : null;
}

function specials(rows) {
  return shown(rows).map(r => {
    const t = s(r.Special, 120);
    if (!t) return null;
    return { t, where: s(r['Where it shows'], 60), price: s(r.Price, 60), incl: s(r["What's included"], 600), extra: s(r['Extra time'], 200),
      from: isoDate(r.Starts), to: isoDate(r.Ends), popup: yes(r['In pop-up']), img: photo(r.Photo), square: s(r['Square service name'], 120) };
  }).filter(Boolean);
}

// Campaigns, in the shape functions/_lib/campaigns.js uses, with the checklist joined on by campaign name.
const STATUS_KEY = { idea: 'idea', 'ready for review': 'review', 'approved, getting set up': 'ready', running: 'running', finished: 'done' };
const FACTS = ['Offer', 'Add-ons', 'Deposit', 'Runs', 'Who sees it', 'Budget', 'Working means'];
const COPY = ['Primary text', 'Headline', 'Description', 'Button'];
const mediaName = v => s(v, 120).replace(/[^a-z0-9._\-]/gi, '');
function campaigns(rows, checks) {
  const list = shown(rows).sort(byOrder).filter(r => s(r.Campaign)).map(r => {
    const title = s(r.Campaign, 120);
    let id = slug(title) || 'campaign';
    const ads = [1, 2, 3].map(i => {
      const file = mediaName(r[`Ad ${i} video`]);
      return file && /\.mp4$/i.test(file) ? { file, poster: file.replace(/\.mp4$/i, '.jpg'), label: s(r[`Ad ${i} label`], 80) || `Ad ${i}`, for: s(r[`Ad ${i} for`], 300) } : null;
    }).filter(Boolean);
    return {
      id, title, tagline: s(r.Tagline, 160), status: STATUS_KEY[s(r.Status).toLowerCase()] || 'idea', summary: s(r.Summary, 800),
      facts: FACTS.map(k => [k, s(r[k], 800)]).filter(f => f[1]),
      ads,
      copy: COPY.map(k => [k, s(r[k], 800)]).filter(f => f[1]),
      checks: (checks || []).filter(c => s(c.Campaign).toLowerCase() === title.toLowerCase() && s(c.Item)).map(c => [s(c.Item, 300), yes(c.Done)]),
      notes: s(r.Notes, 1500), results: s(r.Results, 1500),
    };
  });
  const ids = new Set();
  list.forEach(c => { while (ids.has(c.id)) c.id += '-2'; ids.add(c.id); });
  return list;
}

// One piece per tab. Bad rows are skipped, never fatal; a tab that fails entirely comes back null.
export function normalize(tabs) {
  const t = tabs || {};
  const part = (name, fn) => {
    try { return Array.isArray(t[name]) ? fn(t[name]) : null; } catch (e) { console.log('site: ' + name + ' failed', e && e.message); return null; }
  };
  const list = v => (v && v.length ? v : null);
  return {
    team: part('Team', r => list(team(r))),
    events: part('Events', r => list(events(r))),
    music: part('Music', music),
    artists: part('Artists', r => list(artists(r))),
    hours: part('Hours', hours),
    specialDates: part('Special dates', specialDates),
    faqs: part('FAQs', faqs),
    studio: part('Studio info', studio),
    extras: part('Shop extras', extras),
    specials: part('Specials', specials),
    campaigns: part('Campaigns', r => campaigns(r, Array.isArray(t['Campaign checklist']) ? t['Campaign checklist'] : [])),
  };
}
