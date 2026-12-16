#!/bin/sh
set -eu
# Included after the main servers so that unknown hosts still receive 421.
out=/tmp/boardforge-redirect.conf
cert=/etc/letsencrypt/live/boardforge-duckdns
: > "$out.new"
if [ "$DOMAIN" = boardforge.fr ]; then
    cat > "$out.new" <<'HTTP'
server {
    listen 8080;
    server_name boardforge.duckdns.org;
    location ^~ /.well-known/acme-challenge/ { root /var/www/acme; }
    location / { return 308 https://boardforge.fr$request_uri; }
}
HTTP
    if [ -s "$cert/fullchain.pem" ] && [ -s "$cert/privkey.pem" ]; then
        cat >> "$out.new" <<'HTTPS'
server {
    listen 8443 ssl;
    http2 on;
    server_name boardforge.duckdns.org;
    ssl_certificate /etc/letsencrypt/live/boardforge-duckdns/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/boardforge-duckdns/privkey.pem;
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_session_tickets off;
    return 308 https://boardforge.fr$request_uri;
}
HTTPS
    fi
fi
mv "$out.new" "$out"
