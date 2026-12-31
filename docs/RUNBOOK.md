# Runbook

Fixes for what has gone wrong before or is likely to. Newest lessons first in each section.

## Deploys

| Symptom | Cause | Fix |
| --- | --- | --- |
| A push doesn't show on the live site | Cloudflare's Git link broke (it did when the repo moved from sianibutler-sys to gvosound on Oct 28, 2026), or production rolled back to an older build | Cloudflare, Workers & Pages, gvo-sound, Deployments: check the latest commit. Retry it, or reconnect Settings, Builds, Git repository to gvosound/gvo-sound |
| A new secret has no effect | Secrets apply on the next deployment | Deployments, Retry on the latest |
| `/privacy`, `/terms` or `/sms-alerts` shows the homepage | The static files are missing | Run `python3 legal-src/build.py` and push the three `.html` files |
| A new `/api/x` returns the homepage | No function file at `functions/api/x.js`, or `_routes.json` excludes it | Add the file; keep `"include": ["/api/*"]` |

## Shop and checkout

| Symptom | Fix |
| --- | --- |
| A Square item isn't on the site | Add its item ID to `PINNED` in `functions/_lib/site-products.js`. `/api/shop?debug=1` shows every Square item and why it is on or off |
| Wrong photos on a product | `PHOTOS` in `index.html`, keyed by site product ID, each photo tagged with its Square color name |
| Checkout says the total changed | Square repriced (sale ended, stock moved). Expected; the shopper pays the new total |
| Shipping charged doesn't match the Post Office counter | Weigh the item packed and change its number in `WEIGHT_OZ` in `functions/_lib/shipping.js` (ounces, garment only; the mailer is added). A new product with no entry uses its category's weight |
| Shipping shows the flat $9.99 / $15.99 | Either the USPS secrets aren't set or USPS didn't answer. Cloudflare function logs show "shipping: USPS price failed" with USPS's reason |
| Card works, Apple Pay missing | Register gvosound.com for Apple Pay in the Square Developer Dashboard |

## Bookings

| Symptom | Fix |
| --- | --- |
| Booking shows "$ due" in Square | Expected; see ARCHITECTURE known limits. The seller note says it's paid |
| Booking "isn't on the calendar" | The Square calendar was set to View: Only me, which hides bookings assigned to other team members (found Nov 6, 2026). Set View to all team members. A "Pending confirmation" label on the customer may still show; if a booking stays pending, check the `status` Square returns from `POST /v2/bookings` |
| No booking alert email | Check `RESEND_API_KEY` is set and Cloudflare's function logs for "booking alert skipped". Recipients are `BOOKING_ALERT_TO` |
| Event or travel inquiry alert missing | Alerts go to events@ or travel@ (`FORM_INBOX` in `functions/_lib/email.js`), plus a Gmail copy unless `FORM_ALERT_COPY` is `none`. The Apps Script must be on the version that reads `alertTo`, or every alert goes to the Gmail. Check the address exists in Google Workspace |
| Every 2-hour booking lands on the "Boobie" variation | It's the only 2-hour recording variation open for online booking in Square. Rename it there |
| A team member shouldn't take online bookings | Add their display name pattern to `OFF_TEAM` in `functions/_lib/booking.js` |
| Two sessions in one room at the same time | Before Nov 12, 2026 the booking desk asked Square for each team member's free time and never checked the room, so two photographers could each take the photo studio at noon. Now `searchSlots` drops any time where the room is full (`ROOMS_CAP` in `functions/_lib/booking.js`), and `/api/book` checks the room again, fresh, before charging and after. `/api/availability?debug=room&date=YYYY-MM-DD` lists the day's sessions by room. A clash can still come from bookings made by hand in Square, which doesn't know about rooms |
| Booking fails after payment | `/api/book` refunds automatically and logs "booking failed after payment" with the payment ID. If the refund also failed, refund under Square Transactions |

## Link previews

