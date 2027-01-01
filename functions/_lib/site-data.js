// Reads the site manager Sheet through its Apps Script (SITE_URL, SITE_SECRET) and keeps the answer
// in Cloudflare's cache for 5 minutes, so a change in the Sheet shows on the site within 5 minutes.
// A failed read is tried again after 1 minute. Until SITE_URL and SITE_SECRET are set, nothing is read
// and every page keeps its built-in content.
import { normalize } from './site.js';

const TTL = 300, RETRY = 60;
const KEY = 'https://gvo-cache.internal/site/v1';

async function fromSheet(env) {
  if (!env.SITE_URL || !env.SITE_SECRET) return { value: { ok: false, code: 'NOT_SET' }, ok: false };
  try {
    const r = await fetch(env.SITE_URL, {
      method: 'POST', redirect: 'follow',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ secret: env.SITE_SECRET, action: 'site' }),
    });
    const text = await r.text();
    let j = {};
    try { j = JSON.parse(text); } catch (e) { /* not JSON */ }
    if (!j.ok || !j.tabs) {
      console.log('site: sheet answered', r.status, text.slice(0, 200));
      return { value: { ok: false, code: 'SHEET' }, ok: false };
    }
    return { value: { ok: true, at: j.at || new Date().toISOString(), ...normalize(j.tabs) }, ok: true };
  } catch (e) {
    console.log('site: sheet read failed', e && e.message);
    return { value: { ok: false, code: 'SHEET' }, ok: false };
  }
}

export async function siteData(env, waitUntil) {
  const cache = typeof caches !== 'undefined' ? caches.default : null;
  const key = new Request(KEY);
  if (cache) {
    const hit = await cache.match(key);
    if (hit) return hit.json();
  }
  const { value, ok } = await fromSheet(env);
  if (cache) {
    const p = cache.put(key, new Response(JSON.stringify(value), { headers: { 'Cache-Control': `max-age=${ok ? TTL : RETRY}` } }));
    waitUntil ? waitUntil(p) : await p;
  }
  return value;
}
