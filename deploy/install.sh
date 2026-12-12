#!/usr/bin/env bash
# Run on the VPS. Use only a reviewed full commit from Nairod36/BoardForge.
set -Eeuo pipefail
umask 077

fail() { printf 'BoardForge — %s\n' "$*" >&2; exit 1; }
root=/opt/boardforge

docker_setup() {
  if ! command -v docker >/dev/null; then
    # shellcheck source=/dev/null
    . /etc/os-release
    case "$ID" in debian|ubuntu) ;; *) fail 'Installez Docker Engine et Docker Compose.' ;; esac
    local distro=${UBUNTU_CODENAME:-$VERSION_CODENAME}
    local repo="https://download.docker.com/linux/$ID"
    install -d -m 0755 /etc/apt/keyrings
    curl -fsSL --retry 3 "$repo/gpg" -o /etc/apt/keyrings/boardforge-docker.asc
    chmod 0644 /etc/apt/keyrings/boardforge-docker.asc
    printf 'deb [arch=%s signed-by=/etc/apt/keyrings/boardforge-docker.asc] %s %s stable\n' \
      "$(dpkg --print-architecture)" "$repo" "$distro" > /etc/apt/sources.list.d/boardforge-docker.list
    chmod 0644 /etc/apt/sources.list.d/boardforge-docker.list
    apt-get update
    apt-get install --no-remove -y --no-install-recommends docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
    systemctl enable --now docker
  fi
  docker info >/dev/null || fail 'Docker Engine est arrêté ou inaccessible.'
  docker compose version >/dev/null || fail 'Docker Compose v2 ou supérieur est requis.'
  docker buildx version >/dev/null || fail 'Le module Docker Buildx est requis.'
}

