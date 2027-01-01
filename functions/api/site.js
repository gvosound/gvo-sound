// GET /api/site: what the site manager tabs hold right now, in the shapes the page uses.
// Answer: { ok, data } where data leaves out any tab the site can't use (the page keeps its own copy then).
// For checking a change: the page itself gets the same data in its <head> (see functions/[[path]].js).
import { getSite, publicSite } from '../_lib/site-sheet.js';

export async function onRequestGet({ env, waitUntil }) {
  const data = await getSite(env, waitUntil);
  return new Response(JSON.stringify({ ok: !!data, data: publicSite(data) || null }), {
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
  });
}
