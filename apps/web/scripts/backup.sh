#!/usr/bin/env bash
# Hourly MongoDB backup for self-hosted deployments (Atlas users: use Continuous Cloud Backup instead).
#   DATABASE_URL=... BACKUP_DIR=/var/backups/ysb ./scripts/backup.sh
# Requires mongodump (MongoDB Database Tools). Keeps 14 days of archives. Copy BACKUP_DIR off the machine.
set -euo pipefail
: "${DATABASE_URL:?DATABASE_URL is required}"
BACKUP_DIR="${BACKUP_DIR:-/var/backups/ysb}"
KEEP_DAYS="${KEEP_DAYS:-14}"
mkdir -p "$BACKUP_DIR"
stamp="$(date -u +%Y%m%dT%H%M%SZ)"
out="$BACKUP_DIR/ysb-$stamp.archive.gz"
mongodump --uri="$DATABASE_URL" --archive="$out" --gzip --quiet
find "$BACKUP_DIR" -name 'ysb-*.archive.gz' -mtime +"$KEEP_DAYS" -delete
echo "backup written: $out ($(du -h "$out" | cut -f1))"
# Restore into a NEW database for a drill:
#   mongorestore --uri="$RESTORE_URL" --archive="$out" --gzip --nsFrom='ysb.*' --nsTo='ysb_restore.*'
