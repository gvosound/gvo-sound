// Booking alert texts to GVO staff, through Twilio. The program is the one registered with Twilio and
// described at gvosound.com/sms-alerts: staff only, one text per booking, no marketing, nothing to customers.
//
// Secrets (Cloudflare): TWILIO_ACCOUNT_SID, TWILIO_API_KEY and TWILIO_API_SECRET (an API key made in the
// Twilio console; TWILIO_AUTH_TOKEN works in their place), TWILIO_FROM (the verified toll-free number,
// +18773025139) and BOOKING_SMS_TO (numbers that get every booking, comma separated, like +14435550101).
// BOOKING_SMS_TEAM (optional): each engineer's or photographer's own number, so they get the text for
// sessions booked with them. Name=number pairs, comma separated: Dym=+14435550101,Smooth=+14435550102.
// A name matches the start of the team member's name in Square ("Dym" matches "Dym Archives"), any case.
// With the Twilio settings missing, no text is sent and the booking goes ahead as usual.

const e164 = s => { const d = String(s || '').replace(/[^\d+]/g, ''); if (/^\+\d{10,15}$/.test(d)) return d; const n = d.replace(/\D/g, ''); return n.length === 10 ? '+1' + n : n.length === 11 && n[0] === '1' ? '+' + n : ''; };

export function smsCfg(env) {
  const user = env.TWILIO_API_KEY || env.TWILIO_ACCOUNT_SID;
  const pass = env.TWILIO_API_KEY ? env.TWILIO_API_SECRET : env.TWILIO_AUTH_TOKEN;
  const to = String(env.BOOKING_SMS_TO || '').split(/[\s,]+/).map(e164).filter(Boolean);
  const team = teamList(env);
  const from = e164(env.TWILIO_FROM);
  if (!env.TWILIO_ACCOUNT_SID || !user || !pass || !from || (!to.length && !team.length)) return null;
  return { sid: env.TWILIO_ACCOUNT_SID, auth: 'Basic ' + btoa(user + ':' + pass), from, to, team };
}

const norm = s => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
function teamList(env) {
  return String(env.BOOKING_SMS_TEAM || '').split(',').map(x => {
    const i = x.lastIndexOf('=');
    return i > 0 ? { key: norm(x.slice(0, i)), n: e164(x.slice(i + 1)) } : null;
  }).filter(x => x && x.key && x.n);
}
// The team member's own number, from their name in Square. Longest matching name wins.
export function teamNumber(c, name) {
  const k = norm(name);
  if (!k) return '';
  const hit = c.team.filter(t => k.startsWith(t.key)).sort((a, b) => b.key.length - a.key.length)[0];
  return hit ? hit.n : '';
}

// One message to one number. Returns { ok, to, status, code } and never throws.
async function send(c, to, body) {
  try {
    const r = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${c.sid}/Messages.json`, {
      method: 'POST', headers: { Authorization: c.auth, 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ To: to, From: c.from, Body: body }),
    });
    const j = await r.json().catch(() => ({}));
    return { ok: r.ok, to: to.slice(-4), status: j.status || r.status, code: j.code || null };
  } catch (e) {
    return { ok: false, to: to.slice(-4), status: 'error', code: e && e.message };
  }
}

// The booking text: session, date and time, the customer's first name and phone, the amount paid.
// Kept short enough for one or two segments.
export function bookingText({ session, team, when, contact, total, ref, status }) {
  const first = String((contact && contact.name) || '').trim().split(/\s+/)[0] || 'A customer';
  const phone = (contact && contact.phone) || 'no phone';
  const paid = '$' + (total / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return `GVO booking: ${session}${team ? ' with ' + team : ''}, ${when}. ${first}, ${phone}. Paid ${paid} online, ${ref}.` +
    (status && status !== 'ACCEPTED' ? ' Pending in Square: accept it in Appointments.' : '') +
    ' Reply STOP to opt out.';
}

// Texts every number in BOOKING_SMS_TO plus the booked team member's own number, once each.
// onlyTeam: the test link's team check, which texts that person alone.
// Logs the last 4 digits and Twilio's status, never the message.
export async function bookingSms(env, alert, { onlyTeam = false } = {}) {
  const c = smsCfg(env);
  if (!c) { console.log('booking text skipped: Twilio settings not complete', alert.ref); return []; }
  const body = bookingText(alert);
  const mine = teamNumber(c, alert.team);
  const list = [...new Set([...(onlyTeam ? [] : c.to), mine].filter(Boolean))];
  const out = await Promise.all(list.map(n => send(c, n, body)));
  for (const r of out) console.log(r.ok ? 'booking text sent' : 'booking text not sent', alert.ref, '…' + r.to, r.status, r.code || '');
  return out;
}
