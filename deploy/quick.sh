#!/bin/sh
# Puts the game online at a random https address: sh deploy/quick.sh. The game answers only to that one name, so the tunnel goes first.
# With a fixed address in front (deploy/front.sh) the file deploy/front.env says so (PUBLIC_HOST, FRONT_KEY): then the game answers only
# what comes through there, and the random address alone opens nothing.
set -eu
cd "$(dirname "$0")/.."
export CLOUDFLARED_VERSION="${CLOUDFLARED_VERSION:?a fixed version, not latest}" TUNNEL_TOKEN=unused PUBLIC_HOST=starting.invalid
if [ -f deploy/front.env ]; then . ./deploy/front.env; export FRONT_KEY FRONT_HOST="$PUBLIC_HOST"; fi
dc() { docker compose -f deploy/compose.yml -f deploy/quick.yml "$@"; }
dc build -q game
dc up -d tunnel
# only the line where cloudflared shows its name: further down the log holds addresses that strangers have asked for
for i in $(seq 1 40); do
  NAME=$(dc logs --no-log-prefix tunnel 2>&1 | sed -n 's/^[^ ]* INF |  *https:\/\/\([a-z0-9-]*\.trycloudflare\.com\)  *|$/\1/p' | tail -1)
  [ -n "$NAME" ] && break; sleep 1
done
[ -n "$NAME" ] || { echo 'the tunnel gave no address' >&2; exit 1; }
PUBLIC_HOST=${FRONT_HOST:-$NAME}
dc up -d --no-deps game
echo "https://$NAME"
