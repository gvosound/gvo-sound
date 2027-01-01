/**
 * GVO site manager: lets gvosound.com read the site manager Sheet.
 * The site asks for every tab at once and keeps the answer for about 5 minutes,
 * so a change in the Sheet shows on the site within 5 minutes.
 *
 * Setup (signed in as the account that owns the Sheet, after the ownership transfer):
 *   1. Open the site manager Sheet, then Extensions > Apps Script. Replace everything in Code.gs with this file. Save.
 *   2. Pick "makeSecret" in the function menu and click Run. Approve the permissions.
 *      Copy the value it prints in the Execution log and save it in Cloudflare as the SITE_SECRET secret.
 *   3. Deploy > New deployment > Web app. Execute as: Me. Who has access: Anyone. Deploy.
 *      Copy the Web app URL into Cloudflare as the SITE_URL secret.
 *   After editing this code later: Deploy > Manage deployments > edit > Version: New version. That keeps the same URL.
 *
 * Photos: new photos go in a Drive folder named "GVO site photos" (the owner's Drive). Type the file name, like dym.jpg,
 * in a photo column. The site asks this script for the file and keeps it for a day.
 *
 * Nothing in the Sheet is public: the web app answers only when the site sends the secret.
 * Columns are found by their name in row 2, so moving a column is fine. Renaming one breaks that column.
 */

// Tabs the site reads. Every tab has a title on row 1, column names on row 2, and rows from row 3.
const TABS = ['Events', 'Specials', 'Team', 'Hours', 'Special dates', 'Music', 'Artists', 'Trips', 'FAQs',
  'Studio info', 'Shop extras', 'Campaigns', 'Campaign checklist'];

function doPost(e) {
  let body = {};
  try { body = JSON.parse(e.postData.contents); } catch (err) { return out({ ok: false, error: 'bad json' }); }
  const secret = PropertiesService.getScriptProperties().getProperty('SITE_SECRET');
  if (!secret || body.secret !== secret) return out({ ok: false, error: 'forbidden' });
  if (body.action === 'photo') return out(photo(String(body.name || '')));
  if (body.action !== 'site') return out({ ok: false, error: 'unknown action' });
  const ss = SpreadsheetApp.getActive();
  const tabs = {};
  TABS.forEach(name => {
    const sh = ss.getSheetByName(name);
    tabs[name] = sh ? readTab(sh) : null;
  });
  return out({ ok: true, at: new Date().toISOString(), tabs: tabs });
}

// Row 2 gives the column names. Each row from row 3 becomes { "Column name": "text as shown" }.
// Everything comes as it shows in the Sheet (Jan 16, 2027, 10:00 PM, $799). Ticks come as true or false.
// Rows with nothing typed in them (a tick box alone doesn't count) are left out.
function readTab(sh) {
  const last = sh.getLastRow(), width = sh.getLastColumn();
  if (last < 2 || width < 1) return [];
  const head = sh.getRange(2, 1, 1, width).getDisplayValues()[0].map(h => String(h).trim());
  if (last < 3) return [];
  const range = sh.getRange(3, 1, last - 2, width);
  const shown = range.getDisplayValues(), raw = range.getValues();
  const rows = [];
  for (let i = 0; i < shown.length; i++) {
    const o = {};
    let typed = false;
    head.forEach((h, c) => {
      if (!h) return;
      const v = raw[i][c];
      if (typeof v === 'boolean') { o[h] = v; return; }
      o[h] = String(shown[i][c]).trim();
      if (o[h] !== '') typed = true;
    });
    if (typed) rows.push(o);
  }
  return rows;
}

// One photo from the "GVO site photos" folder, by file name, as base64. Only jpg, png and webp, up to 8 MB.
const PHOTO_FOLDER = 'GVO site photos';
function photo(name) {
  if (!/^[\w .\-]{1,120}\.(jpe?g|png|webp)$/i.test(name)) return { ok: false, error: 'bad name' };
  const folders = DriveApp.getFoldersByName(PHOTO_FOLDER);
  if (!folders.hasNext()) return { ok: false, error: 'no folder' };
  const files = folders.next().getFilesByName(name);
  if (!files.hasNext()) return { ok: false, error: 'not found' };
  const blob = files.next().getBlob();
  const bytes = blob.getBytes();
  if (bytes.length > 8 * 1024 * 1024) return { ok: false, error: 'too big' };
  return { ok: true, type: blob.getContentType(), data: Utilities.base64Encode(bytes) };
}

function doGet() { return out({ ok: true, service: 'GVO site manager' }); }

function out(obj) { return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON); }

// Run once: creates the shared secret and prints it for Cloudflare. Running it again replaces the secret,
// and the site stops reading the Sheet until Cloudflare has the new one.
function makeSecret() {
  const v = (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '');
  PropertiesService.getScriptProperties().setProperty('SITE_SECRET', v);
  console.log('Save this in Cloudflare as SITE_SECRET: ' + v);
}

// Run from the editor to see what the site will get, without deploying.
function preview() {
  const ss = SpreadsheetApp.getActive();
  TABS.forEach(name => {
    const sh = ss.getSheetByName(name);
    const rows = sh ? readTab(sh) : null;
    console.log(name + ': ' + (rows ? rows.length + ' rows' : 'tab missing') + (rows && rows[0] ? '\n' + JSON.stringify(rows[0]) : ''));
  });
}
