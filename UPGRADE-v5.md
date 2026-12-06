# Upgrading from v4 to v5

**No database migration is required.** Do not run `server/schema.sql` on an existing database. It is for new installs only.

## Steps
1. Back up: `mysqldump -h 127.0.0.1 -u root -p --single-transaction vidasha_crm > backup_before_v5.sql`
2. Copy the new project over your old one (never copy `node_modules`). Keep your existing `server/.env`.
3. `npm install` (multer was upgraded to 2.x; `helmet` and `compression` were added).
4. `npm run check:source && npm run typecheck && npm run build`
5. Restart. Confirm `/api/health` reports `ok: true`.

## What changed

**Look & feel**
* New split-screen sign-in (brand panel left, form right) for sellers and admins; `/` opens it.
* New sidebar shell: grouped navigation, pending-payments badge and bell for admins, user card, responsive drawer, skip link, Escape to close.
* Admin Overview reorganised into *Revenue & collections*, *Business activity*, *Trends*, *Products & recent activity* and *Sales intelligence*, with an "attention" banner for pending payments and open enquiries.
* Products, Orders, Payments and Buyers pages now open with summary cards.

**Fixes**
* **Company Settings could not be saved** on databases where an optional field (address, GSTIN, UPI, Shopify domain) was empty/NULL. Fixed.
* **Sellers could read internal admin notes** on their orders. Removed from the seller API.
* Blocked buyers were shown as "Rejected"; now "Blocked".
* `schema.sql` was missing the seller tables, so a fresh install did not work. It is now complete.
* The seed created no seller and hard-coded credentials; it now creates a demo seller, takes credentials from the environment, and refuses to run in production. New `npm run create-admin` for real deployments.
* Session expiry used UTC while MySQL validated with local time; expiry is now computed in MySQL.
* Image-upload validation errors returned HTTP 500; now a clear 400.

**Production hardening**
* Security headers + Content-Security-Policy (helmet), gzip, graceful shutdown, hourly expired-session cleanup, startup validation, same-origin static hosting of the web app, `TRUST_PROXY` support.
* Real environment variables now override `.env` in production (the file still wins in development).
* Login: only failed attempts count towards the rate limit; same response time whether or not the e-mail exists.
* Web bundle split by route: entry script ~140 KB (was ~950 KB).
