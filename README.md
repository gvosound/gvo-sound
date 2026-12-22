# GVO Sound website

The gvosound.com site for GVO Sound LLC, 109 Gibralter Ave, Annapolis, MD.

## What's here

- `index.html` is the whole demo: homepage, recording, photo and podcast studio pages, booking, music, shop and product pages. Pages live at clean paths (`/recording-studio`, `/music`, `/shop/<product>`) and switch without a reload.
- `img/` holds the studio, team and product photos, pulled from the current Wix site and converted to WebP.
- `robots.txt` keeps `/review/` and `/sms-alerts` out of search; `_headers` adds noindex to `/review/*` and `/docs/*`.
- `docs/` holds the developer handoff notes. Start with `docs/ARCHITECTURE.md`.

## Deploy (Cloudflare Pages)

Workers & Pages > Create application > Pages > Connect to Git > `gvo-sound`.

| Setting | Value |
| --- | --- |
| Production branch | `main` |
| Framework preset | None |
| Build command | leave blank |
| Build output directory | `/` |

Every push to `main` redeploys. Other branches get preview URLs.

## Square

The shop, checkout and booking run on GVO's Square account through Pages Functions in `functions/`. The browser never sees the access token.

| Endpoint | What it does |
| --- | --- |
| `GET /api/config` | Application ID and location ID for Square's payment form, and whether the token is set |
| `GET /api/shop` | The 27 items that came from Wix Stores, with live price, sale price, sizes and stock |
| `GET /api/shop?debug=1` | Every Square item, why it is on or off the site, which site page it matched, and the bookable services |
| `POST /api/quote` | Square prices a bag or a session: automatic discounts, 6% tax, shipping |
| `POST /api/checkout` | CreateOrder, then CreatePayment for that order's total. Stock drops when the order is paid |
| `GET /api/availability` | Bookable services and team members, or open start times for one service |
| `POST /api/form` | Site forms: checks fields, screens out bots, sends the row to the form sheet's Apps Script |
| `GET /api/videos` | Every YouTube playlist in `functions/_lib/video-lists.js`, newest first, Shorts left out. Cached 1 hour. `?fresh=1` skips the cache |
| `GET /api/ig` | Latest posts from each account in `functions/_lib/ig-accounts.js`, read through graph.facebook.com at most once an hour, plus the @gvo.sound posts approved in the Social posts tab. Last good list kept in KV |
| `GET /api/reviews` | Google rating and review count from the Places API (cached 24 hours), plus the reviews ticked in the Reviews tab of the form sheet (cached 1 hour). Falls back to the page's own values |
| `POST /api/book` | Checks the time is still open, takes full payment, then creates the booking. If the booking fails, the payment is refunded |

Settings, in Pages > Settings > Variables and Secrets, for Production and Preview:

| Name | Type | Value |
| --- | --- | --- |
| `SQUARE_ACCESS_TOKEN` | Secret | Production access token. Never in code or chat |
| `SQUARE_APPLICATION_ID` | Optional | Defaults to `sq0idp-kalcI2_n6ftWyeUH-1INSw` |
| `SQUARE_LOCATION_ID` | Optional | Defaults to `L7PXJB1MFW1TP` (Gvo Sound Llc, 109 Gibralter Ave) |
| `SHOP_SINCE` | Optional | Items created in Square on or after this date are the Wix items. Defaults to `2026-10-20` |
| `SHOP_ITEM_IDS` | Optional | Comma list of Square item IDs. When set, only these sell on the site |
| `RESEND_API_KEY` | Secret | Resend API key for confirmation emails. Without it, orders still work and no email is sent |
| `TWILIO_ACCOUNT_SID`, `TWILIO_API_KEY`, `TWILIO_API_SECRET` | Secret | Twilio account SID and a Standard API key (SK…) with its secret. `TWILIO_AUTH_TOKEN` works instead of the key pair. Used only for staff booking texts |
| `TWILIO_FROM` | Secret | The verified toll-free number texts come from: `+18773025139` |
| `BOOKING_SMS_TO` | Secret | Staff mobile numbers that get a text per booking, comma separated (`+14435550101,+14105550102`). Each person must have agreed to get them, per gvosound.com/sms-alerts |
| `BOOKING_SMS_TEAM` | Secret | Optional. Each engineer's or photographer's own number, so they get the text for sessions booked with them: `Dym=+14435550101,Smooth=+14435550102`. A name matches the start of their name in Square, any case. Same opt-in rule as above. Check with `/api/book?debug=sms&key=…&team=list`, then `&team=Dym` to text one person. |
| `DEBUG_KEY` | Secret | Opens the team-only views `/api/book?debug=recent` and `/api/book?debug=sms` (sends a sample booking text) |
| `EMAIL_FROM` | Optional | Sender for shop orders. Defaults to `GVO Sound Clothing <clothing@gvosound.com>` |
| `EMAIL_FROM_INFO` | Optional | Sender for form confirmations and studio notes. Defaults to `GVO Sound <info@gvosound.com>` |
| `FORM_ALERT_COPY` | Optional | Event and travel form alerts go to events@ and travel@ (`FORM_INBOX` in `functions/_lib/email.js`). Unset, the GVO Gmail also gets a copy. `none` stops the copies |
| `TURNSTILE_SITE_KEY` | Text | Cloudflare Turnstile site key (public). Shows the bot check on every form |
| `TURNSTILE_SECRET` | Secret | Turnstile secret key. When set, /api/form rejects submissions without a valid check |
| `ORDER_ALERT_TO` | Optional | Who gets the copy of each web order. Defaults to `gvosoundllc@gmail.com` |
| `FORMS_URL` | Secret | Web app URL of the Apps Script on the form sheet |
| `FORMS_SECRET` | Secret | Shared secret; the same value is the sheet script's FORM_SECRET property |
| `YOUTUBE_API_KEY` | Secret | Optional. With it, /api/videos reads every video in each playlist through the YouTube Data API. Without it, the public feed, which only carries the first 15 in playlist order |
| `USPS_CLIENT_ID`, `USPS_CLIENT_SECRET` | Secret | Consumer key and secret of GVO's app on developers.usps.com (Domestic Prices and International Prices). With both set, shop shipping is the USPS retail (Post Office counter) price for the buyer's address. Without them, or if USPS doesn't answer, the flat rates in `functions/_lib/shipping.js` apply. Redeploy after setting |
| `GOOGLE_PLACES_KEY` | Secret | Google Maps Platform API key that reads GVO's rating and review count for /api/reviews. Made in Google Cloud Console > APIs & Services > Credentials, in the project with Places API (New) turned on, and restricted to Places API (New). To replace it: create a new key there with the same restriction, paste it over this secret in Cloudflare, redeploy, then delete the old key in Google Cloud. Without it, the site shows the fallback rating in `GOOG` |
| `IG_TOKEN_SOUND`, `IG_TOKEN_EVENTS`, `IG_TOKEN_CLOTHING`, `IG_TOKEN_TRAVEL` | Secret | System-user tokens from the GVO Website Meta app, one per account. They don't expire |
| `IG_KV` | KV binding | Namespace that holds each feed's last good list and the approved posts. Without it, /api/ig caches for an hour and has no stale fallback |

