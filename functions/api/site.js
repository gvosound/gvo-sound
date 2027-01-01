// GET /api/site: everything the site manager Sheet controls, in the shapes index.html uses.
// Answer: { ok, at, team, events, music, artists, hours, specialDates, faqs, studio, extras, specials }
// Any piece can be null (tab missing or unreadable): the page then keeps its built-in copy of that piece.
// ok:false means the Sheet isn't connected yet or couldn't be read, and the page keeps everything as it is.
// Campaigns are left out here: they're team-only and served by /api/campaigns with the team code.
import { siteData } from '../_lib/site-data.js';

export async function onRequestGet({ env, waitUntil }) {
  const d = await siteData(env, waitUntil);
  const { campaigns, ...pub } = d || {};
  return new Response(JSON.stringify(pub.ok ? pub : { ok: false, code: pub.code || 'SHEET' }), {
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'public, max-age=60' },
  });
}
