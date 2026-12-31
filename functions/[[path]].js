// Clean page links for sharing: gvosound.com/events, /travel, /shop/<product>, /music/<song> and the rest.
//
// Texting apps, Instagram and search engines never see anything after a "#", so every /#page link
// showed the homepage preview. For a path listed in /og/pages.json (built by og-src/build.cjs), this
// serves the normal site with that page's title, description and preview image in the <head>. The site's
// router reads the clean path itself and keeps it in the address bar. A path that reaches this file but
// isn't in the list yet, like a product just added in Square, gets the normal site, and the router
// finds the product. Every other unknown address gets 404.html.
// It also hands the page the site manager's content (functions/_lib/site-sheet.js), so edits in the
// Sheet show on the first paint. Which paths reach this file is set in _routes.json, so a new page must be added there too.

import { getSite, siteScript } from './_lib/site-sheet.js';

let cache = null; // pages.json, kept for a minute per worker
async function pages(env, origin) {
  if (cache && Date.now() - cache.at < 60e3) return cache.v;
  const r = await env.ASSETS.fetch(new URL('/og/pages.json', origin));
  const v = r.ok ? await r.json() : {};
  cache = { at: Date.now(), v };
  return v;
}

export async function onRequest({ request, env, next, waitUntil }) {
  if (request.method !== 'GET' && request.method !== 'HEAD') return next();
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/+$/, '') || '/';
  let m = null;
  if (path !== '/') { try { m = (await pages(env, url.origin))[path] || null; } catch (e) { m = null; } }

  // The site manager's content goes into the <head> so the page draws it on the first paint.
  const [page, site] = await Promise.all([env.ASSETS.fetch(new URL('/', url.origin)), getSite(env, waitUntil)]);
  const abs = u => new URL(u, url.origin).href;
  const set = (sel, a, v) => [sel, { element(el) { el.setAttribute(a, v); } }];
  const rules = m ? [
    ['title', { element(el) { el.setInnerContent(m.title); } }],
    set('meta[name="description"]', 'content', m.desc),
    set('link[rel="canonical"]', 'href', abs(path)),
    set('meta[property="og:url"]', 'content', abs(path)),
    set('meta[property="og:title"]', 'content', m.title),
    set('meta[property="og:description"]', 'content', m.desc),
    set('meta[property="og:image"]', 'content', abs(m.image)),
    set('meta[property="og:image:alt"]', 'content', m.alt || m.title),
    set('meta[name="twitter:image"]', 'content', abs(m.image)),
  ] : [];
  const tag = siteScript(site);
  if (tag) rules.push(['head', { element(el) { el.append(tag, { html: true }); } }]);
  if (!rules.length) return page;
  let rw = new HTMLRewriter();
  for (const [sel, h] of rules) rw = rw.on(sel, h);
  const res = rw.transform(page);
  const out = new Response(res.body, res);
  out.headers.set('Cache-Control', 'no-cache');
  out.headers.delete('Content-Length');
  return out;
}
