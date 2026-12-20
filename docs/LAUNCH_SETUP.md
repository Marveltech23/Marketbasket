# Food Basket — Launch Setup Guide

Your preparation checklist for going live on:
**Cloudflare (website + photos + DNS + inbound email) · Supabase (data, login, payments logic) · Resend (outgoing email) · Monnify (payments).**

> Prices and dashboard menu names change over time — confirm on each provider's site.
> Tick each box as you go. Keep every password/key in a password manager, **never** in chat, WhatsApp or the code.

---

## The big picture

```
getfoodbasket.com  (DNS managed in Cloudflare)
├── getfoodbasket.com          → Cloudflare Pages   (website, fast from Nigeria)
├── images.getfoodbasket.com   → Cloudflare R2      (product photos, free bandwidth)
├── Email Routing          → your Gmail         (receive support@ / hello@)
├── Resend DNS records     → Resend             (send orders@ emails, no spam folder)
└── App data               → Supabase (London/Frankfurt)
                              ├── Resend   (order + password emails)
                              └── Monnify  (payments: card, transfer, USSD)

Nightly: GitHub Action → database backup → private R2 bucket
```

## Monthly cost

| Service | Plan | Cost |
|---|---|---|
| Domain (getfoodbasket.com, via Qservers) | yearly | ~$10–15 / year |
| Cloudflare Pages + R2 + DNS + Email Routing | Free | $0 |
| Supabase | Free → Pro when DB ≈ 350 MB | $0 → $25/mo |
| Resend | Free (3,000 emails/mo) → Pro at ~50 orders/day | $0 → $20/mo |
| Monnify | Per transaction only | see monnify.com/pricing (card and transfer fees differ) |
| GitHub | Free | $0 |

---

## Phase 0 — Start these NOW (they take the longest)

- [ ] **CAC business registration** (if not done). Monnify needs it to fully activate your account.
- [ ] **Business bank account** in the business name (for Monnify settlements).
- [ ] **Dollar-capable card** (domiciliary / virtual USD card). Cloudflare R2 needs a card on file even on free; Supabase Pro bills in USD.
- [ ] **A password manager** (Bitwarden is free) to store everything below.
- [ ] **A business Gmail** (e.g. marketbasketabuja@gmail.com) — use this to sign up to every service, not your personal email.

---

## Phase 1 — Domain + Cloudflare

1. [x] **Buy the domain** — `getfoodbasket.com` (registrar: Qservers). ✅
2. [x] **Create a Cloudflare account** → *Add a site* → enter your domain → choose **Free** plan.
3. [x] Cloudflare shows you **2 nameservers** (`lorna` / `moura.ns.cloudflare.com`). Log into your registrar and replace its nameservers with Cloudflare's. (Takes a few minutes to 24h.)
4. [ ] Wait for Cloudflare to say **"Active"**.
5. [ ] SSL/TLS → set mode to **Full (strict)**. Turn on **Always Use HTTPS**.

**Save:** Cloudflare login, Account ID (right sidebar of the dashboard).

---

## Phase 2 — Supabase (production project)

1. [ ] Check your current project's region: *Project Settings → General*.
   If it isn't in Europe, **create a new production project** in **London (eu-west-2)** or **Frankfurt (eu-central-1)** — closest to Nigeria. The region cannot be changed later.
2. [ ] Set a strong **database password** → save it.
3. [ ] Apply the schema and migrations (`supabase/schema.sql`, then everything in `supabase/migrations/`) — Claude can do this with you.
4. [ ] Create your staff/admin accounts with strong passwords.

**Save from *Project Settings → API / Database*:**
- [ ] Project URL → `VITE_SUPABASE_URL`
- [ ] `anon` public key → `VITE_SUPABASE_ANON_KEY`
- [ ] `service_role` key (secret — never put in the website)
- [ ] Database connection string (**Session pooler**, port 5432) → for backups

---

## Phase 3 — Cloudflare R2 (photos + backups)

1. [ ] Cloudflare dashboard → **R2** → enable it (asks for a card; free tier = 10 GB storage, no bandwidth fees).
2. [ ] Create bucket **`foodbasket-catalog`** (product photos).
   - Settings → **Custom domain** → `images.getfoodbasket.com`
   - Settings → **CORS policy** → allow `PUT` and `GET` from `https://getfoodbasket.com` (Claude will give you the exact JSON).
