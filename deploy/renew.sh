#!/usr/bin/env bash
set -euo pipefail
exec 9>/run/boardforge.lock
flock -w 900 9
cd /opt/boardforge/current
dc=(docker compose -p boardforge --env-file /opt/boardforge/production.env --env-file release.env -f compose.production.yaml)
"${dc[@]}" run --rm -T --no-deps certbot renew --non-interactive --quiet --cert-name boardforge --no-random-sleep-on-renew
"${dc[@]}" exec -T web nginx -c /tmp/boardforge.conf -t
"${dc[@]}" exec -T web nginx -c /tmp/boardforge.conf -s reload
