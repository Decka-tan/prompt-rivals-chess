#!/bin/sh
# Builds and starts the game behind the Traefik that already runs on this server: sh deploy/door.sh
# deploy/front.env says PUBLIC_HOST (the address people use), FRONT_KEY (see deploy/front.sh) and ORIGIN_HOST (the name of this server).
# The game refuses everything that comes without the key, so ORIGIN_HOST alone opens nothing.
set -eu
cd "$(dirname "$0")/.."
. ./deploy/front.env; export PUBLIC_HOST FRONT_KEY ORIGIN_HOST
case "${ORIGIN_HOST:?}" in *[!a-z0-9.-]*|-*|.*) echo 'ORIGIN_HOST is a host name without https://' >&2; exit 1;; esac
[ "${#FRONT_KEY}" -ge 32 ] || { echo 'FRONT_KEY: 32 characters or more' >&2; exit 1; }
export CLOUDFLARED_VERSION=unused TUNNEL_TOKEN=unused # compose.yml asks for them, the tunnel itself is not started
dc() { docker compose -f deploy/compose.yml -f deploy/door.yml "$@"; }
dc build -q game
dc up -d game door
echo "https://$ORIGIN_HOST"
