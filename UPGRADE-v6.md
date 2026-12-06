# Vidasha Jaipur CRM v6 — staff & buyer sessions

## Upgrade existing v5 (do not reseed)
1. Back up your MySQL database and keep your old `server/.env` and `server/uploads` directory. The ZIP intentionally excludes secrets and uploaded product photos.
2. Extract this ZIP into a new folder, copy the existing `.env` and uploads back into `server/`, and run `npm ci` from the project root (Node 20+).
3. Apply only the new additive migration to your existing v5 database. Substitute the database/user if your `.env` differs:

```sh
mysql -h 127.0.0.1 -u root -p vidasha_crm < server/migrations/2026_12_06_staff_buyer.sql
npm run typecheck
npm run build
npm run dev
```

For a new database, run `mysql -u root -p < server/schema.sql` and follow README.md for creating the administrator and seed data. Do not run seed against your existing live database. The new migration is repeatable and preserves existing buyers, orders, payments, sellers and products. Old per-seller carts and favourites are retained in legacy tables but no longer used; new buyer sessions begin empty. Previously registered buyers with no email need an admin to update their profile before returning-buyer selection.

## Email configuration
Add the following to your existing `server/.env`. Obtain an API key from Resend and verify your actual sending domain first:

```dotenv
RESEND_API_KEY=re_replace_with_real_key
ORDER_EMAIL_FROM=Vidasha Jaipur <orders@your-domain.example>
PUBLIC_APP_URL=https://crm.your-domain.example
CLIENT_ORIGIN=https://crm.your-domain.example
```

For local development leave CLIENT_ORIGIN as http://localhost:5173 and use PUBLIC_APP_URL=http://localhost:5173 for testing only; a buyer outside your computer cannot open a localhost link. In production deploy the built frontend and backend to the same public HTTPS origin. Do not use the sample domain or key. Email delivery is optional for starting the app: orders save and messages remain queued if the service is not configured. Once configured, a worker polls the outbox every 30 seconds, retries failed messages up to 12 times with 10-minute delays, and records provider acceptance. Provider acceptance does not guarantee inbox delivery. The email contains purchased designs, quantities, prices, GST, total, declared payment and a private order-specific tracking link. Only actual wholesale orders send confirmation; enquiries remain recorded without emailing hidden prices. The link is a bearer credential, valid for 365 days, and must not be forwarded. Tracking is read-only and refreshes every 30 seconds; no customer account/password is needed. Tracking links are not generated retroactively for old orders. Admin should verify buyer email with the buyer before registering; mis-entered email can disclose the order to the wrong recipient.

## Workflow
- Staff login at `/staff/login` (legacy `/seller/login` still works). Existing credentials and the admin `/admin` route are unchanged.
- New buyer: enter name, mobile, email, city, business/GSTIN where applicable. Returning buyer: enter their recorded mobile and email. Staff must verify identity before selecting a returning buyer; this is not buyer authentication.
- Registration immediately selects that buyer. Use existing catalogue, favourites, cart, Buy Now and checkout. The buyer contact fields are read-only during checkout; enter/update delivery address and choose payment. Payment is recorded for admin verification, not charged by this CRM.
- The staff order details page shows email queue status. Use End buyer to clear that visit's cart and favourites, keeping staff signed in. Start another buyer. Staff sign out deletes the authenticated session and its active buyer visit. Staff dashboard, buyers, orders and payments remain staff-wide; this is a staff-operated workspace, not an unattended buyer kiosk.
- Admin updates order and payment status as before; the tracking page displays those updates. Orders and original admin functionality are retained.

## Verification checklist (run locally with MySQL and configured email)
1. Login at `/staff/login`, register a new buyer, verify staff dashboard shows the active buyer and a zero-order buyer in directory.
2. Add a favourite and cart item. Check checkout profile is locked; provide address and create a wholesale order. Inspect Orders and Admin for matching buyer and totals. Check payment verification still works.
3. Confirm email outbox status, receive email, open link in a private browser without staff login. Verify design list and totals; modify a token character and check rejection. Change order status in admin and verify buyer tracking updates.
4. End buyer; confirm staff remains logged in, register a different buyer, check empty cart/favourites. Select returning buyer with correct mobile/email; confirm old orders remain in staff directory. Confirm stale tabs cannot checkout against another visit.
5. Check login and registration at 768x1024, 1024x768, 1280x800, and mobile. Login and registration fit normal tablet viewports; long dashboard/checkout content scrolls vertically, wide tables scroll locally. Test zoom and keyboard access.

## Validation performed in packaging environment
Existing static source checks and TypeScript syntax parsing performed. Full dependency installation, typecheck/build, MySQL integration, actual email delivery and physical tablet/browser testing require local verification; no claim of a production-certified release is made.
