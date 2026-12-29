// gvosound.com/sitemap.xml: the list of pages Google reads.
//
// Built from /og/pages.json each time it's asked for, so every page, product and song with a link
// preview is on the list without anyone keeping a second list. The legal pages live outside that file.
const EXTRA = ['/accessibility', '/privacy', '/terms'];

export async function onRequestGet({ request, env }) {
  const origin = new URL(request.url).origin;
  const r = await env.ASSETS.fetch(new URL('/og/pages.json', origin));
  if (!r.ok) return new Response('Try again in a minute.', { status: 503 });
  const paths = [...new Set([...Object.keys(await r.json()), ...EXTRA])];
  const urls = paths.map((p) => `  <url><loc>https://gvosound.com${encodeURI(p).replace(/&/g, '&amp;')}</loc></url>`);
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`, {
    headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=3600' }
  });
}
