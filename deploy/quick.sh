#!/bin/sh
# Puts the game online at a random https address: sh deploy/quick.sh. The game answers only to that one name, so the tunnel goes first.
set -eu
cd "$(dirname "$0")/.."
export CLOUDFLARED_VERSION="${CLOUDFLARED_VERSION:?a fixed version, not latest}" TUNNEL_TOKEN=unused PUBLIC_HOST=starting.invalid
dc() { docker compose -f deploy/compose.yml -f deploy/quick.yml "$@"; }
dc build -q game
dc up -d tunnel
for i in $(seq 1 40); do
  NAME=$(dc logs --no-log-prefix tunnel 2>&1 | grep -o '[a-z0-9-]*\.trycloudflare\.com' | grep -v '^api\.' | tail -1 || true)
  [ -n "$NAME" ] && break; sleep 1
done
[ -n "$NAME" ] || { echo 'the tunnel gave no address' >&2; exit 1; }
PUBLIC_HOST=$NAME
dc up -d --no-deps game
echo "https://$PUBLIC_HOST"
