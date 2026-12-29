#!/usr/bin/env bash
# Installs or updates the Bedtime accounts API on Ubuntu 24.04. Run as root from
# a checkout (or a folder holding server/, migrations/, scripts/migrate.mjs, deploy/).
#   ACCOUNTS_HOST=example.com bash deploy/accounts/install.sh
# Existing config, secrets and data are kept.
set -euo pipefail
SRC="$(cd "$(dirname "$0")/../.." && pwd)"
ROOT=/opt/bedtime-accounts
ETC=/etc/bedtime-accounts
NODE_VERSION="${NODE_VERSION:-v24.24.0}"
export DEBIAN_FRONTEND=noninteractive NEEDRESTART_MODE=l

if ! command -v psql >/dev/null || ! command -v caddy >/dev/null; then
  apt-get -o DPkg::Lock::Timeout=300 update -q
  apt-get -o DPkg::Lock::Timeout=300 install -yq postgresql caddy curl xz-utils
fi
id bedtime-accounts >/dev/null 2>&1 || useradd --system --no-create-home --shell /usr/sbin/nologin bedtime-accounts
install -d -m 755 "$ROOT" "$ETC"

if [ "$("$ROOT/node/bin/node" -v 2>/dev/null || true)" != "$NODE_VERSION" ]; then
  tmp="$(mktemp -d)"
  tarball="node-$NODE_VERSION-linux-x64.tar.xz"
  curl -fsSL -o "$tmp/$tarball" "https://nodejs.org/dist/$NODE_VERSION/$tarball"
  curl -fsSL "https://nodejs.org/dist/$NODE_VERSION/SHASUMS256.txt" | grep " $tarball\$" | (cd "$tmp" && sha256sum -c -)
  rm -rf "$ROOT/node"; mkdir "$ROOT/node"
  tar -xJf "$tmp/$tarball" -C "$ROOT/node" --strip-components=1 --no-same-owner
  rm -rf "$tmp"
fi
export PATH="$ROOT/node/bin:$PATH"

systemctl enable --now postgresql
q() { runuser -u postgres -- psql -X -q -v ON_ERROR_STOP=1 "$@"; }

if [ ! -f "$ETC/accounts.env" ]; then
  : "${ACCOUNTS_HOST:?Set ACCOUNTS_HOST for the first install}"
  q -c "alter system set listen_addresses = 'localhost'" -c "alter system set max_connections = 40" -c "alter system set shared_buffers = '128MB'"
  systemctl restart postgresql
  dbpass="$(openssl rand -hex 24)"
  q -c "create role bedtime_accounts login password '$dbpass'"
  q -c "create database bedtime_accounts owner bedtime_accounts" -c "revoke all on database bedtime_accounts from public"
  umask 077
  cat > "$ETC/accounts.env" <<ENV
ACCOUNTS_HOST="$ACCOUNTS_HOST"
ACCOUNTS_EXTRA_HOSTS=""
SITE_ORIGIN="https://bedtimecreations.com"
ACCOUNTS_EXTRA_ORIGINS=""
ACCOUNTS_ALLOW_PREVIEWS=1
ACCOUNTS_ALLOW_LOCALHOST=1
API_PORT=3100
DATABASE_URL="postgres://bedtime_accounts:$dbpass@127.0.0.1:5432/bedtime_accounts"
BETTER_AUTH_SECRET="$(openssl rand -hex 32)"
GAME_JWT_ALG=RS256
MAIL_SINK=1
ADMIN_MAIL_PASSWORD="$(openssl rand -hex 16)"
RESEND_API_KEY=""
EMAIL_FROM=""
ETH_RPC_URL="https://ethereum-rpc.publicnode.com"
ALCHEMY_API_KEY=""
ISLAND_DEED_CONTRACT=""
ENV
  umask 022
fi

rm -rf "$ROOT/app.new"; mkdir -p "$ROOT/app.new/scripts" "$ROOT/app.new/deploy"
cp -r "$SRC/server" "$SRC/migrations" "$ROOT/app.new/"
cp "$SRC/scripts/migrate.mjs" "$ROOT/app.new/scripts/"
cp -r "$SRC/deploy/accounts" "$ROOT/app.new/deploy/"
cp "$SRC/deploy/accounts/package.json" "$ROOT/app.new/"
(cd "$ROOT/app.new" && npm install --omit=dev --no-audit --no-fund --loglevel=error)
chmod -R a+rX "$ROOT/app.new"; chmod 755 "$ROOT/app.new/deploy/accounts/"*.sh

(cd "$ROOT/app.new" && DATABASE_URL="$(sed -n 's/^DATABASE_URL=//p' "$ETC/accounts.env" | tr -d '"')" node scripts/migrate.mjs)

rm -rf "$ROOT/app.old"
if [ -d "$ROOT/app" ]; then mv "$ROOT/app" "$ROOT/app.old"; fi
mv "$ROOT/app.new" "$ROOT/app"
D="$ROOT/app/deploy/accounts"
install -m 755 "$D/admin.sh" /usr/local/bin/bedtime-accounts-admin
bedtime-accounts-admin sync-caddy

install -d -o postgres -g postgres -m 700 /var/backups/bedtime-accounts
install -m 644 "$D/bedtime-accounts.service" "$D/bedtime-accounts-backup.service" "$D/bedtime-accounts-backup.timer" /etc/systemd/system/
install -d /etc/systemd/system/caddy.service.d
printf '[Service]\nEnvironmentFile=%s/caddy.env\n' "$ETC" > /etc/systemd/system/caddy.service.d/bedtime-accounts.conf
install -m 644 "$D/Caddyfile" /etc/caddy/Caddyfile
systemctl daemon-reload
systemctl enable bedtime-accounts bedtime-accounts-backup.timer caddy
systemctl restart bedtime-accounts caddy
systemctl start bedtime-accounts-backup.timer
