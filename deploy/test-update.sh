#!/usr/bin/env bash
# Real git refs and checkouts in an isolated directory. No root, network or daemon.
set -euo pipefail
cd "$(dirname "$0")/.."
box=$(mktemp -d)
box=$(realpath "$box")
trap 'rm -rf -- "$box"' EXIT
export box HOME="$box" GIT_CONFIG_NOSYSTEM=1 GIT_CONFIG_GLOBAL="$box/.gitconfig"
unset GIT_DIR GIT_WORK_TREE GIT_INDEX_FILE
remote="$box/upstream"
site="$box/boardforge"
mkdir "$box/units" "$remote"
git init -q -b main "$remote"
git config --global "url.file://$remote.insteadOf" https://github.com/Nairod36/BoardForge.git
mkdir -p "$remote/apps/multiplayer/src"
touch "$remote/apps/multiplayer/src/drain.mjs"
cp -r deploy compose.production.yaml "$remote/"
printf '{\n  "version": "0.3.1"\n}\n' > "$remote/package.json"
# Redirect privileged paths and the root check only in the temporary fixture.
# shellcheck disable=SC2016
sed -i 's@^root=.*@root=$box/boardforge@;s@^units=.*@units=$box/units@;s@^lock=.*@lock=$box/lock@;
  s@/run/systemd/system@$box/units@;s/\$EUID == 0/-d $box/' "$remote/deploy/install.sh"
publish() {
  git -C "$remote" add .
  git -C "$remote" -c user.name=Test -c user.email=test@example.org commit -qm "$1" --allow-empty
  git -C "$remote" rev-parse HEAD
}

getent() { echo '192.0.2.10 STREAM test'; }
ss() { :; }
apt-get() { return 1; }
systemctl() {
  echo "$*" >> "$box/systemctl"
  case "$*" in
    'enable --now boardforge-update.timer') touch "$box/enabled" ;;
    'is-active --quiet boardforge-update.timer'|'is-enabled --quiet boardforge-update.timer') test -e "$box/enabled" ;;
  esac
}
docker() {
  echo "$*" >> "$box/docker"
  local tag
  case "$*" in
    *' config -q')
      if [[ -n ${COMPOSE_CLI:-} ]]; then "$COMPOSE_CLI" "${@:2}"; fi ;;
    *' build --pull web') [[ ${problem:-} != build ]] ;;
    *' drain.mjs cancel'|*'/drain.mjs cancel') echo cancelled ;;
    *'/drain.mjs check') if [[ ${problem:-} == changed ]];then echo idle;else echo ready;fi ;;
    *'/drain.mjs') case ${problem:-} in
      playing) echo deferred ;;
      lost) return 1 ;;
      *) echo ready ;;
    esac ;;
    *' pg_dump '*) echo backup ;;
    *' --no-deps migrate') [[ ${problem:-} != migrate ]] ;;
    *' up '*)
      tag=$*
      tag=${tag#*releases/}
      tag=${tag%%/*}
      case "${*: -1}" in
        multiplayer) echo "$tag" > "$box/backend" ;;
        web) echo "$tag" > "$box/frontend" ;;
      esac ;;
  esac
}
curl() {
  local live
  live=$(<"$box/frontend")
  [[ $(<"$box/backend") == "$live" ]] || return 1
  case "$*" in
    */version.txt) if [[ ${problem:-} == version && $live == "$bad" ]]; then echo stale; else echo "$live"; fi ;;
    */api/healthz) if [[ ${problem:-} == api && $live == "$bad" ]]; then return 22; fi
      echo '{"ok":true}' ;;
    */rooms/tables) echo '[]' ;;
    *https://*/)
      if [[ $live == "${bad:-}" ]]; then
        echo "$live" >> "$box/attempts"
        case ${problem:-} in
          warming) if [[ ! -f "$box/warming" ]]; then touch "$box/warming"; return 35; fi ;;
          tls) return 35 ;;
          certificate) return 60 ;;
          wrongpage) echo '<title>Other</title>'; return 0 ;;
        esac
      fi
      echo '<title>BoardForge</title>' ;;
    *) echo '<title>BoardForge</title>' ;;
  esac
}
export -f getent ss apt-get systemctl docker curl

run() {
  if ! bash "$@" > "$box/result" 2>&1; then cat "$box/result" >&2; exit 1; fi
}
reject() {
  if bash "$@" > "$box/result" 2>&1; then echo 'Expected failure' >&2; exit 1; fi
}
active() {
  [[ $(readlink "$site/current") == "$site/releases/$1" ]]
  [[ $(<"$box/frontend") == "$1" && $(<"$box/backend") == "$1" ]]
}
installer="$remote/deploy/install.sh"
updater="$site/current/deploy/install.sh"
host=(atelier.example.org 192.0.2.10)
first=$(publish initial)
run "$installer" "$first" "${host[@]}"
active "$first"
grep -Fxq 'BOARDFORGE_VERSION=0.3.1' "$site/current/release.env"
# Simulate the first deployment by the previous installer.
printf 'RELEASE=%s\n' "$first" > "$site/current/release.env"
[[ ! -f "$box/enabled" ]]
cp "$site/production.env" "$box/original"
second=$(publish enable)
run "$installer" main "${host[@]}"
active "$second"
grep -Fxq 'BOARDFORGE_VERSION=0.3.2' "$site/current/release.env"
run "$installer" main "${host[@]}"
grep -Fxq 'BOARDFORGE_VERSION=0.3.2' "$site/current/release.env"
cmp "$site/production.env" "$box/original"
cmp "$remote/deploy/boardforge-update.timer" "$box/units/boardforge-update.timer"
[[ -f "$box/enabled" ]]
reject "$installer" "$first" "${host[@]}"
echo 'PASS installation, activation, protection du mode automatique et secrets'

