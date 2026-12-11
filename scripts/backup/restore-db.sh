#!/usr/bin/env bash
# Restore a MarketBasket database backup (made by .github/workflows/nightly-backup.yml)
# into a Supabase project.
#
# Usage:
#   TARGET_DB_URL='postgresql://postgres.xxxx:PASSWORD@aws-0-eu-west-2.pooler.supabase.com:5432/postgres' \
#     scripts/backup/restore-db.sh ~/Downloads/marketbasket-db-2027-01-15T0130Z.tar.gz.gpg
#
# Needs on your Mac:  brew install gnupg libpq   (then: brew link --force libpq)
#
# Restore into a NEW, EMPTY Supabase project (for a restore drill or a real recovery).
# Do not restore on top of a project that already has data.
set -euo pipefail

BACKUP_FILE="${1:-}"
if [[ -z "$BACKUP_FILE" || ! -f "$BACKUP_FILE" ]]; then
  echo "Usage: TARGET_DB_URL=... $0 <backup-file.tar.gz.gpg>" >&2
  exit 1
fi
if [[ -z "${TARGET_DB_URL:-}" ]]; then
  echo "Set TARGET_DB_URL to the target project's Session pooler connection string." >&2
  exit 1
fi
for tool in gpg pg_restore psql tar; do
  command -v "$tool" >/dev/null || { echo "Missing '$tool'. Run: brew install gnupg libpq && brew link --force libpq" >&2; exit 1; }
done

TARGET_HOST=$(printf '%s' "$TARGET_DB_URL" | sed -E 's#^[a-z]+://.*@([^:/]+).*#\1#')
TARGET_USER=$(printf '%s' "$TARGET_DB_URL" | sed -E 's#^[a-z]+://([^:@]+).*#\1#')

echo "Backup file : $BACKUP_FILE"
echo "Target      : $TARGET_USER @ $TARGET_HOST"
existing=$(psql "$TARGET_DB_URL" -tAc "select count(*) from information_schema.tables where table_schema='public'")
echo "Tables already in target public schema: $existing"
if [[ "$existing" != "0" ]]; then
  echo "WARNING: target is NOT empty. Restoring here will mix or clash with existing data." >&2
fi
read -r -p "Type RESTORE to continue: " answer
[[ "$answer" == "RESTORE" ]] || { echo "Cancelled."; exit 1; }

WORK=$(mktemp -d)
trap 'rm -rf "$WORK"' EXIT

echo "→ Decrypting (enter the BACKUP_ENCRYPTION_PASSPHRASE)…"
gpg --decrypt --output "$WORK/backup.tar.gz" "$BACKUP_FILE"
tar -xzf "$WORK/backup.tar.gz" -C "$WORK"
cat "$WORK/MANIFEST.txt"

# Order matters: app tables reference auth.users, so accounts go in first.
echo "→ Restoring login accounts (auth.users, auth.identities)…"
pg_restore --dbname="$TARGET_DB_URL" --no-owner --data-only "$WORK/auth.dump" || {
  echo "Some auth rows failed (often: the account already exists in the target). Review the messages above." >&2
}

echo "→ Restoring app schema + data (public)…"
echo "  (An error saying 'schema \"public\" already exists' is expected and harmless.)"
pg_restore --dbname="$TARGET_DB_URL" --no-owner "$WORK/public.dump" || true

echo "→ Checking row counts…"
psql "$TARGET_DB_URL" -qc "analyze;"
psql "$TARGET_DB_URL" -c "
  select relname as table, n_live_tup as approx_rows
  from pg_stat_user_tables where schemaname = 'public'
  order by relname;"
psql "$TARGET_DB_URL" -tAc "select 'login accounts: ' || count(*) from auth.users"

echo "Done. Next: restore files (see docs/BACKUP_AND_RESTORE.md, 'Restore files')."
