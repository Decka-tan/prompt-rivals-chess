#!/bin/sh
# Builds and starts the game behind the Traefik that already runs on this server: sh deploy/door.sh
# deploy/front.env says PUBLIC_HOST (the address people use), FRONT_KEY (see deploy/front.sh) and ORIGIN_HOST (the name of this server).
# Is port 443 closed? Then also QUICK_TUNNEL=a fixed cloudflared version: the game gets a quick tunnel, and the front door asks
# http://ORIGIN_HOST/where for its name. Either way the game refuses everything that comes without the key.
set -eu
cd "$(dirname "$0")/.."
. ./deploy/front.env; export PUBLIC_HOST FRONT_KEY ORIGIN_HOST
case "${ORIGIN_HOST:?}" in *[!a-z0-9.-]*|-*|.*) echo 'ORIGIN_HOST is a host name without https://' >&2; exit 1;; esac
[ "${#FRONT_KEY}" -ge 32 ] || { echo 'FRONT_KEY: 32 characters or more' >&2; exit 1; }
export CLOUDFLARED_VERSION="${QUICK_TUNNEL:-unused}" TUNNEL_TOKEN=unused
if [ -n "${QUICK_TUNNEL:-}" ]; then export WHERE_FROM=172.30.77.3:2000; set -- -f deploy/quick.yml; else set --; fi
docker compose -f deploy/compose.yml -f deploy/door.yml "$@" build -q game
docker compose -f deploy/compose.yml -f deploy/door.yml "$@" up -d game door ${QUICK_TUNNEL:+tunnel}
