// GET /api/photo/<Drive file id>: a photo from the "GVO site photos" Drive folder, sized for the web.
// Google makes the resized copy (up to 1600px wide). Cached at Cloudflare for 30 days, so Drive is asked
// about once a month per photo. A replaced photo gets a new file id, so it shows right away.
export async function onRequestGet({ params, request, waitUntil }) {
  const id = String(params.id || '');
  if (!/^[\w-]{20,80}$/.test(id)) return new Response('Not found', { status: 404 });
  const cache = caches.default, key = new Request(new URL(request.url).origin + '/api/photo/' + id);
  const hit = await cache.match(key);
  if (hit) return hit;
  const r = await fetch(`https://drive.google.com/thumbnail?id=${id}&sz=w1600`, { redirect: 'follow' });
  const type = r.headers.get('content-type') || '';
  if (!r.ok || !type.startsWith('image/')) { console.log('photo: Drive answered', r.status, type, id); return new Response('Not found', { status: 404, headers: { 'Cache-Control': 'max-age=300' } }); }
  const res = new Response(r.body, { headers: { 'Content-Type': type, 'Cache-Control': 'public, max-age=2592000' } });
  waitUntil(cache.put(key, res.clone()));
  return res;
}