Which items sell: the 27 Wix item IDs are pinned in `PINNED` in `functions/_lib/site-products.js` (checked Oct 25, 2026), so a new Square item never lands on the site by accident. Add an ID there to sell a new item. Site photos attach by name; the aliases in that file cover the Wix names.

Shipping: USPS retail prices for the buyer's address (Ground Advantage in the US; First-Class Package International up to 4 lb, Priority Mail International above) once the USPS secrets are set, from estimated packed weights in `functions/_lib/shipping.js`. Flat Wix rates ($9.99 US, $15.99 international) until then and as the fallback. Free pickup at 109 Gibralter Ave. Booking policy from Cory: full price up front, no refunds, switches no later than 2 hours before. Lead time 2 hours, open 24/7, 5 people max.

Emails: Square sends no receipt for API orders, so `functions/_lib/email.js` sends one through Resend: an order confirmation to the customer and a copy to Cory, plus a front-desk note when a booking includes merch. Square Appointments confirms bookings by text and email on its own.

Form confirmations: after a form saves to the sheet, the person gets a confirmation from info@ through Resend (only with RESEND_API_KEY set and a valid email). At most 3 per hour go to one address, counted from the sheet, so the forms can't be used to flood a stranger's inbox. Notify sign-ups confirm only the one list they joined; nobody is added to marketing.

Refunds: canceling an appointment does not refund it. Refund the payment under Transactions too.

Apple Pay shows only after gvosound.com is registered for Apple Pay in the Square Developer Dashboard. Card and Google Pay work without it.

`_redirects` sends the old Wix URLs to the new pages. `_routes.json` runs Functions only on `/api/*`.

## Status

- The static `PRODUCTS` list paints the rack instantly. `/api/shop` replaces it with Square's live catalog a moment later. If Square is down, the rack stays visible and checkout says to call or text.
- The holiday photoshoot special shows, and books shoot dates, Nov 23 to Dec 31 only (`SEASON` in index.html, `HOLIDAY_WINDOW` in functions/_lib/booking.js).
- Music: each release has its own ad landing link (`/music/<release>`) that puts that song in the top slot. Spotify ids checked Oct 20, 2026; "All platforms" opens song.link / album.link. Artist submissions go to the Music submissions tab of GVO's form sheet for Cory to approve.

## System plan

| Piece | Tool | Owner |
| --- | --- | --- |
| Domain | Porkbun (transferred from Wix Oct 27 to Nov 2, 2026), nameservers on Cloudflare | Cory |
| Site | GitHub + Cloudflare Pages | Siani builds, Cory owns |
| Money and stock | Square: bookings, deposits, merch catalog and inventory, studio register, payouts | Cory (existing account) |
| Square bridge | Pages Functions in `functions/` holding the Square access token as a secret (never in browser code) | Siani |
| Forms and leads | Google Sheet "GVO Website Form Submissions": podcast quotes, event inquiries, travel requests, music submissions, notify lists. An Apps Script on the sheet (`apps-script/FormSubmissions.gs`) adds each row and emails the GVO Gmail | Cory |
| Email | Google Workspace for @gvosound.com; site emails through Resend | Ashley (Workspace admin) |


## More

Launched November 2, 2026. See `docs/ARCHITECTURE.md` (how it's built), `docs/RUNBOOK.md` (fixes) and `docs/HISTORY.md` (how it got here).
