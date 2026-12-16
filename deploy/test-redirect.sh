#!/usr/bin/env bash
# Run against the production server image with disposable certificates and no ACME calls.
set -euo pipefail
cd "$(dirname "$0")/.."
box=$(mktemp -d)
container=
cleanup() {
  if [[ -n $container ]]; then docker rm -f "$container" >/dev/null; fi
  rm -rf "$box"
}
trap cleanup EXIT
primary=boardforge.fr
alias_host=boardforge.duckdns.org
issue() {
  local dir=$box/live/$1
  mkdir -p "$dir"
  openssl req -x509 -newkey rsa:2048 -nodes -days 1 -subj "/CN=$2" -addext "subjectAltName=DNS:$2" \
    -keyout "$dir/privkey.pem" -out "$dir/fullchain.pem" 2>/dev/null
}
issue boardforge "$primary"
mkdir -p "$box/acme/.well-known/acme-challenge"
echo proof > "$box/acme/.well-known/acme-challenge/token"
container=$(docker run -d --rm -e DOMAIN="$primary" --add-host api:127.0.0.1 --add-host multiplayer:127.0.0.1 \
  -p 127.0.0.1::8080 -p 127.0.0.1::8443 -v "$PWD/deploy/nginx:/etc/boardforge:ro" \
  -v "$box/live:/etc/letsencrypt/live:ro" -v "$box/acme:/var/www/acme:ro" \
  nginx:1.30-alpine sh /etc/boardforge/start.sh)
http=$(docker port "$container" 8080/tcp)
https=$(docker port "$container" 8443/tcp)
request=(curl --noproxy '*' -sS --max-time 6 --connect-to "::$http")
old="http://$alias_host"
path='/activity/?room=TEST%2Broom&table=2'
check_redirect() {
  [[ $("${request[@]}" -o /dev/null -w '%{http_code} %{redirect_url}' "$old$path") == "308 https://$primary$path" ]]
}
"${request[@]}" --retry 5 --retry-connrefused --retry-delay 1 -f "$old/.well-known/acme-challenge/token" | grep -Fxq proof
check_redirect
[[ $("${request[@]}" -o /dev/null -w '%{http_code}' http://invalid.example/) == 421 ]]
issue boardforge-duckdns "$alias_host"
docker exec "$container" sh /etc/boardforge/redirect.sh
docker exec "$container" nginx -c /tmp/boardforge.conf -t
docker exec "$container" nginx -c /tmp/boardforge.conf -s reload
old="https://$alias_host"
request=(curl --noproxy '*' -sS --max-time 6 --connect-to "::$https" --cacert "$box/live/boardforge-duckdns/fullchain.pem")
for i in {1..10}; do if check_redirect; then break; fi; sleep 1; done
check_redirect
path='/?room=ABC&table=3'
check_redirect
curl --noproxy '*' -fsS --connect-to "::$https" --cacert "$box/live/boardforge/fullchain.pem" \
  -o /dev/null "https://$primary/"
echo 'PASS challenge ACME, hôte inconnu, redirections HTTP et HTTPS, certificat principal'
