#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
out="$PWD/../build/ios"
assets="$PWD/../build/Assets.xcassets"
code=${BUILD_NUMBER:-1}
version=${MARKETING_VERSION:-1.0.0}
[[ $code =~ ^[1-9][0-9]{0,8}$ && $version =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]]
[[ -s ../build/player/player.js && -s ../build/art/icon.png ]]
mkdir -p "$out" "$assets/AppIcon.appiconset"
cp ../build/art/icon.png "$assets/AppIcon.appiconset/icon.png"
echo '{"info":{"author":"xcode","version":1}}' > "$assets/Contents.json"
echo '{"images":[{"filename":"icon.png","idiom":"universal","platform":"ios","size":"1024x1024"}],"info":{"author":"xcode","version":1}}' > "$assets/AppIcon.appiconset/Contents.json"
plutil -lint BoardForge/Info.plist BoardForge/PrivacyInfo.xcprivacy
xcodegen generate
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
args=(-project BoardForge.xcodeproj -scheme BoardForge -configuration Release -derivedDataPath "$work/derived" CURRENT_PROJECT_VERSION="$code" MARKETING_VERSION="$version")
xcodebuild "${args[@]}" -destination 'generic/platform=iOS Simulator' CODE_SIGNING_ALLOWED=NO build
app="$work/derived/Build/Products/Release-iphonesimulator/BoardForge.app"
test -s "$app/player.js"
test -s "$app/PrivacyInfo.xcprivacy"
ditto -c -k --keepParent "$app" "$out/BoardForge-$code-simulator.zip"
rm -f "$out/BoardForge-$code.ipa"
if [[ -z "${IOS_TEAM_ID:-}" ]]; then
  xcodebuild "${args[@]}" -destination 'generic/platform=iOS' CODE_SIGNING_ALLOWED=NO build
  exit
fi
: "${IOS_PROFILE_NAME:?}"
xcodebuild "${args[@]}" -destination 'generic/platform=iOS' -archivePath "$work/BoardForge.xcarchive" \
  CODE_SIGN_STYLE=Manual CODE_SIGN_IDENTITY='Apple Distribution' DEVELOPMENT_TEAM="$IOS_TEAM_ID" \
  PROVISIONING_PROFILE_SPECIFIER="$IOS_PROFILE_NAME" archive
python3 - "$work/export.plist" <<'PY'
import os, plistlib, sys
options = dict(method='app-store-connect', signingStyle='manual', teamID=os.environ['IOS_TEAM_ID'],
               manageAppVersionAndBuildNumber=False, provisioningProfiles={'org.boardforge.play':os.environ['IOS_PROFILE_NAME']})
with open(sys.argv[1], 'wb') as f:
    plistlib.dump(options, f)
PY
xcodebuild -exportArchive -archivePath "$work/BoardForge.xcarchive" -exportOptionsPlist "$work/export.plist" -exportPath "$work/export"
cp "$work/export/BoardForge.ipa" "$out/BoardForge-$code.ipa"