preflight() {
  [[ $EUID == 0 ]] || fail 'Exécuter en tant que root.'
  [[ $revision =~ ^[a-f0-9]{40}$ ]] || fail 'SHA Git invalide.'
  [[ $domain =~ ^([a-z0-9][a-z0-9-]*\.)+[a-z]{2,}$ && ${#domain} -le 253 ]] || fail 'Nom de domaine invalide.'
  [[ $address =~ ^([0-9]{1,3}\.){3}[0-9]{1,3}$ ]] || fail 'IPv4 invalide.'
  local records
  records=$(getent ahostsv4 "$domain" | awk '{print $1}' | sort -u) || fail "DNS indisponible pour $domain."
  [[ $records == "$address" ]] || fail "Le DNS doit pointer uniquement vers $address. Réponse pour $domain — $records."
  [[ -d /run/systemd/system ]] || fail 'Systemd est requis pour le renouvellement HTTPS.'
  export DEBIAN_FRONTEND=noninteractive
  if ! command -v git >/dev/null || ! command -v ss >/dev/null || ! command -v openssl >/dev/null || ! command -v curl >/dev/null; then
    apt-get update
    apt-get install --no-remove -y --no-install-recommends ca-certificates curl git openssl iproute2
  fi
  exec 9>/run/boardforge.lock
  flock -n 9 || fail 'Une installation ou un renouvellement est en cours.'
  if [[ ! -f "$root/production.env" ]]; then
    [[ ! -e "$root" ]] || fail "Le dossier $root existe déjà sans configuration reconnue."
    local listeners
    listeners=$(ss -H -ltn '( sport = :80 or sport = :443 )')
    [[ -z $listeners ]] || fail 'Port 80 ou 443 occupé. Aucun serveur web existant ne sera arrêté.'
  else
    grep -Fxq "DOMAIN=$domain" "$root/production.env" || fail 'Un autre domaine est configuré.'
  fi
  docker_setup
  if [[ ! -f "$root/production.env" ]]; then
    local existing volumes
    existing=$(docker ps -aq --filter label=com.docker.compose.project=boardforge)
    volumes=$(docker volume ls -q --filter 'name=^boardforge_')
    [[ -z $existing && -z $volumes ]] || fail 'Des ressources Docker BoardForge existent déjà. Restaurez la configuration avant de relancer.'
  fi
}

prepare() {
  install -d -m 0700 "$root" "$root/releases" "$root/backups"
  if [[ ! -f "$root/production.env" ]]; then
    {
      printf 'DOMAIN=%s\n' "$domain"
      for key in PG_PASSWORD DB_PASSWORD ROOM_PASSWORD AUTH_SECRET; do
        value=$(openssl rand -hex 32)
        printf '%s=%s\n' "$key" "$value"
      done
    } > "$root/production.env.new"
    mv "$root/production.env.new" "$root/production.env"
  fi
  chmod 0600 "$root/production.env"
  if [[ ! -d "$release" ]]; then
    local stage
    stage=$(mktemp -d "$root/releases/source.XXXXXXXX")
    git -C "$stage" init -q
    git -C "$stage" fetch -q --depth=1 --no-tags https://github.com/Nairod36/BoardForge.git "$revision"
    [[ $(git -C "$stage" rev-parse FETCH_HEAD) == "$revision" ]] || fail 'Version Git inattendue.'
    (umask 022 && git -C "$stage" checkout -q --detach "$revision")
    mv -T "$stage" "$release"
  fi
  [[ $(git -C "$release" rev-parse HEAD) == "$revision" ]] || fail 'Version locale inattendue.'
  git -C "$release" diff --exit-code --quiet HEAD || fail 'Sources locales modifiées.'
  cd "$release"
  printf 'RELEASE=%s\n' "$revision" > release.env
  unset DOMAIN AUTH_SECRET DB_PASSWORD PG_PASSWORD ROOM_PASSWORD RELEASE
  dc=(docker compose -p boardforge --env-file "$root/production.env" --env-file "$release/release.env" -f "$release/compose.production.yaml")
  "${dc[@]}" --profile maintenance config -q
}

start_stack() {
  echo "Construction séquentielle du serveur et de l’éditeur…"
  "${dc[@]}" build --pull api
  "${dc[@]}" build --pull web
  "${dc[@]}" --profile maintenance pull certbot
  "${dc[@]}" up --wait -d db
  local dump
  dump="$root/backups/$(date -u +%Y%m%dT%H%M%SZ).dump"
  "${dc[@]}" exec -T db pg_dump -U postgres -d boardforge -Fc > "$dump.partial"
  mv "$dump.partial" "$dump"
  "${dc[@]}" run --rm -T --no-deps migrate
  "${dc[@]}" exec -T db psql -X -q -U postgres -d boardforge < deploy/access.sql
  "${dc[@]}" up -d --wait --no-build api multiplayer
  "${dc[@]}" up -d --no-deps --force-recreate --no-build web
  local probe=(curl -fsS --retry 12 --retry-delay 2 --retry-connrefused --connect-timeout 5 --max-time 10)
  "${probe[@]}" --resolve "$domain:80:127.0.0.1" "http://$domain/" -o /dev/null
  echo "Validation HTTP du domaine et émission du certificat Let’s Encrypt…"
  "${dc[@]}" run --rm -T --no-deps certbot certonly --webroot -w /var/www/acme \
    --cert-name boardforge --keep-until-expiring --non-interactive --agree-tos --register-unsafely-without-email -d "$domain"
  "${dc[@]}" restart web
  probe+=(--resolve "$domain:443:127.0.0.1")
  "${probe[@]}" "https://$domain/" | grep -q '<title>BoardForge'
  "${probe[@]}" "https://$domain/api/healthz" | grep -q '"ok":true'
  "${probe[@]}" "https://$domain/rooms/tables" -o /dev/null
  ln -sfn "$release" "$root/next"
  mv -Tf "$root/next" "$root/current"
  install -m 0644 deploy/boardforge-renew.service deploy/boardforge-renew.timer /etc/systemd/system/
  systemctl daemon-reload
  systemctl enable --now boardforge-renew.timer
  echo "BoardForge — éditeur, API et salles vérifiés sur le serveur. https://$domain/"
}

main() {
  [[ $# == 3 ]] || fail 'Usage — bash deploy/install.sh SHA DOMAINE IPV4'
  revision=$1
  domain=$2
  address=$3
  release="$root/releases/$revision"
  preflight
  prepare
  start_stack
}
main "$@"
