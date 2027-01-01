// The team-only ad campaign page at /campaigns/.
//
// GET  /api/campaigns           header X-Team-Code  -> { ok, campaigns, status, comments, ideas }
// POST /api/campaigns           header X-Team-Code  body { kind: 'comment'|'idea', fields, hp, t }
//
// The team code is the CAMPAIGNS_CODE secret in Cloudflare. Without it set, the page stays locked.
// Campaigns come from the Campaigns and Campaign checklist tabs of the site manager Sheet (through the form
// script's "site" action), and from functions/_lib/campaigns.js until the Sheet has any, or if it can't be read. Comments and ideas go to the form sheet through the
// Apps Script (FORMS_URL, FORMS_SECRET): tabs "Campaign comments" and "Campaign ideas", read back with action "campaigns".
// Each comment or idea also emails the GVO Gmail and Siani.
import { json, clean } from '../_lib/square.js';
import { CAMPAIGNS, STATUS } from '../_lib/campaigns.js';
import { getSite } from '../_lib/site-sheet.js';

export const TAKES = ['Comment', 'Approve', 'Needs changes', 'Question'];
const bad = (msg, status = 400, code) => json({ ok: false, error: msg, code }, status);

// Same length and every character compared, so the time taken doesn't hint at how much of a guess was right.
function sameCode(a, b) {
  a = String(a || ''); b = String(b || '');
  if (!a || !b || a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

function gate(request, env) {
  if (!env.CAMPAIGNS_CODE) return bad('This page isn’t set up yet. Ask Siani for the team code.', 503, 'NOT_SET');
  const code = request.headers.get('X-Team-Code') || '';
  if (!sameCode(code.trim().toLowerCase(), String(env.CAMPAIGNS_CODE).trim().toLowerCase())) return bad('That code doesn’t match. Check it with Siani or Cory.', 401, 'CODE');
  return null;
}

async function script(env, payload) {
  if (!env.FORMS_URL || !env.FORMS_SECRET) throw new Error('FORMS_URL or FORMS_SECRET not set');
  const r = await fetch(env.FORMS_URL, {
    method: 'POST', redirect: 'follow',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({ secret: env.FORMS_SECRET, ...payload }),
  });
  const t = await r.text();
  let j = {};
  try { j = JSON.parse(t); } catch (e) { /* not JSON */ }
  if (!j.ok) throw new Error('script: ' + r.status + ' ' + t.slice(0, 200));
  return j;
}

// The Sheet's campaigns when it has any, otherwise the built-in list.
async function campaignList(env, waitUntil) {
  try {
    const d = await getSite(env, waitUntil);
    if (d && Array.isArray(d.campaigns) && d.campaigns.length) return d.campaigns;
  } catch (e) { console.log('campaigns: site data failed', e && e.message); }
  return CAMPAIGNS;
}

export async function onRequestGet({ request, env, waitUntil }) {
  const no = gate(request, env);
  if (no) return no;
  const CAMPS = await campaignList(env, waitUntil), IDS = CAMPS.map(c => c.id);
  let comments = null, ideas = null;
  try {
    const j = await script(env, { action: 'campaigns' });
    comments = (j.comments || []).filter(c => IDS.includes(c.campaign));
    ideas = j.ideas || [];
  } catch (e) {
    console.log('campaigns: sheet read failed', e && e.message);
  }
  return json({ ok: true, campaigns: CAMPS, status: STATUS, takes: TAKES, comments, ideas });
}

export async function onRequestPost({ request, env, waitUntil }) {
  const no = gate(request, env);
  if (no) return no;
  const CAMPS = await campaignList(env, waitUntil), IDS = CAMPS.map(c => c.id);
  let b;
  try { b = await request.json(); } catch (e) { return bad('Something went wrong. Try again.'); }
  if ((b.hp && String(b.hp).trim()) || (typeof b.t === 'number' && b.t < 1500)) return json({ ok: true });
  const x = b.fields || {};
  let form, f;
  if (b.kind === 'comment') {
    f = { campaign: clean(x.campaign, 40), name: clean(x.name, 60), take: clean(x.take, 20) || 'Comment', comment: clean(String(x.comment || '').replace(/\r?\n/g, ' '), 2000) };
    if (!IDS.includes(f.campaign)) return bad('Unknown campaign.');
    if (!TAKES.includes(f.take)) return bad('Pick a type for your comment.');
    if (!f.name) return bad('Add your name so the team knows who said it.');
    if (!f.comment && f.take !== 'Approve') return bad('Write your comment first.');
    f.title = (CAMPS.find(c => c.id === f.campaign) || {}).title || f.campaign;
    form = 'comment';
  } else if (b.kind === 'idea') {
    f = { name: clean(x.name, 60), title: clean(x.title, 120), goal: clean(x.goal, 400), offer: clean(x.offer, 400), when: clean(x.when, 120), notes: clean(String(x.notes || '').replace(/\r?\n/g, ' '), 2000) };
    if (!f.name) return bad('Add your name so the team knows whose idea it is.');
    if (!f.title) return bad('Give the idea a short name.');
    if (!f.goal) return bad('Say what the campaign is for.');
    form = 'idea';
  } else return bad('Unknown request.');

  try {
    await script(env, { form, fields: f });
  } catch (e) {
    console.log('campaigns: save failed', e && e.message);
    return bad('That didn’t save. Try again in a minute.', 502);
  }
  return json({ ok: true, saved: { ...f, received: new Date().toISOString() } });
}
