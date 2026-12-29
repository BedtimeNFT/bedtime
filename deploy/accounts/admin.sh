#!/usr/bin/env bash
# bedtime-accounts-admin: operator commands. Run as root on the server.
set -euo pipefail
ENV=/etc/bedtime-accounts/accounts.env
q() { runuser -u postgres -- psql -X -q -v ON_ERROR_STOP=1 -d bedtime_accounts "$@"; }
getv() { sed -n "s/^$1=//p" "$ENV" | tail -n1 | tr -d '"'; }
setv() { sed -i "/^$1=/d" "$ENV"; printf '%s="%s"\n' "$1" "$2" >> "$ENV"; }
sync_caddy() {
  local hosts extra
  hosts="$(getv ACCOUNTS_HOST)"
  extra="$(getv ACCOUNTS_EXTRA_HOSTS)"
  if [ -n "$extra" ]; then hosts="$hosts, $extra"; fi
  printf 'ACCOUNTS_HOSTS="%s"\n' "$hosts" > /etc/bedtime-accounts/caddy.env
}
case "${1:-help}" in
  status)
    systemctl --no-pager --lines=0 status bedtime-accounts caddy postgresql bedtime-accounts-backup.timer || true
    echo "API: https://$(getv ACCOUNTS_HOST)"
    if [ -n "$(getv RESEND_API_KEY)" ]; then echo "Email: Resend"; else echo "Email: test mode (MAIL_SINK)"; fi
    q -c 'select count(*) as accounts, count(*) filter (where "emailVerified") as verified from "user"' ;;
  mail)
    q -A -F ' | ' -v who="${2:-}" <<'SQL'
select created_at, recipient, subject, substring(body_text from 'https?://[^[:space:]]+') as link
from mail_outbox where (:'who' = '' or lower(recipient) = lower(:'who')) order by id desc limit 20;
SQL
    ;;
  verify)
    [ -n "${2:-}" ] || { echo "usage: verify EMAIL"; exit 1; }
    q -v who="$2" <<'SQL'
update "user" set "emailVerified" = true, "updatedAt" = now() where lower(email) = lower(:'who') returning email, username;
SQL
    ;;
  delete-user)
    [ -n "${2:-}" ] || { echo "usage: delete-user EMAIL"; exit 1; }
    q -v who="$2" <<'SQL'
delete from mail_outbox where lower(recipient) = lower(:'who');
delete from "user" where lower(email) = lower(:'who') returning email;
SQL
    ;;
  admin-password) getv ADMIN_MAIL_PASSWORD ;;
  set-host)
    [ -n "${2:-}" ] || { echo "usage: set-host NEW_HOST [--keep-old]"; exit 1; }
    [[ "$2" =~ ^[a-z0-9.-]+$ ]] || { echo "invalid hostname"; exit 1; }
    old="$(getv ACCOUNTS_HOST)"
    if [ "${3:-}" = "--keep-old" ] && [ "$old" != "$2" ]; then setv ACCOUNTS_EXTRA_HOSTS "$old"; else setv ACCOUNTS_EXTRA_HOSTS ""; fi
    setv ACCOUNTS_HOST "$2"; sync_caddy
    systemctl restart caddy bedtime-accounts ;;
  sync-caddy) sync_caddy ;;
  use-resend)
    [ -n "${2:-}" ] || { echo "usage: use-resend 'Bedtime Creations <noreply@example.com>'  (the API key is read from stdin)"; exit 1; }
    read -rsp "Resend API key: " key; echo
    [ -n "$key" ] || { echo "no key given"; exit 1; }
    setv RESEND_API_KEY "$key"; setv EMAIL_FROM "$2"; setv MAIL_SINK 0; setv ADMIN_MAIL_PASSWORD ""
    q -c 'delete from mail_outbox'
    systemctl restart bedtime-accounts ;;
  backup) systemctl start bedtime-accounts-backup; ls -l /var/backups/bedtime-accounts ;;
  *) echo "usage: bedtime-accounts-admin {status|mail [EMAIL]|verify EMAIL|delete-user EMAIL|admin-password|set-host HOST [--keep-old]|use-resend FROM|backup}" ;;
esac
