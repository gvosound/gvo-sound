// GET /api/preview?am=<Apple Music link>  or  ?t=<song title>&a=<artist>
// A song's 30-second preview from Apple Music, played through gvosound.com so the site's own player
// (its play button, timer, hero bars and recording-page wave) works for every song, with nothing to upload.
//
// With an Apple Music link, that exact song is used. Without one, Apple's catalog is searched by title and
// artist, and a result only counts when both match. Apple's previews are meant for promoting the music,
// and every song on the site links to the full song on Spotify and Apple Music.
//
// The clip is kept in Cloudflare's cache for 7 days; a song with no preview is asked about again after a day.
// Answer: the audio (audio/mp4), or 404 when there's no preview. The page then shows "Listen on Spotify".
const WEEK = 7 * 86400, DAY = 86400;
let LAST = []; // what Apple answered, for ?check=1
const norm = v => String(v || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();

// music.apple.com/us/album/name/123?i=456 -> song 456; /song/name/456 -> 456; /album/name/123 -> album 123
function appleIds(link) {
  const u = String(link || '');
  if (!/^https:\/\/music\.apple\.com\//i.test(u)) return null;
  const i = u.match(/[?&]i=(\d{5,})/);
  if (i) return { song: i[1] };
  const s = u.match(/\/song\/[^/]*\/?(\d{5,})/);
  if (s) return { song: s[1] };
  const a = u.match(/\/album\/[^/]*\/?(\d{5,})/);
  if (a) return { album: a[1] };
  return null;
}

async function itunes(path) {
  const r = await fetch('https://itunes.apple.com/' + path, { headers: { Accept: 'application/json', 'User-Agent': 'Mozilla/5.0 (compatible; gvosound.com music player)' } });
  LAST.push(path.split('?')[0] + ' ' + r.status);
  if (!r.ok) return [];
  const j = await r.json().catch(() => ({}));
  return Array.isArray(j.results) ? j.results : [];
}

async function previewUrl(q) {
  const ids = appleIds(q.get('am'));
  if (ids && ids.song) {
    const r = (await itunes(`lookup?id=${ids.song}&country=us`)).find(x => x.previewUrl);
    if (r) return r.previewUrl;
  }
  if (ids && ids.album) {
    const list = (await itunes(`lookup?id=${ids.album}&entity=song&country=us`)).filter(x => x.wrapperType === 'track' && x.previewUrl);
    const t = norm(q.get('t'));
    const r = list.find(x => t && norm(x.trackName) === t) || list[0];
    if (r) return r.previewUrl;
  }
  const t = norm(q.get('t')), a = norm(q.get('a'));
  if (!t || !a) return '';
  const list = await itunes(`search?term=${encodeURIComponent(q.get('t') + ' ' + q.get('a'))}&entity=song&limit=15&country=us`);
  // The title must match, and the artist on Apple must share a name with the artist on the site
  // ("Flawless Breezyy" matches "David Correy & Flawless Breezyy").
  const names = String(q.get('a')).split(/\s*(?:&|,|\bx\b|\bfeat\.?|\bft\.?|\bwith\b|\band\b)\s*/i).map(norm).concat(a).filter(n => n.length > 2);
  const hit = list.find(x => x.previewUrl && (norm(x.trackName) === t || norm(x.trackName).startsWith(t + ' ')) &&
    names.some(n => norm(x.artistName).includes(n) || n.includes(norm(x.artistName))));
  return hit ? hit.previewUrl : '';
}

export async function onRequestGet({ request, waitUntil }) {
  const url = new URL(request.url), q = url.searchParams;
  if (!q.get('am') && !(q.get('t') && q.get('a'))) return new Response('Not found', { status: 404 });
  if (q.get('check') === '1') {
    LAST = [];
    const src = await previewUrl(q).catch(e => 'error ' + (e && e.message));
    return new Response(JSON.stringify({ apple: LAST, found: !!src }), { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
  }
  const cache = caches.default;
  const key = new Request('https://gvo-cache.internal/preview2/' + encodeURIComponent([q.get('am') || '', norm(q.get('t')), norm(q.get('a'))].join('|')));
  const hit = await cache.match(key);
  if (hit) return hit;
  let res;
  try {
    const src = await previewUrl(q);
    const audio = /^https:\/\/[\w.-]+\.(mzstatic|itunes\.apple|apple)\.com\//i.test(src) ? await fetch(src) : null;
    if (audio && audio.ok) {
      res = new Response(audio.body, { headers: { 'Content-Type': audio.headers.get('content-type') || 'audio/mp4', 'Cache-Control': `public, max-age=${WEEK}`, 'X-Robots-Tag': 'noindex' } });
    }
  } catch (e) { console.log('preview: failed', e && e.message); }
  if (!res) res = new Response('No preview', { status: 404, headers: { 'Cache-Control': `public, max-age=${DAY}` } });
  waitUntil(cache.put(key, res.clone()));
  return res;
}
