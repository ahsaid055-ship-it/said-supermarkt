#!/usr/bin/env bash
# Downloads the minimal Android SDK pieces needed by build-apk.sh (no Gradle needed).
set -euo pipefail
SDK="${ANDROID_SDK:-$HOME/android-sdk}"
mkdir -p "$SDK" && cd "$SDK"
[ -x build-tools/android-15/aapt2 ] || { curl -sSfLo bt.zip https://dl.google.com/android/repository/build-tools_r35.0.1_linux.zip && unzip -q -o bt.zip -d build-tools && rm bt.zip; }
[ -f platforms/android-35/android.jar ] || { curl -sSfLo pf.zip https://dl.google.com/android/repository/platform-35_r02.zip && unzip -q -o pf.zip -d platforms && rm pf.zip; }
echo "Android SDK ready in $SDK"
