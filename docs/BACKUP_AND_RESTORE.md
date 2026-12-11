# Backup & Restore — Supabase Free Plan

Supabase **Free has no backups**. This plan gives you automatic, encrypted, off-site backups for $0,
covering **both** your data and your uploaded files.

| What | How | Where | Kept |
|---|---|---|---|
| Database (orders, products, customers, settings, functions, security rules) | `pg_dump` every night, encrypted | R2 `db/daily/` | 35 days |
| Monthly snapshot | copy of the 1st-of-month backup | R2 `db/monthly/` | forever |
| Login accounts (staff + customers) | included in the database backup | — | — |
| Uploaded files (`catalog-images`, `custom-list-photos`) | mirrored every night, copy-only (a deleted file stays in the backup) | R2 `storage/` | forever |
| Extra offline copy | you download one backup a week | laptop / external drive / Google Drive | your choice |

Files: [`.github/workflows/nightly-backup.yml`](../.github/workflows/nightly-backup.yml) (runs every night at 02:30 Abuja time) ·
[`scripts/backup/restore-db.sh`](../scripts/backup/restore-db.sh) (puts a backup back).

**Worst case you lose:** up to one day of changes (the time since the last nightly run).
To narrow that on busy days, run it by hand: GitHub → *Actions* → *Nightly Backup* → **Run workflow**.

---

## One-time setup (≈ 30 minutes)

### 1. Cloudflare R2 — a private backup bucket
1. Cloudflare → **R2** → *Create bucket* → name `marketbasket-backups`. Leave public access **off**. No custom domain.
2. Bucket → *Settings* → **Object lifecycle rules** → *Add rule*:
   - Prefix `db/daily/` → **Delete objects after 35 days**.
   - (No rule for `db/monthly/` or `storage/` — those are kept.)
3. R2 → **Manage API tokens** → *Create API token* → **Object Read & Write**, limited to `marketbasket-backups` → save the **Access Key ID**, **Secret Access Key**, and your **Account ID**.

### 2. Supabase — two connection details
1. **Database connection string:** Dashboard → **Connect** → *Session pooler* (port **5432**). Replace `[YOUR-PASSWORD]` with your DB password.
   > Use the **pooler**, not "Direct connection" — GitHub's servers can't reach the direct address.
2. **Storage S3 keys:** Dashboard → *Storage* → *Settings* → **S3 Connection** → note the **Endpoint** and **Region**, then *New access key* → save the **Access key ID** and **Secret access key**.
3. Check your Postgres version: *Project Settings → Infrastructure*. If it's higher than **17**, change `PG_MAJOR` at the top of the workflow file.

### 3. GitHub — secrets and the on-switch
Repo → *Settings* → *Secrets and variables* → *Actions*.

**Secrets** tab → *New repository secret* for each:

| Secret | Value |
|---|---|
| `SUPABASE_DB_URL` | Session pooler connection string (step 2.1) |
| `SUPABASE_S3_ENDPOINT` | e.g. `https://<project-ref>.supabase.co/storage/v1/s3` |
| `SUPABASE_S3_REGION` | e.g. `eu-west-2` |
| `SUPABASE_S3_ACCESS_KEY_ID` | step 2.2 |
| `SUPABASE_S3_SECRET_ACCESS_KEY` | step 2.2 |
| `R2_ACCOUNT_ID` | step 1.3 |
| `R2_ACCESS_KEY_ID` | step 1.3 |
| `R2_SECRET_ACCESS_KEY` | step 1.3 |
| `R2_BACKUP_BUCKET` | `marketbasket-backups` |
| `BACKUP_ENCRYPTION_PASSPHRASE` | a long random password (generate one in your password manager) |

> 🔑 **Save `BACKUP_ENCRYPTION_PASSPHRASE` in your password manager AND on paper somewhere safe.**
> Without it, the backups cannot be opened — by anyone, including you.

**Variables** tab → *New repository variable* → `BACKUPS_ENABLED` = `true`.

### 4. First run
GitHub → *Actions* → **Nightly Backup** → *Run workflow*. When it's green:
- R2 → `marketbasket-backups` → you should see `db/daily/marketbasket-db-….tar.gz.gpg` and `storage/…` folders.

If a nightly run ever fails, GitHub emails you. Fix it the same day.

---

## Restore drill — do this once BEFORE launch (≈ 20 minutes)

A backup you've never restored is a guess. Supabase Free allows 2 projects, so practise on a spare one.

1. Install tools on your Mac (once):
   ```bash
   brew install gnupg libpq rclone && brew link --force libpq
   ```
2. Create a **new** Supabase project called `restore-test` (same region). Copy its Session pooler connection string.
3. Download the latest backup from R2 (`db/daily/…`) to `~/Downloads`.
4. Run:
   ```bash
   TARGET_DB_URL='postgresql://postgres.<test-ref>:<password>@<pooler-host>:5432/postgres' scripts/backup/restore-db.sh ~/Downloads/marketbasket-db-XXXX.tar.gz.gpg
   ```
5. Check the row counts it prints against your live project (*Table Editor*). Log in to the test project's app with a staff account if you like.
6. Delete the `restore-test` project.

Repeat the drill every ~3 months.

---

## Real recovery (if data is lost or the project is gone)

1. **Database:** create a fresh project (or use the damaged one only if Supabase support advises), then run `restore-db.sh` with the newest good backup, exactly as in the drill.
2. **Files:** create the buckets in the new project (run `supabase/schema.sql`'s storage section or create `catalog-images` (public) and `custom-list-photos` (private) in the dashboard), then copy files back.
   Set up rclone remotes once with `rclone config` (an `s3` remote named `r2` with provider *Cloudflare*, and one named `supa` with provider *Other* using the new project's S3 keys), then:
   ```bash
   rclone copy r2:marketbasket-backups/storage/catalog-images supa:catalog-images --progress
   ```
   ```bash
   rclone copy r2:marketbasket-backups/storage/custom-list-photos supa:custom-list-photos --progress
   ```
3. Redeploy the Edge Functions and set their secrets again (see `docs/LAUNCH_SETUP.md`, Phase 6).
4. If the project URL changed, update `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` in Cloudflare Pages and redeploy; update `SUPABASE_DB_URL` and the S3 secrets in GitHub; update the Paystack webhook URL.

---

## Weekly habit (2 minutes)

- [ ] GitHub → Actions → last 7 *Nightly Backup* runs are green ✅
- [ ] Download one backup from R2 to your laptop / external drive / Google Drive (it's encrypted, so cloud storage is fine)

## Notes

- **Privacy:** `custom-list-photos` and the database contain customer data. The R2 bucket is private, the database backup is encrypted, and only your R2 token can read it. Never make the backup bucket public.
- **Storage space:** 35 daily DB backups + monthly copies + photos fit comfortably in R2's free 10 GB while you're on Supabase Free.
- **After moving to Supabase Pro:** Supabase then makes its own daily backups too. Keep this workflow running anyway — an off-site copy you control is still the safest setup.
- If the repository is **public**, GitHub pauses scheduled workflows after 60 days with no commits. Keep the repo private (recommended) or re-enable the workflow if GitHub emails you about it.
