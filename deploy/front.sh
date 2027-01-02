#!/bin/sh
# A fixed address in front of the server: a small Vercel project that passes every request on and adds a key. The server believes only
# requests with that key (FRONT_KEY in server/limits.js). FRONT_KEY=... and one of these, then: sh deploy/front.sh PROJECT
#   ORIGIN=chess-server.example.com   the server has an address that stays
#   ASK=chess-server.example.com      the server has a quick tunnel and says itself what it is called now (deploy/door.sh, deploy/front/middleware.js)
# Needs the vercel command, signed in. Once is enough, unless ORIGIN or ASK changes. The address of the project stays.
set -eu
PROJECT=${1:?the name of the Vercel project}; VERCEL=${VERCEL:-vercel}; HERE=$(cd "$(dirname "$0")" && pwd)
NAME=${ORIGIN:-${ASK:?ORIGIN or ASK}}; case "$NAME" in *[!a-z0-9.-]*|-*|.*) echo 'ORIGIN and ASK are host names without https://' >&2; exit 1;; esac
[ "${#FRONT_KEY}" -ge 32 ] || { echo 'FRONT_KEY: 32 characters or more' >&2; exit 1; }
DIR=$(mktemp -d); trap 'rm -rf "$DIR"' EXIT; cd "$DIR"
if [ -n "${ORIGIN:-}" ]; then cat > vercel.json <<JSON
{
  "\$schema": "https://openapi.vercel.sh/vercel.json",
  "routes": [{
    "src": "/(.*)", "dest": "https://$ORIGIN/\$1",
    "transforms": [{ "type": "request.headers", "op": "set", "target": { "key": "x-front-key" }, "args": "\$FRONT_KEY", "env": ["FRONT_KEY"] }]
  }]
}
JSON
else
  cp "$HERE/front/middleware.js" .; echo '{ "type": "module", "private": true }' > package.json
fi
$VERCEL link --yes --project "$PROJECT" >/dev/null
put() { printf %s "$2" | $VERCEL env add "$1" --environment production --force --confirm-name "$1" --sensitive --yes >/dev/null; }
put FRONT_KEY "$FRONT_KEY"; [ -n "${ORIGIN:-}" ] || put ASK "$ASK"
$VERCEL deploy --prod --yes ${STAGED:+--skip-domain}
