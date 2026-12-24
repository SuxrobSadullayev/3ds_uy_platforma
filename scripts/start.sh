#!/bin/sh
# Container entrypoint for PaaS hosts (Railway) that have no separate cron service:
# serves the app and, with INTERNAL_CRON=true, ticks /api/cron every minute.
set -u
node server.js &
APP=$!
trap 'kill -TERM "$APP" 2>/dev/null' TERM INT
if [ "${INTERNAL_CRON:-false}" = "true" ] && [ -n "${CRON_SECRET:-}" ]; then
  (
    sleep 30
    while kill -0 "$APP" 2>/dev/null; do
      wget -q -O /dev/null --post-data='' --header="Authorization: Bearer $CRON_SECRET" "http://127.0.0.1:${PORT:-3000}/api/cron" || echo "[cron] tick failed"
      sleep 60
    done
  ) &
fi
wait "$APP"
STATUS=$?
# A trapped signal interrupts the first wait; wait again for the real exit status.
kill -0 "$APP" 2>/dev/null && { wait "$APP"; STATUS=$?; }
exit "$STATUS"
