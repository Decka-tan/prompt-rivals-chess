#!/bin/sh
# A fixed address in front of a server whose own address changes (deploy/quick.sh): a Vercel project without any code, which passes
# every request on and adds a key. The server believes only requests with that key (FRONT_KEY in server/limits.js).
#   ORIGIN=something.trycloudflare.com FRONT_KEY=... sh deploy/front.sh PROJECT      (needs the vercel command, signed in)
# Run it again whenever ORIGIN has changed. The address of the project stays.
set -eu
PROJECT=${1:?the name of the Vercel project}; VERCEL=${VERCEL:-vercel}
case "${ORIGIN:?}" in *[!a-z0-9.-]*|-*|.*) echo 'ORIGIN is a host name without https://' >&2; exit 1;; esac
[ "${#FRONT_KEY}" -ge 32 ] || { echo 'FRONT_KEY: 32 characters or more' >&2; exit 1; }
DIR=$(mktemp -d); trap 'rm -rf "$DIR"' EXIT; cd "$DIR"
cat > vercel.json <<JSON
{
  "\$schema": "https://openapi.vercel.sh/vercel.json",
  "routes": [{
    "src": "/(.*)", "dest": "https://$ORIGIN/\$1",
    "transforms": [{ "type": "request.headers", "op": "set", "target": { "key": "x-front-key" }, "args": "\$FRONT_KEY", "env": ["FRONT_KEY"] }]
  }]
}
JSON
$VERCEL link --yes --project "$PROJECT" >/dev/null
printf %s "$FRONT_KEY" | $VERCEL env add FRONT_KEY --environment production --force --confirm-name FRONT_KEY --sensitive --yes >/dev/null
$VERCEL deploy --prod --yes
