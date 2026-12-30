#!/bin/bash
# Builds a signed APK without Android Studio, Gradle or Google's servers. On Ubuntu:
#   sudo apt install aapt apksigner zipalign libandroid-23-java dalvik-exchange default-jdk
# Usage: tools/build_apk.sh  ->  Clefhanger.apk
set -euo pipefail
cd "$(dirname "$0")/.."
JAR=/usr/lib/android-sdk/platforms/android-23/android.jar
V() { grep -oP "$1 = \"?\K[^\"]+" app/build.gradle.kts; }
B=$(mktemp -d); mkdir "$B/classes"
sed 's/<manifest /<manifest package="com.clefhanger" /' app/src/main/AndroidManifest.xml > "$B/AndroidManifest.xml"
aapt package -f -M "$B/AndroidManifest.xml" -S app/src/main/res -A app/src/main/assets -I "$JAR" -0 arsc \
  --min-sdk-version "$(V minSdk)" --target-sdk-version "$(V targetSdk)" \
  --version-code "$(V versionCode)" --version-name "$(V versionName)" -F "$B/app.apk"
javac -nowarn -source 8 -target 8 -bootclasspath "$JAR" -d "$B/classes" $(find app/src/main/java -name '*.java') 2>&1 | grep -v -E 'warning|Picked up|Note' || true
dalvik-exchange --dex --min-sdk-version=26 --output="$B/classes.dex" "$B/classes" 2>&1 | grep -v 'Picked up' || true
(cd "$B" && aapt add app.apk classes.dex > /dev/null)
zipalign -f -p 4 "$B/app.apk" "$B/aligned.apk"
apksigner sign --ks app/debug.keystore --ks-pass pass:android --key-pass pass:android \
  --min-sdk-version "$(V minSdk)" --out Clefhanger.apk "$B/aligned.apk" 2>/dev/null
rm -rf "$B"; ls -l Clefhanger.apk
