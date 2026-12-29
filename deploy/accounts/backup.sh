#!/usr/bin/env bash
# Nightly dump of the accounts database. Keeps 14 days.
set -euo pipefail
DIR=/var/backups/bedtime-accounts
FILE="$DIR/bedtime_accounts-$(date -u +%Y%m%d-%H%M%S).dump"
pg_dump -Fc bedtime_accounts > "$FILE.tmp"
pg_restore --list "$FILE.tmp" > /dev/null
mv "$FILE.tmp" "$FILE"
find "$DIR" -name 'bedtime_accounts-*.dump' -mtime +14 -delete
