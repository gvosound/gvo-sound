// GET /api/photo/<file name>: a photo from the "GVO site photos" Drive folder, for photo columns in the
// site manager Sheet that name a file like dym.jpg. Read through the site manager's Apps Script
// (SITE_URL, SITE_SECRET) and kept in Cloudflare's cache for a day. Swapping a file under the same name
// shows within a day; a new name shows right away.
const DAY = 86400;

export async function onRequestGet({ params, env, waitUntil }) {
  const name = String(params.name || '');
  if (!/^[\w .\-]{1,120}\.(jpe?g|png|webp)$/i.test(name)) return new Response('Not found', { status: 404 });
  const cache = caches.default, key = new Request('https://gvo-cache.internal/photo/' + encodeURIComponent(name.toLowerCase()));
  const hit = await cache.match(key);
  if (hit) return hit;
  if (!env.SITE_URL || !env.SITE_SECRET) return new Response('Not found', { status: 404 });
  let j = {};
  try {
    const r = await fetch(env.SITE_URL, {
      method: 'POST', redirect: 'follow', headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ secret: env.SITE_SECRET, action: 'photo', name }),
    });
    j = await r.json();
  } catch (e) { console.log('photo: read failed', e && e.message); }
  if (!j.ok || !j.data || !/^image\/(jpeg|png|webp)$/.test(j.type || '')) return new Response('Not found', { status: 404, headers: { 'Cache-Control': 'max-age=60' } });
  const bin = Uint8Array.from(atob(j.data), c => c.charCodeAt(0));
  const res = new Response(bin, { headers: { 'Content-Type': j.type, 'Cache-Control': `public, max-age=${DAY}`, 'X-Robots-Tag': 'noindex' } });
  waitUntil(cache.put(key, res.clone()));
  return res;
}