3. [ ] Create bucket **`foodbasket-backups`** (private — no public access, no custom domain).
4. [ ] R2 → **Manage API tokens** → *Create API token* → permission **Object Read & Write**, limited to those two buckets.

**Save:**
- [ ] R2 Access Key ID
- [ ] R2 Secret Access Key
- [ ] Cloudflare Account ID
- [ ] Public photo URL: `https://images.getfoodbasket.com`

---

## Phase 4 — Email

### 4a. Sending (Resend)
1. [ ] Create a **Resend** account → *Domains* → **Add domain** → `getfoodbasket.com`.
2. [ ] Resend shows DNS records (SPF / DKIM / MX for bounces). Add each one in **Cloudflare → DNS** (Resend can also add them automatically if you connect Cloudflare).
3. [ ] Wait for **Verified** ✅.
4. [ ] *API Keys* → create a key with **Sending access** → save it.
5. [ ] In Cloudflare DNS add a **DMARC** record:
   `TXT  _dmarc  "v=DMARC1; p=none; rua=mailto:support@getfoodbasket.com"`

### 4b. Login / password-reset emails (Supabase → Resend)
1. [ ] Supabase → *Authentication → Emails → SMTP Settings* → enable **Custom SMTP**:
   - Host `smtp.resend.com` · Port `465` · Username `resend` · Password = **Resend API key**
   - Sender email `no-reply@getfoodbasket.com` · Sender name `Food Basket`
2. [ ] *Authentication → URL Configuration* → Site URL `https://getfoodbasket.com`, and add it to Redirect URLs.

### 4c. Receiving (Cloudflare Email Routing)
1. [x] Cloudflare → **Email → Email Routing** → enable (it adds its own MX records).
2. [x] Add your Gmail as a destination → confirm the link Cloudflare emails you.
3. [x] Create addresses: `support@`, `orders@`, `hello@` → forward to Gmail. ✅ (Gmail filter: never send to Spam)
4. [ ] (Optional) Reply *as* support@: Gmail → *Settings → Accounts → Send mail as* → add `support@getfoodbasket.com` using the same Resend SMTP details from 4b.

> ⚠️ Without `FROM_EMAIL` set, the app falls back to `onboarding@resend.dev`, which only delivers to **your own** Resend account email — customers would get nothing.

---

## Phase 5 — Monnify (payments)

How it works: the customer pays in Monnify's own window (card, bank transfer or USSD). Our server then
asks Monnify's API whether the money really arrived before the order is marked paid, and Monnify's
webhook confirms it again in the background (useful for bank transfers that take a few minutes).

