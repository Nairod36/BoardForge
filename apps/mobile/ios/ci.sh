#!/usr/bin/env bash
# Run on an ephemeral GitHub-hosted macOS runner only.
set -euo pipefail
if [[ -z "${IOS_CERTIFICATE_BASE64:-}${IOS_PROFILE_BASE64:-}${IOS_TEAM_ID:-}${IOS_CERTIFICATE_PASSWORD:-}" ]]; then
  exec bash apps/mobile/ios/build.sh
fi
: "${IOS_TEAM_ID:?}" "${IOS_PROFILE_BASE64:?}" "${IOS_CERTIFICATE_BASE64:?}" "${IOS_CERTIFICATE_PASSWORD:?}"
umask 077
work=$(mktemp -d)
chain="$work/build.keychain-db"
password=$(openssl rand -hex 24)
profile=""
cleanup() {
  if [[ -n "$profile" ]]; then rm -f "$profile"; fi
  security delete-keychain "$chain" >/dev/null 2>&1 || true
  rm -rf "$work"
}
trap cleanup EXIT
printf %s "$IOS_CERTIFICATE_BASE64" | base64 -D > "$work/key.p12"
printf %s "$IOS_PROFILE_BASE64" | base64 -D > "$work/app.mobileprovision"
security cms -D -i "$work/app.mobileprovision" > "$work/profile.plist"
uuid=$(/usr/libexec/PlistBuddy -c 'Print UUID' "$work/profile.plist")
[[ $uuid =~ ^[a-fA-F0-9-]{36}$ ]]
[[ $(/usr/libexec/PlistBuddy -c 'Print Entitlements:application-identifier' "$work/profile.plist") == "$IOS_TEAM_ID.org.boardforge.play" ]]
IOS_PROFILE_NAME=$(/usr/libexec/PlistBuddy -c 'Print Name' "$work/profile.plist")
export IOS_PROFILE_NAME
folder="$HOME/Library/Developer/Xcode/UserData/Provisioning Profiles"
mkdir -p "$folder"
profile="$folder/$uuid.mobileprovision"
cp "$work/app.mobileprovision" "$profile"
security create-keychain -p "$password" "$chain"
security set-keychain-settings -lut 3600 "$chain"
security unlock-keychain -p "$password" "$chain"
security import "$work/key.p12" -k "$chain" -P "$IOS_CERTIFICATE_PASSWORD" -T /usr/bin/codesign -T /usr/bin/security
security set-key-partition-list -S apple-tool:,apple:,codesign: -s -k "$password" "$chain" >/dev/null
security list-keychains -d user -s "$chain"
unset IOS_CERTIFICATE_BASE64 IOS_CERTIFICATE_PASSWORD IOS_PROFILE_BASE64
bash apps/mobile/ios/build.sh
