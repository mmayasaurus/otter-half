#!/usr/bin/env bash
# Idempotently start the shared dev servers. Safe to run at any time, by anyone, as often as you like.
#   Vite          http://127.0.0.1:5173   (proxies /api, including WebSockets, to the Worker)
#   local Worker  http://127.0.0.1:8787   (wrangler dev: local D1 + Durable Objects, no Cloudflare login)
# Logs: .tmp/dev/vite.log, .tmp/dev/worker.log
set -u
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"
mkdir -p .tmp/dev

# One starter at a time (the lock is NOT inherited by the servers: they are started with 9>&-).
exec 9>.tmp/dev/up.lock
flock -w 90 9 || { echo "dev-up: another dev-up is still running"; exit 0; }

up() { curl -s -o /dev/null -m "${2:-3}" "$1"; }
# Only a refused connection means down. The machine is often saturated: a server that accepts the connection but
# answers late (curl exit code 28) is busy, and starting a second one would only empty its log.
alive() { up "$1" 10; local rc=$?; [ "$rc" -eq 0 ] || [ "$rc" -eq 28 ]; }
wait_for() { # url, seconds
  local i=0
  while [ "$i" -lt "$2" ]; do up "$1" && return 0; sleep 1; i=$((i + 1)); done
  return 1
}

# Local servers must never go through the outbound proxy.
export NO_PROXY="localhost,127.0.0.1" no_proxy="localhost,127.0.0.1"
export WRANGLER_SEND_METRICS=false

if alive http://127.0.0.1:5173/; then
  echo "vite: already running"
else
  nohup ./node_modules/.bin/vite > .tmp/dev/vite.log 2>&1 9>&- &
  if wait_for http://127.0.0.1:5173/ 90; then echo "vite: started"; else echo "vite: FAILED to start — see .tmp/dev/vite.log"; fi
fi

# Brings the local D1 up to date, also under a running Worker (migrations only add things). The stamp keeps the
# usual "nothing new" case free: starting wrangler takes seconds.
migrate() {
  local stamp=.wrangler/state/otter-half.migrated want
  want="$(cat worker/migrations/*.sql 2>/dev/null | cksum)"
  [ -f "$stamp" ] && [ "$(cat "$stamp")" = "$want" ] && return 0
  if (cd worker && ./node_modules/.bin/wrangler d1 migrations apply otter-half --local --persist-to ../.wrangler/state) \
    > .tmp/dev/migrate.log 2>&1 < /dev/null 9>&-; then
    mkdir -p .wrangler/state && echo "$want" > "$stamp"
    echo "worker: local database is up to date"
  else
    echo "worker: local D1 migrations failed — see .tmp/dev/migrate.log"
  fi
}

if [ ! -f worker/src/index.ts ] || [ ! -f worker/wrangler.jsonc ]; then
  echo "worker: not built yet (worker/src/index.ts or worker/wrangler.jsonc is missing)"
else
  migrate
  if alive http://127.0.0.1:8787/api/health; then
    echo "worker: already running"
  else
    (
      cd worker || exit 1
      nohup ./node_modules/.bin/wrangler dev --ip 127.0.0.1 --port 8787 --var DEV:1 --persist-to ../.wrangler/state \
        > ../.tmp/dev/worker.log 2>&1 < /dev/null 9>&- &
    )
    if wait_for http://127.0.0.1:8787/api/health 120; then echo "worker: started"; else echo "worker: FAILED to start — see .tmp/dev/worker.log"; fi
  fi
fi