| Symptom | Fix |
| --- | --- |
| A shared link shows the homepage preview | The address bar and every page link use clean paths (gvosound.com/events), which carry previews. An old /#events link shows the homepage preview: apps ignore everything after #. New products and songs need `cd og-src && ONLY=shop-<id> npm run build` (or a full build) for their own preview. |
| A preview still shows the old image | Apps cache previews for a while. Paste the link into a fresh conversation, or wait a day |
| A new page needs its own preview | Add it to `PAGES` in `og-src/build.cjs` and its path to `_routes.json`, then rebuild |
| A new page opens the "Page not found" page | Any address that isn't a file or in `_routes.json` gets `404.html`. Add the path to `_routes.json` |
| A mistyped product or song link shows "Wrong room" | On purpose. The site checks /shop/<id> against the live Square list (and /music/<id> against the song list) and sends misses to /not-found, which answers 404. 404.html offers the closest page from og/pages.json. If Square is down, product links stay on the site instead |
| Google's page list is missing a page | `/sitemap.xml` is built from `og/pages.json` on each request. Rebuild the previews and the page joins the list |

## Forms and the sheet

| Symptom | Fix |
| --- | --- |
| Forms say "not connected" | `FORMS_URL` or `FORMS_SECRET` missing in Cloudflare |
| Forms fail after editing the Apps Script | The script wasn't redeployed. Deploy, Manage deployments, edit, Version: New version. Keep the same deployment so the URL stays |
| A new tab is needed | Add it to `FORMS` in the script; `makeTab` creates it on first use |
| Reviews part missing from `/api/reviews` | The `reviews` action isn't in the deployed script, or `setupReviews` never ran |

## Site manager

| Symptom | Fix |
| --- | --- |
| A Sheet change isn't on the site | The site keeps the Sheet for 5 minutes. Check gvosound.com/api/site: it shows what the site read. A section missing there means its tab couldn't be used (no ticked rows, a renamed column, or a song without a cover), and the page shows the copy in its own code |
| /api/site says ok false | The Apps Script isn't on the version with the site manager read, or FORMS_URL / FORMS_SECRET aren't set. Pages keep their own copy, so nothing looks broken |
| A Drive photo doesn't show | The file must be an image inside the "GVO site photos" folder, and the cell must hold its exact file name. setupSiteManager opens the folder to the website; run it again if the folder was made by hand |
| A new song has no preview or Apple, YouTube, Amazon, TIDAL links | Those live in `LISTEN` and `/aud/` in the code. Add them by hand |

## Feeds

| Symptom | Fix |
| --- | --- |
| A video row is empty | `/api/videos?fresh=1` shows each playlist's status. Without `YOUTUBE_API_KEY` only the first 15 in playlist order come through |
| Instagram band stale | `/api/ig` keeps the last good list in KV. A token was revoked if one account fails: generate a new system-user token in the Meta app's "GVO website feed" configuration and replace its secret |
| Rating didn't change | Places is cached 24 hours. Check `GOOGLE_PLACES_KEY` is restricted to Places API (New) and billing is on in the Google Cloud project |

## Domain and email

| Symptom | Fix |
| --- | --- |
| Site down everywhere | Porkbun: domain paid and nameservers are marjory and peyton.ns.cloudflare.com. Cloudflare: zone Active, both custom domains on the Pages project |
| @gvosound.com mail stops | Cloudflare DNS must keep the five Google MX rows (gray cloud) and the SPF TXT `v=spf1 include:_spf.google.com -all` |
| Site emails land in spam | Resend's records in Cloudflare (send, rsend, resend._domainkey, _dmarc) must stay |

## Texts (Twilio)

| Symptom | Fix |
| --- | --- |
| No texts at all | Function logs say "booking text skipped: Twilio settings not complete": a Twilio secret is missing. `/api/book?debug=sms&key=DEBUG_KEY` sends a sample text and shows Twilio's answer |
| A team member gets no text for their booking | `/api/book?debug=sms&key=DEBUG_KEY&team=list` shows each bookable name in Square and the last 4 of their number. No number: add them to `BOOKING_SMS_TEAM` (their name as it starts in Square), then redeploy. `&team=<name>` texts that person alone. |
| No texts, error 30032 | Toll-free number not verified yet |
| Error 21610 for one person | They replied STOP. They text START to the toll-free number to get alerts again |
| Verification rejected, error 30915 | Registered as a sole proprietor; GVO Sound LLC must be the LLC business type with its EIN |
| Texts stop later | Balance ran out. Add funds or turn on auto-recharge |
