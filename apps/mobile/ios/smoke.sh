#!/usr/bin/env bash
# The only remote operations are opening the public home screen and its read-only APIs.
set -euo pipefail
work=$(mktemp -d)
device=$(xcrun simctl list devices available --json | python3 -c '
import json, sys
versions=json.load(sys.stdin)["devices"]
for version, devices in reversed(list(versions.items())):
    if ".iOS-" not in version:
        continue
    for item in devices:
        if item["name"].startswith("iPhone"):
            print(item["udid"])
            sys.exit(0)
')
if [[ -z "$device" ]]; then
  echo "::warning::No iPhone runtime installed, skipping simulator launch."
  rm -rf "$work"
  exit 0
fi
trap 'xcrun simctl shutdown "$device" || true; rm -rf "$work"' EXIT
ditto -x -k "apps/mobile/build/ios/BoardForge-$BUILD_NUMBER-simulator.zip" "$work"
xcrun simctl bootstatus "$device" -b
xcrun simctl install "$device" "$work/BoardForge.app"
xcrun simctl launch "$device" org.boardforge.play
# Only a simulator build records a successful render in the sandbox of the test app.
data=$(xcrun simctl get_app_container "$device" org.boardforge.play data)
for attempt in {1..60}; do
  if [[ -e "$data/tmp/boardforge-home-ready" ]]; then
    echo "BoardForge rendered its player controls on the iPhone simulator."
    exit 0
  fi
  sleep 1
done
echo "::error::The iPhone simulator could not display the player home screen."
exit 1
