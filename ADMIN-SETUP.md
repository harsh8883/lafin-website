# LA FIN Admin Panel — Cloudflare Setup Guide

Your admin panel lives at `/admin.html` and uses **Cloudflare Workers + Static Assets + D1 database**.
No passwords or secrets are stored in your code or GitHub repo.

> **Security tip:** Because you shared a password earlier in chat, please choose a **new strong password** when running step 3 below.

## 1. Create the D1 database
Open PowerShell in `e:\lafin-website`:

```powershell
npx wrangler login
npx wrangler d1 create lafin-db
```

Copy the `database_id` printed by Wrangler and paste it into `wrangler.jsonc` replacing `REPLACE_WITH_YOUR_D1_DATABASE_ID`.

## 2. Create the tables and seed inventory
Run the migration once on the remote database:

```powershell
npx wrangler d1 execute lafin-db --remote --file=./migrations/0001_init.sql
```

This creates `inventory`, `orders`, and `admin_sessions`, and seeds all 4 perfumes × 2 sizes (`20 ml` at ₹499 and `50 ml` at ₹999, stock `25` each).

## 3. Generate your password hash & set Cloudflare secrets
Run the zero-dependency helper script with your chosen admin password:

```powershell
node scripts/hash-password.mjs "H@rsh 556"
```

Then save the three secrets directly in Cloudflare (encrypted, never pushed to GitHub):

```powershell
npx wrangler secret put ADMIN_EMAIL
npx wrangler secret put ADMIN_PASSWORD_HASH
npx wrangler secret put SESSION_SECRET
```

- For `ADMIN_EMAIL`, enter your admin email address (e.g. `dhamechaharsh1@gmail.com`).
- For `ADMIN_PASSWORD_HASH`, paste the `pbkdf2$...` line printed by the script.
- For `SESSION_SECRET`, paste the random hex string printed by the script.

## 4. Deploy to Cloudflare
```powershell
git add .
git commit -m "Add Cloudflare Worker, D1 database, and admin panel"
git push
```

In your Cloudflare Workers dashboard settings for `lafin-website`:
- **Build command:** *(leave blank)*
- **Deploy command:** `npx wrangler deploy`
- **Protect with Cloudflare Access:** **OFF** (so shoppers can visit your store publicly)

Or deploy directly from PowerShell:
```powershell
npx wrangler deploy
```

## 5. Open your admin panel
Visit `https://<your-site>/admin.html` and sign in with your `ADMIN_EMAIL` and chosen password.

- **Orders tab:** View customer details, items/sizes, totals, call/WhatsApp links, change statuses (`pending` → `confirmed` → `shipped` → `delivered` → `cancelled`), optionally restore bottle stock when cancelling, and add internal notes.
- **Inventory & Prices tab:** Update `20 ml` and `50 ml` prices, MRP, stock quantities, and availability toggles. Changes save to D1 and appear live on the storefront immediately.

## Local development (optional)
1. Copy `.dev.vars.example` to `.dev.vars` and fill in your local test values (`.dev.vars` is git-ignored).
2. Seed local D1: `npx wrangler d1 execute lafin-db --local --file=./migrations/0001_init.sql`
3. Run: `npx wrangler dev`
4. Open `http://localhost:8787/admin.html`
