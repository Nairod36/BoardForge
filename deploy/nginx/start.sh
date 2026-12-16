#!/bin/sh
set -eu
case "${DOMAIN:-}" in
    ''|*[!a-z0-9.-]*) echo "Invalid host" >&2; exit 1;;
esac
sed "s/__DOMAIN__/$DOMAIN/g" /etc/boardforge/nginx.conf > /tmp/boardforge.conf
: > /tmp/boardforge-tls.conf
if [ -s /etc/letsencrypt/live/boardforge/fullchain.pem ]; then
    sed "s/__DOMAIN__/$DOMAIN/g" /etc/boardforge/tls.conf > /tmp/boardforge-tls.conf
fi
sh /etc/boardforge/redirect.sh
exec nginx -c /tmp/boardforge.conf -g 'daemon off;'
