#!/usr/bin/env bash
# Builds a signed release APK and publishes it, with its checksum, into the website.
set -euo pipefail
cd "$(dirname "$0")/.."

export ANDROID_HOME="${ANDROID_HOME:-$HOME/Android/Sdk}"
KEY_DIR="${CYPHER_KEY_DIR:-$HOME/.cypher-mind/signing}"
export CYPHER_KEYSTORE="$KEY_DIR/release.keystore"
export CYPHER_KEY_ALIAS="cypher-mind"

mkdir -p "$KEY_DIR"
chmod 700 "$KEY_DIR"
RELEASE_JSON=../frontend/src/release.json
EXPECTED_CERT=""
[ -f "$RELEASE_JSON" ] && EXPECTED_CERT="$(node -p "require('./$RELEASE_JSON').certificateSha256")"

if [ ! -f "$CYPHER_KEYSTORE" ]; then
  if [ -n "$EXPECTED_CERT" ] && [ "${CYPHER_NEW_KEY:-}" != "1" ]; then
    echo "Signing key not found in $KEY_DIR. Restore it from backup: a new key cannot update installed apps." >&2
    echo "Set CYPHER_NEW_KEY=1 only if you really intend to start over with a new key." >&2
    exit 1
  fi
  umask 077
  head -c 32 /dev/urandom | base64 | tr -d '/+=' > "$KEY_DIR/password"
  CYPHER_KEYSTORE_PASSWORD="$(cat "$KEY_DIR/password")" keytool -genkeypair -noprompt \
    -keystore "$CYPHER_KEYSTORE" -alias "$CYPHER_KEY_ALIAS" -keyalg RSA -keysize 4096 -validity 10000 \
    -storepass:env CYPHER_KEYSTORE_PASSWORD -keypass:env CYPHER_KEYSTORE_PASSWORD \
    -dname "CN=Cypher-Mind, O=Cypher-Mind"
  umask 022
  echo "Created a new signing key in $KEY_DIR. Back it up: updates must use the same key."
fi
CYPHER_KEYSTORE_PASSWORD="$(cat "$KEY_DIR/password")"
export CYPHER_KEYSTORE_PASSWORD

CI=1 npx expo prebuild --platform android --no-install --no-clean

# x86_64 covers emulators and Chromebooks, and lets this exact APK be tested in an emulator.
ABIS="${CYPHER_ABIS:-arm64-v8a,armeabi-v7a,x86_64}"
(cd android && nice -n 10 ./gradlew --no-daemon --max-workers="${CYPHER_WORKERS:-3}" assembleRelease -PreactNativeArchitectures="$ABIS" \
  -Dorg.gradle.jvmargs="-Xmx2560m -XX:MaxMetaspaceSize=768m")

VERSION="$(node -p "require('./app.json').expo.version")"
NAME="cypher-mind-$VERSION.apk"
mkdir -p release ../frontend/public/downloads
cp android/app/build/outputs/apk/release/app-release.apk "release/$NAME"

TOOLS="$(ls -d "$ANDROID_HOME"/build-tools/* | sort -V | tail -1)"
CERT="$("$TOOLS/apksigner" verify --print-certs "release/$NAME" | sed -n 's/.*certificate SHA-256 digest: //p' | head -1)"
[ -n "$CERT" ] || { echo "APK signature check failed" >&2; exit 1; }
if [ -n "$EXPECTED_CERT" ] && [ "$CERT" != "$EXPECTED_CERT" ] && [ "${CYPHER_NEW_KEY:-}" != "1" ]; then
  echo "This signing key differs from the one used for the previous release." >&2
  exit 1
fi

rm -f ../frontend/public/downloads/*.apk
cp "release/$NAME" ../frontend/public/downloads/
SHA="$(sha256sum "release/$NAME" | cut -d' ' -f1)"
SIZE="$(stat -c %s "release/$NAME")"
cat > ../frontend/src/release.json <<JSON
{
  "version": "$VERSION",
  "file": "/downloads/$NAME",
  "sizeBytes": $SIZE,
  "sha256": "$SHA",
  "certificateSha256": "$CERT",
  "releasedAt": "$(date -u +%Y-%m-%d)",
  "minAndroid": "7.0"
}
JSON
echo "Built release/$NAME ($SIZE bytes, sha256 $SHA)"