: > "$box/docker"
run "$updater" --auto
git -C "$remote" branch preview
git -C "$remote" switch -q preview
publish other >/dev/null
run "$updater" --auto
git -C "$remote" switch -q main
third=$(publish upgrade)
(flock -n 8 && run "$updater" --auto) 8>"$box/lock"
[[ ! -s "$box/docker" ]]
active "$second"
bad=$third problem=warming run "$updater" --auto
active "$third"
grep -Fxq 'BOARDFORGE_VERSION=0.3.3' "$site/current/release.env"
[[ $(grep -cFx "$third" "$box/attempts") == 2 && ! -e "$site/failed" ]]
echo 'PASS démarrage HTTPS après une première erreur de négociation TLS'
dumps=("$site"/backups/automatic/*.dump)
[[ -s "${dumps[0]}" ]]
if grep -q 'certbot certonly' "$box/docker"; then exit 1; fi
echo 'PASS aucun redémarrage hors main ou sous verrou, mise à jour et sauvegarde'

export bad problem
bad=$(publish busy)
: > "$box/docker"
problem=playing run "$updater" --auto
active "$third"
grep -q 'report de la mise à jour' "$box/result"
! grep -qE 'pg_dump|up .*multiplayer|--no-deps migrate' "$box/docker"
[[ ! -f "$site/failed" ]]
echo 'PASS report sans interruption des parties ni migration'
for problem in build lost changed migrate tls certificate wrongpage api version; do
  bad=$(publish "$problem")
  : > "$box/docker"
  reject "$updater" --auto
  active "$third"
  [[ $(<"$site/failed") == "$bad" ]]
  if [[ $problem == migrate || $problem == lost || $problem == changed ]]; then grep -q "drain.mjs cancel" "$box/docker"; fi
  case "$problem" in
    tls|certificate|wrongpage|api|version)
      grep -q 'version précédente vérifiée' "$box/result"
      if [[ $problem == tls ]]; then
        [[ $(grep -cFx "$bad" "$box/attempts") == 5 ]]
      else
        [[ $(grep -cFx "$bad" "$box/attempts") == 1 ]]
      fi ;;
    *) if grep -q 'up .*multiplayer' "$box/docker"; then exit 1; fi ;;
  esac
  : > "$box/docker"
  run "$updater" --auto
  [[ ! -s "$box/docker" ]]
  echo "PASS échec $problem et délai avant nouvel essai"
done

unset problem
touch -d '31 minutes ago' "$site/failed"
run "$updater" --auto
active "$bad"
grep -Fxq 'BOARDFORGE_VERSION=0.3.4' "$site/current/release.env"
echo 'PASS version stable après réinstallation, report, échecs et nouvelle tentative'
[[ ! -e "$site/failed" ]]
[[ ! -e "$site/releases/$second" && -d "$site/releases/$third" && -d "$site/releases/$first" ]]
touch "$site/releases/$third/local-note"
for i in {0..9}; do touch "$site/backups/automatic/2025010${i}T000000Z.dump"; done
touch "$site/backups/manual.dump"
printf '{\n  "version": "0.4.0"\n}\n' > "$remote/package.json"
more=$(publish newer)
run "$updater" --auto
active "$more"
grep -Fxq 'BOARDFORGE_VERSION=0.4.0' "$site/current/release.env"
[[ -f "$site/releases/$third/local-note" && -e "$site/backups/manual.dump" ]]
dumps=("$site"/backups/automatic/*.dump)
[[ ${#dumps[@]} == 7 ]]
echo 'PASS nouvelle tentative, conservation des versions et des exports'

: > "$box/docker"
git -C "$remote" branch -m main offline
reject "$updater" --auto
[[ ! -s "$box/docker" ]]
active "$more"
cmp "$site/production.env" "$box/original"
echo 'PASS main indisponible, site inchangé'

# The previous installer activates the new release. The next idle poll must
# enqueue certificate setup just once, without restarting the application.
git -C "$remote" branch -m offline main
if grep -q 'start --no-block boardforge-renew.service' "$box/systemctl"; then exit 1; fi
sed -i 's/^DOMAIN=atelier.example.org$/DOMAIN=boardforge.fr/' "$site/production.env"
run "$updater" --auto
run "$updater" --auto
[[ $(grep -cx 'start --no-block boardforge-renew.service' "$box/systemctl") == 1 ]]
[[ ! -s "$box/docker" ]]
echo 'PASS amorçage DuckDNS unique après activation de la révision'
