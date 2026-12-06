# v6 update: staff and buyer sessions

See **[UPGRADE-v6.md](UPGRADE-v6.md)** for the database migration, buyer workflow, email setup, and deployment verification checklist. Existing v5 users should follow that guide before starting. The older setup instructions below remain useful for the original stack.

# VIDASHA JAIPUR — Premium B2B Seller CRM (v5)

React + Vite + TypeScript, Tailwind CSS, TanStack Query · Node.js + Express · MySQL 8.

| Area | What's there |
|---|---|
| **Sign-in** | Split-screen page: brand story on the left, sign-in card on the right. `/` opens the seller sign-in; administrators use `/admin/login` (no public link). |
| **Seller workspace** | Dashboard, searchable catalogue, favourites, cart, Buy Now, checkout, orders, buyers, payment declarations. |
| **Admin console** | Overview (KPI cards, trends, insights), sales team, products + editor + import, orders pipeline, payment verification, buyers, company settings. |

Payments are never processed by this code. Sellers *declare* payments; an administrator verifies them.

## First-time setup (new install)

```bash
npm install
cp server/.env.example server/.env        # then edit DB_* and CLIENT_ORIGIN
mysql -u root -p < server/schema.sql      # creates the database and ALL tables (run once)

# Option A — demo data (development only): 520 designs, demo admin, seller and buyer
npm run seed
# Option B — real/production: create only your administrator
ADMIN_EMAIL=owner@yourcompany.com ADMIN_PASSWORD='a-long-passphrase-12+' npm run create-admin

npm run dev
```

* Seller: http://localhost:5173/seller/login  · Admin: http://localhost:5173/admin/login
* Health: http://localhost:4000/api/health
* Demo logins (seed only): `admin@vidasha.com` / `Vidasha@2026`, `seller@vidasha.com` / `Seller@2026Vidasha`. **Never use these in production**; the seed refuses to run when `NODE_ENV=production`.
* Create real sellers from **Admin → Sales Team**.

## Production deployment

1. Create a dedicated MySQL user with rights on `vidasha_crm` only (do not use `root`).
2. `server/.env` (or real environment variables, which take priority in production):
   ```
   NODE_ENV=production
   CLIENT_ORIGIN=https://crm.yourdomain.com   # exact public address, https
   TRUST_PROXY=1                              # when behind nginx / a load balancer
   DB_HOST=… DB_USER=… DB_PASSWORD=… DB_NAME=vidasha_crm
   ```
   The server refuses to start in production if `DB_PASSWORD` or `CLIENT_ORIGIN` is missing.
3. `npm ci && npm run build && npm run start` — the API also serves the built web app from the same origin, so no separate web server is required. Put it behind HTTPS (nginx/Caddy/ALB); session cookies are `Secure`, `HttpOnly`, `SameSite=Strict`.
4. Run under a process manager (systemd, PM2, Docker). The server handles `SIGTERM` gracefully.
5. Back up MySQL **and** `server/uploads/` (product photos) on a schedule.

## Quality checks

```bash
npm run check:source   # source regression checks
npm run typecheck      # server + client TypeScript
```

## Known limits (by design, not defects)

* Stock is checked at order time but **not decremented** when an order is created (made-to-order model). Adjust stock in Admin → Products.
* Typography loads from Google Fonts; allow `fonts.googleapis.com` / `fonts.gstatic.com` or self-host the fonts for locked-down networks.
* Shopify Admin API tokens are stored in the `settings` table in plain text; restrict database access accordingly.