1. [ ] Sign up at **app.monnify.com** and complete **business verification / KYC** (CAC certificate,
       director's ID/BVN, business bank account, address).
2. [ ] Start in **sandbox (test mode)**. On the dashboard, under *Developers → API Keys & Contracts*, note:
   - [ ] **API Key** (`MK_TEST_…`) and **Contract Code**: these two are public and go on the website.
   - [ ] **Secret Key**: private. It goes only into Supabase secrets (Phase 6), never the website or chat.
3. [ ] *Developers → Webhook URLs → Transaction Completion* →
       `https://<your-project>.supabase.co/functions/v1/monnify-webhook`
4. [ ] *Settings → Contracts* → make sure over/under-payments are **rejected** (the default). The site
       only confirms orders that are paid in full.
5. [ ] After testing, repeat step 2 with the **live** keys (`MK_PROD_…`) and swap them in Phase 6.

---

## Phase 6 — Plug everything in

### Website settings (Cloudflare Pages → Settings → Environment variables)
| Variable | Value |
|---|---|
| `VITE_SUPABASE_URL` | from Phase 2 |
| `VITE_SUPABASE_ANON_KEY` | from Phase 2 |
| `VITE_SITE_URL` | `https://getfoodbasket.com` |
| `VITE_SUPPORT_EMAIL` | `support@getfoodbasket.com` |
| `VITE_SUPPORT_PHONE_DISPLAY` | e.g. `0803 000 0000` |
| `VITE_SUPPORT_PHONE_E164` | e.g. `+2348030000000` |
| `VITE_WHATSAPP_NUMBER` | e.g. `2348030000000` |
| `VITE_MONNIFY_API_KEY` | `MK_TEST_…` while testing, `MK_PROD_…` when live (Phase 5) |
| `VITE_MONNIFY_CONTRACT_CODE` | your Monnify contract code (Phase 5) |

Changing any of these needs a new build: *Deployments → ⋯ → Retry deployment*. Add them as **Text**, not Secret.

Cloudflare Pages build settings: connect GitHub repo `Marketbasket` · Build command `npm run build` · Output folder `dist` · then *Custom domains* → add `getfoodbasket.com`.

### Supabase secrets (Edge Functions → Secrets)
| Secret | Value |
|---|---|
| `RESEND_API_KEY` | from Phase 4a |
| `FROM_EMAIL` | `Food Basket <orders@getfoodbasket.com>` |
| `ADMIN_ALERT_EMAIL` | `orders@getfoodbasket.com` (forwards to your Gmail) |
| `SITE_URL` | `https://getfoodbasket.com` |
| `ALLOWED_ORIGINS` | `https://getfoodbasket.com,https://www.getfoodbasket.com` |
| `MONNIFY_API_KEY` | same API key as the website (`MK_TEST_…` / `MK_PROD_…`) |
| `MONNIFY_SECRET_KEY` | the matching **secret** key from Phase 5 |
| `R2_ACCOUNT_ID` / `R2_ACCESS_KEY_ID` / `R2_SECRET_ACCESS_KEY` / `R2_BUCKET` / `R2_PUBLIC_URL` | from Phase 3 *(used by the photo-upload function Claude will build)* |

`SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are provided automatically.

### GitHub secrets — for nightly backups
Follow **[docs/BACKUP_AND_RESTORE.md](BACKUP_AND_RESTORE.md)** (one-time setup, steps 1–4). It lists every secret,
the `BACKUPS_ENABLED` switch, and the restore drill to do before launch.

---

## Phase 7 — Code work (Claude does this)

- [ ] Commit current uncommitted work
- [x] Cloudflare Pages config (`public/_headers`); Vercel Analytics removed — turn on Cloudflare Web Analytics in the Pages project (no code needed)
- [x] Rebrand MarketBasket Abuja → Food Basket; domain → getfoodbasket.com; new share image
- [ ] R2 photo uploads (staff-only signed upload function + Admin upload change)
- [x] Monnify checkout on the website: real payment window, server-side verification (`verify-monnify`), webhook (`monnify-webhook`), migration `005_monnify_payments.sql`, CSP updated
- [ ] Content-Security-Policy update for R2 photos
- [x] Nightly encrypted backup GitHub Action → R2 (done — see docs/BACKUP_AND_RESTORE.md)
- [ ] Deploy edge functions and run migrations on production:
      `supabase db push` (runs `005_monnify_payments.sql`), then
      `supabase functions deploy verify-monnify` and
      `supabase functions deploy monnify-webhook --no-verify-jwt`

---

## Phase 8 — Test before opening

- [ ] Site loads on `https://getfoodbasket.com` on a phone using mobile data
- [ ] Product photos load from `images.getfoodbasket.com`
- [ ] Staff can upload a product photo in Admin
- [ ] Test order with **Monnify sandbox keys**: pay with a Monnify test card and with a test bank transfer →
      order shows *Payment confirmed* → confirmation email arrives (inbox, not spam)
- [ ] Close the Monnify window without paying → order shows *Awaiting payment* with a **Pay now** button that works
- [ ] Quotation-ready and rider-dispatched emails arrive
- [ ] Staff password reset email arrives
- [ ] Email to `support@getfoodbasket.com` lands in Gmail
- [ ] Backup ran overnight and a file appears in `foodbasket-backups`
- [ ] Switch to **Monnify live keys** (website + Supabase), place one real small order, refund it
- [ ] Soft launch with friends & family for a few days → then go public 🚀

---

## After launch — weekly 5-minute check

- [ ] Supabase *Usage*: database size (upgrade to Pro at ~350 MB) and egress
- [ ] Resend: emails sent this month (upgrade near 3,000/mo)
- [ ] Latest backup file exists in R2
- [ ] Monnify: settlements arriving in your bank, no failed webhooks
