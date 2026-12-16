#!/usr/bin/env bash
set -euo pipefail
exec 9>/run/boardforge.lock
flock -w 900 9
cd /opt/boardforge/current
dc=(docker compose -p boardforge --env-file /opt/boardforge/production.env --env-file release.env -f compose.production.yaml)
certbot=("${dc[@]}" run --rm -T --no-deps certbot)
web=("${dc[@]}" exec -T web)

# Keep the two lineages independent, including on renewal errors.
status=0
"${certbot[@]}" renew --non-interactive --quiet --cert-name boardforge --no-random-sleep-on-renew || status=1
"${web[@]}" nginx -c /tmp/boardforge.conf -t
"${web[@]}" nginx -c /tmp/boardforge.conf -s reload

if grep -Fxq 'DOMAIN=boardforge.fr' /opt/boardforge/production.env; then
  alias_host=boardforge.duckdns.org
  "${certbot[@]}" certonly --non-interactive --keep-until-expiring \
    --webroot -w /var/www/acme --cert-name boardforge-duckdns -d "$alias_host"
  "${web[@]}" sh /etc/boardforge/redirect.sh
  "${web[@]}" nginx -c /tmp/boardforge.conf -t
  "${web[@]}" nginx -c /tmp/boardforge.conf -s reload

  # Check the certificate and the first redirect, without following it.
  path='/?room=TEST&table=2'
  for attempt in {1..10}; do
    result=$(curl -sS --noproxy '*' --max-time 5 --resolve "$alias_host:443:127.0.0.1" \
      -o /dev/null -w '%{http_code} %{redirect_url}' "https://$alias_host$path") || result=
    if [[ $result == "308 https://boardforge.fr$path" ]]; then break; fi
    sleep 1
  done
  if [[ $result != "308 https://boardforge.fr$path" ]]; then
    echo "Échec de la vérification HTTPS de la redirection DuckDNS." >&2
    exit 1
  fi
fi
exit "$status"
