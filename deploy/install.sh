#!/usr/bin/env bash
# Run on the VPS. A full SHA pins one deployment. "main" opts into polling.
set -Eeuo pipefail
umask 077

fail() { printf 'BoardForge — %s\n' "$*" >&2; exit 1; }
root=/opt/boardforge
origin=https://github.com/Nairod36/BoardForge.git
units=/etc/systemd/system
lock=/run/boardforge.lock
export GIT_TERMINAL_PROMPT=0

resolve_main() {
  local head
  head=$(timeout 45 git ls-remote --exit-code --refs "$origin" refs/heads/main) || fail 'Lecture de main impossible.'
  revision=${head%%$'\t'*}
  [[ $revision =~ ^[a-f0-9]{40}$ && $head == "$revision"$'\trefs/heads/main' ]] || fail 'Réponse Git invalide.'
}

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

# The first upgrade may still be built by an older installer that only writes RELEASE.
package_version() {
  sed -nE 's/^[[:space:]]*"version":[[:space:]]*"([^"]+)".*/\1/p' "$1/package.json"
}

web_version() {
  local base current patch
  base=$(package_version "$release")
  [[ $base =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]] || fail 'Version du projet invalide.'
  if [[ -n $previous ]]; then
    current=$(sed -n 's/^BOARDFORGE_VERSION=//p' "$previous/release.env")
    if [[ -z $current ]]; then current=$(package_version "$previous"); fi
    if [[ $current =~ ^[0-9]+\.[0-9]+\.[0-9]+$ && ${current%.*} == "${base%.*}" ]]; then
      patch=${current##*.}
      if [[ $previous != "$release" ]]; then patch=$((patch + 1)); fi
      if (( patch > ${base##*.} )); then base="${base%.*}.$patch"; fi
    fi
  fi
  printf '%s\n' "$base"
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
    stage=$(mktemp -d "$root/releases/source.XXXXXXXX")
    git -C "$stage" init -q
    timeout 180 git -C "$stage" fetch -q --depth=1 --no-tags "$origin" "$revision"
    [[ $(git -C "$stage" rev-parse FETCH_HEAD) == "$revision" ]] || fail 'Version Git inattendue.'
    (umask 022 && git -C "$stage" checkout -q --detach "$revision")
    mv -T "$stage" "$release"
    stage=
    if [[ $mode != pinned ]]; then touch "$release/.automatic"; fi
  fi
  [[ $(git -C "$release" rev-parse HEAD) == "$revision" ]] || fail 'Version locale inattendue.'
  git -C "$release" diff --exit-code --quiet HEAD || fail 'Sources locales modifiées.'
  cd "$release"
  if [[ $mode != pinned ]]; then
    if [[ ! -f deploy/boardforge-update.timer || ! -f deploy/boardforge-update.service ]] ||
      ! grep -Fq -- '--auto' deploy/install.sh || ! bash -n deploy/install.sh; then
      fail 'Cette révision ne prend pas en charge la mise à jour automatique.'
    fi
  fi
  local version
  version=$(web_version)
  printf 'RELEASE=%s\nBOARDFORGE_VERSION=%s\n' "$revision" "$version" > release.env
  unset DOMAIN AUTH_SECRET DB_PASSWORD PG_PASSWORD ROOM_PASSWORD RELEASE BOARDFORGE_VERSION
  dc=(docker compose -p boardforge --env-file "$root/production.env" --env-file "$release/release.env" -f "$release/compose.production.yaml")
  "${dc[@]}" --profile maintenance config -q
}

# Docker can accept a connection before Nginx is ready to negotiate TLS.
# curl's --retry-connrefused does not cover this handshake error (35).
check_homepage() {
  local body code attempt
  for attempt in {1..5}; do
    if body=$("$@" "https://$domain/"); then
      [[ $body == *'<title>BoardForge'* ]] || return 1
      return 0
    else
      code=$?
    fi
    if (( code != 35 || attempt == 5 )); then return "$code"; fi
    echo "BoardForge — négociation TLS interrompue, nouvel essai dans une seconde ($attempt/4)." >&2
    sleep 1
  done
}

# Use the same checks for the candidate and for the last known good stack.
check_stack() {
  local probe=(curl -fsS --retry 12 --retry-delay 2 --retry-connrefused --connect-timeout 5 --max-time 10
    --resolve "$domain:443:127.0.0.1")
  check_homepage "${probe[@]}" || return 1
  "${probe[@]}" "https://$domain/api/healthz" | grep -q '"ok":true' || return 1
  "${probe[@]}" "https://$domain/rooms/tables" | grep '^[[:space:]]*\[' >/dev/null || return 1
  # Older manual installations do not yet expose a release identifier.
  if [[ -f "$1/deploy/boardforge-update.timer" ]]; then
    "${probe[@]}" "https://$domain/version.txt" | grep -Fxq "${1##*/}" || return 1
  fi
}

rollback() {
  local old=(docker compose -p boardforge --env-file "$root/production.env"
    --env-file "$previous/release.env" -f "$previous/compose.production.yaml")
  echo "BoardForge — réactivation de ${previous##*/}." >&2
  "${old[@]}" up -d --wait --no-deps --no-build api multiplayer &&
    "${old[@]}" up -d --no-deps --force-recreate --no-build web &&
    check_stack "$previous"
}

finish() {
  local status=$1
  trap - EXIT
  set +e
  if [[ -n $stage ]]; then rm -rf -- "$stage"; fi
  if [[ -n $dump ]]; then rm -f -- "$dump.partial"; fi
  if [[ ${draining:-no} == yes ]]; then
    "${dc[@]}" exec -T multiplayer node apps/multiplayer/src/drain.mjs cancel || echo "Impossible d’annuler la pause." >&2
  fi
  if (( status != 0 )); then
    echo "BoardForge — déploiement de $revision en échec." >&2
    if [[ $mode == auto ]]; then
      printf '%s\n' "$revision" > "$root/failed"
      echo 'Nouvel essai dans 30 minutes ou dès le prochain commit.' >&2
    fi
    if [[ $switched == yes && -n $previous ]]; then
      if rollback; then
        echo 'BoardForge — version précédente vérifiée. Base de données inchangée par le retour arrière.' >&2
      else
        echo 'BoardForge — échec du retour arrière, intervention requise.' >&2
      fi
    fi
  fi
  exit "$status"
}

start_stack() {
  echo "BoardForge — construction de $revision."
  "${dc[@]}" build --pull api
  "${dc[@]}" build --pull web
  if [[ $mode != auto ]]; then "${dc[@]}" --profile maintenance pull certbot; fi
  # Query the running process, never infer idleness from the public room list.
  if [[ -n $previous && -f "$previous/apps/multiplayer/src/drain.mjs" ]]; then
    echo "BoardForge — fin des parties en cours puis préavis de 30 secondes."
    draining=yes
    local status
    status=$("${dc[@]}" exec -T multiplayer node apps/multiplayer/src/drain.mjs)
    case "$status" in
      ready) ;;
      deferred)
        draining=no
        echo "BoardForge — report de la mise à jour, parties encore actives."
        exit 0 ;;
      *) fail "État des parties inconnu, déploiement interrompu." ;;
    esac
  fi
  "${dc[@]}" up --wait -d db
  local dir="$root/backups"
  if [[ $mode == auto ]]; then
    dir="$dir/automatic"
    install -d -m 0700 "$dir"
  fi
  dump="$dir/$(date -u +%Y%m%dT%H%M%SZ).dump"
  "${dc[@]}" exec -T db pg_dump -U postgres -d boardforge -Fc > "$dump.partial"
  [[ -s "$dump.partial" ]] || fail 'Export PostgreSQL vide.'
  mv "$dump.partial" "$dump"
  if [[ $mode == auto ]]; then prune_dumps; fi
  "${dc[@]}" run --rm -T --no-deps migrate
  "${dc[@]}" exec -T db psql -X -q -U postgres -d boardforge < deploy/access.sql
  if [[ ${draining:-no} == yes ]]; then
    # If the multiplayer process restarted during migrations, never cut over blindly.
    [[ $("${dc[@]}" exec -T multiplayer node apps/multiplayer/src/drain.mjs check) == ready ]] || fail "Le serveur multijoueur a changé."
  fi
  switched=yes
  "${dc[@]}" up -d --wait --no-build api multiplayer
  draining=no
  "${dc[@]}" up -d --no-deps --force-recreate --no-build web
  if [[ $mode != auto ]]; then
    curl -fsS --retry 12 --retry-delay 2 --retry-connrefused --connect-timeout 5 --max-time 10 \
      --resolve "$domain:80:127.0.0.1" "http://$domain/" -o /dev/null
    echo "Validation HTTP du domaine et émission du certificat Let’s Encrypt…"
    "${dc[@]}" run --rm -T --no-deps certbot certonly --webroot -w /var/www/acme \
      --cert-name boardforge --keep-until-expiring --non-interactive --agree-tos --register-unsafely-without-email -d "$domain"
    "${dc[@]}" restart web
  fi
  check_stack "$release" || fail 'Vérification HTTPS échouée.'
}

activate() {
  install -m 0644 deploy/boardforge-renew.service deploy/boardforge-renew.timer "$units/"
  if [[ $mode != pinned ]]; then
    install -m 0644 deploy/boardforge-update.service deploy/boardforge-update.timer "$units/"
    printf '%s\n' "$address" > "$root/public-ipv4.new"
    mv "$root/public-ipv4.new" "$root/public-ipv4"
  fi
  systemctl daemon-reload
  systemctl enable --now boardforge-renew.timer
  if [[ $mode == enable ]]; then
    systemctl enable --now boardforge-update.timer
    systemctl is-active --quiet boardforge-update.timer || fail 'Minuteur de mise à jour inactif.'
    echo 'BoardForge — suivi automatique de main activé.'
  fi
  ln -sfn "$release" "$root/next"
  mv -Tf "$root/next" "$root/current"
  switched=no
  rm -f "$root/failed"
  echo "BoardForge — version $revision vérifiée sur https://$domain/"
}

# Limit retention to generated files and tags owned by automatic deployments.
prune_dumps() {
  local path
  local -a dumps=()
  for path in "$root"/backups/automatic/*.dump; do
    if [[ ${path##*/} =~ ^[0-9]{8}T[0-9]{6}Z\.dump$ ]]; then dumps+=("$path"); fi
  done
  while (( ${#dumps[@]} > 7 )); do
    rm -f -- "${dumps[0]}"
    dumps=("${dumps[@]:1}")
  done
}

prune_releases() {
  local path sha changes image
  for path in "$root"/releases/*; do
    sha=${path##*/}
    [[ ! -L $path && -f "$path/.automatic" && $sha =~ ^[a-f0-9]{40}$ && $path != "$release" && $path != "$previous" ]] || continue
    [[ $(git -C "$path" rev-parse HEAD) == "$sha" ]] || continue
    changes=$(git -C "$path" status --porcelain --untracked-files=all --ignored -- . ':!release.env' ':!.automatic') || continue
    [[ -z $changes ]] || continue
    for image in boardforge-server boardforge-web; do
      if docker image inspect "$image:$sha" >/dev/null 2>&1; then
        docker image rm --no-prune "$image:$sha" || continue 2
      fi
    done
    rm -rf -- "$path"
  done
}

main() {
  [[ $EUID == 0 ]] || fail 'Exécuter en tant que root.'
  exec 9>"$lock"
  if ! flock -n 9; then
    if [[ ${1:-} == --auto ]]; then return 0; fi
    fail 'Une installation ou un renouvellement est en cours.'
  fi
  previous=
  if [[ -L "$root/current" ]]; then
    previous=$(readlink -e "$root/current") || fail 'Lien current invalide.'
    [[ $previous == "$root/releases/"* && -f "$previous/release.env" ]] || fail 'Installation actuelle inconnue.'
  fi
  if [[ $# == 1 && $1 == --auto ]]; then
    mode=auto
    [[ -n $previous && -s "$root/public-ipv4" && -s "$root/production.env" ]] || fail 'Activer le suivi de main au préalable.'
    resolve_main
    if [[ $previous == "$root/releases/$revision" ]]; then
      # The previous installer deploys this revision. Bootstrap the alias on
      # the first idle poll, outside the release switch and its rollback path.
      if [[ ! -e "$root/duckdns-renew-queued" ]] && grep -Fxq 'DOMAIN=boardforge.fr' "$root/production.env"; then
        # renew.sh takes the same flock after this process exits.
        systemctl start --no-block boardforge-renew.service
        touch "$root/duckdns-renew-queued"
      fi
      return 0
    fi
    if [[ -f "$root/failed" && $(<"$root/failed") == "$revision" ]] &&
      (( $(date +%s) - $(stat -c %Y "$root/failed") < 1800 )); then return 0; fi
    domain=$(sed -n 's/^DOMAIN=//p' "$root/production.env")
    address=$(<"$root/public-ipv4")
    preflight
  else
    [[ $# == 3 ]] || fail 'Usage — bash deploy/install.sh main|SHA DOMAINE IPV4'
    revision=$1
    domain=$2
    address=$3
    if [[ $revision == main ]]; then
      mode=enable
      preflight
      resolve_main
    else
      mode=pinned
      [[ $revision =~ ^[a-f0-9]{40}$ ]] || fail 'SHA Git invalide.'
      if systemctl is-active --quiet boardforge-update.timer || systemctl is-enabled --quiet boardforge-update.timer; then
        fail 'Suspendre le suivi de main avec systemctl disable --now boardforge-update.timer avant de fixer un SHA.'
      fi
      preflight
    fi
  fi
  release="$root/releases/$revision"
  stage='' dump='' switched=no
  trap 'finish "$?"' EXIT
  trap 'exit 143' TERM
  trap 'exit 130' INT
  prepare
  start_stack
  activate
  trap - EXIT INT TERM
  if [[ $mode != pinned ]]; then prune_releases || echo 'Nettoyage incomplet.' >&2; fi
}
main "$@"
