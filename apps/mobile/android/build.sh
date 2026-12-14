#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
base="$PWD"
sdk="${ANDROID_HOME:?Install Android SDK with platform 36 and build-tools 36.0.0}"
bt="$sdk/build-tools/36.0.0"
jar="$sdk/platforms/android-36/android.jar"
code=${BUILD_NUMBER:-1}
version=${MARKETING_VERSION:-1.0.0}
[[ $code =~ ^[1-9][0-9]{0,8}$ && $version =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]]
[[ -s build/player/player.js && -s build/art/launcher.png ]]
mkdir -p .cache build/android
btjar="${BUNDLETOOL:-$base/.cache/bundletool.jar}"
if [[ ! -e "$btjar" ]]; then
  curl -fsSL --retry 3 https://github.com/google/bundletool/releases/download/1.18.2/bundletool-all-1.18.2.jar -o "$btjar"
fi
echo "378b5434cd1378bef6b2bc527b8c7f0ff2584b273830335bce54d6d0813c8584  $btjar" | shasum -a 256 -c -
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
mkdir -p "$work"/{res/drawable-xxxhdpi,res/mipmap-xxxhdpi,module/manifest,module/dex,classes,assets}
cp -R android/res/. "$work/res/"
cp build/art/launcher.png "$work/res/mipmap-xxxhdpi/"
cp build/art/foreground.png "$work/res/drawable-xxxhdpi/"
cp build/player/{index.html,player.js,capture.js} "$work/assets/"
cp ../../THIRD_PARTY_NOTICES.txt "$work/assets/"
"$bt/aapt2" compile --dir "$work/res" -o "$work/resources.zip"
opts=(-I "$jar" --manifest android/AndroidManifest.xml --min-sdk-version 28 --target-sdk-version 36 --version-code "$code" --version-name "$version" -A "$work/assets" "$work/resources.zip")
"$bt/aapt2" link --proto-format -o "$work/base.zip" "${opts[@]}"
unzip -q "$work/base.zip" -d "$work/module"
mv "$work/module/AndroidManifest.xml" "$work/module/manifest/"
javac -encoding UTF-8 --release 11 -cp "$jar" -d "$work/classes" android/src/org/boardforge/play/*.java
"$bt/d8" --min-api 28 --lib "$jar" --output "$work/module/dex" "$work"/classes/org/boardforge/play/*.class
(cd "$work/module" && zip -q -r "$work/app.zip" manifest dex res assets resources.pb)
java -jar "$btjar" build-bundle --modules="$work/app.zip" --output="$work/app.aab"
java -jar "$btjar" validate --bundle="$work/app.aab"
out="$base/build/android/BoardForge-$code"
rm -f "$out.aab" "$out-unsigned.aab" "$out-test.apk" "$out.apk"
if [[ -n "${ANDROID_KEYSTORE:-}" ]]; then
  key="$ANDROID_KEYSTORE"
  aliasName="${ANDROID_KEY_ALIAS:?}"
  : "${ANDROID_STORE_PASSWORD:?}" "${ANDROID_KEY_PASSWORD:?}"
  jarsigner -keystore "$key" -storepass:env ANDROID_STORE_PASSWORD -keypass:env ANDROID_KEY_PASSWORD -signedjar "$out.aab" "$work/app.aab" "$aliasName"
  jarsigner -verify "$out.aab"
  apk="$out.apk"
else
  cp "$work/app.aab" "$out-unsigned.aab"
  key="$base/.cache/testing.p12"
  export ANDROID_STORE_PASSWORD=android ANDROID_KEY_PASSWORD=android
  aliasName=androiddebugkey
  if [[ ! -f "$key" ]]; then
    keytool -genkeypair -keystore "$key" -storetype PKCS12 -storepass android -alias "$aliasName" -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=BoardForge local test"
  fi
  apk="$out-test.apk"
fi
"$bt/aapt2" link -o "$work/app.apk" "${opts[@]}"
(cd "$work/module/dex" && zip -q "$work/app.apk" classes.dex)
"$bt/zipalign" -f -p 4 "$work/app.apk" "$work/aligned.apk"
"$bt/apksigner" sign --ks "$key" --ks-key-alias "$aliasName" --ks-pass env:ANDROID_STORE_PASSWORD --key-pass env:ANDROID_KEY_PASSWORD --out "$apk" "$work/aligned.apk"
"$bt/apksigner" verify --print-certs "$apk"
"$bt/aapt2" dump badging "$apk" | sed -n '1,10p'
