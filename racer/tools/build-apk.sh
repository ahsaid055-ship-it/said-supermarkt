#!/usr/bin/env bash
# Builds a signed APK that wraps dist/www in a full-screen WebView.
# Usage: tools/build-apk.sh [version-code] [version-name]
set -euo pipefail
cd "$(dirname "$0")/.."
SDK="${ANDROID_SDK:-$HOME/android-sdk}"
BT="$SDK/build-tools/android-15"
JAR="$SDK/platforms/android-35/android.jar"
VC="${1:-1}"; VN="${2:-1.0}"
OUT=build/apk; rm -rf "$OUT"; mkdir -p "$OUT/classes" "$OUT/dex" "$OUT/assets"
[ -f dist/www/index.html ] || { echo "dist/www missing: run npm run build first"; exit 1; }
cp -r dist/www "$OUT/assets/www"

"$BT/aapt2" compile --dir android/res -o "$OUT/res.zip"
"$BT/aapt2" link -I "$JAR" --manifest android/AndroidManifest.xml \
  --min-sdk-version 24 --target-sdk-version 35 --version-code "$VC" --version-name "$VN" \
  -A "$OUT/assets" -0 glb -0 webp -0 png -0 mp3 -0 ogg \
  -o "$OUT/base.apk" "$OUT/res.zip"

javac -nowarn -Xlint:-options -source 11 -target 11 -classpath "$JAR" -d "$OUT/classes" $(find android/src -name '*.java')
java -cp "$BT/lib/d8.jar" com.android.tools.r8.D8 --release --min-api 24 --lib "$JAR" --output "$OUT/dex" $(find "$OUT/classes" -name '*.class')
(cd "$OUT/dex" && zip -q -j ../base.apk classes.dex)

"$BT/zipalign" -P 16 -f 4 "$OUT/base.apk" "$OUT/aligned.apk"
KS=android/debug.keystore
[ -f "$KS" ] || keytool -genkeypair -v -keystore "$KS" -alias lsnights -keyalg RSA -keysize 2048 -validity 10000 \
  -storepass lsnights -keypass lsnights -dname "CN=LS Nights, O=Said Supermarkt, C=NL" >/dev/null 2>&1
"$BT/apksigner" sign --ks "$KS" --ks-pass pass:lsnights --key-pass pass:lsnights --ks-key-alias lsnights \
  --out dist/LS-Nights.apk "$OUT/aligned.apk"
"$BT/apksigner" verify --print-certs dist/LS-Nights.apk | head -3
ls -la dist/LS-Nights.apk
