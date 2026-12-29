#!/usr/bin/env bash
# Compile a TEST-only APK. No signing credentials or live project are needed.
set -euo pipefail
root="$(cd "$(dirname "$0")/../.." && pwd)"
sourceDir="$root/tools/kids-arrival"
tools="${ANDROID_HOME:?Android SDK required}/build-tools/35.0.0"
sdk="$ANDROID_HOME/platforms/android-35/android.jar"
origin=${CLASSROOM_PREVIEW_URL:-https://kids-preview.example.invalid}
[[ "$origin" == https://kids-preview.example.invalid || "$origin" =~ ^https://[0-9a-f]{24}--championlifechurch\.netlify\.app$ ]] || exit 2
mkdir -p "$1"
out="$(cd "$1" && pwd)"
work="$(mktemp -d)"
cd "$work"
mkdir -p classes dex
name=kids-preview
client=android.webkit.WebViewClient
init=""
if [[ "${2:-}" == --emulator ]]; then
  # The emulator uses a local test relay. The normal app contains no test account or fixtures.
  name=kids-test
  client=FixtureClient
  init="super(context);"
  cp "$sourceDir/test/FixtureClient.java" .
fi
cat > Preview.java <<JAVA
package org.championlife.kids;
final class Preview {
    static final String ORIGIN = "$origin";
    static class Client extends $client { Client(android.content.Context context) { $init } }
}
JAVA
javac --release 11 -classpath "$sdk" -d classes "$sourceDir"/android/*.java ./*.java
"$tools/d8" --lib "$sdk" --min-api 29 --output dex classes/org/championlife/kids/*.class
"$tools/aapt2" link -I "$sdk" --manifest "$sourceDir/android/AndroidManifest.xml" -o base.apk
zip -qj base.apk dex/classes.dex

"$tools/zipalign" -f 4 base.apk aligned.apk
keytool -genkeypair -keystore test.p12 -storepass android -alias test -keyalg RSA -validity 7 -dname "CN=Disposable Kids TEST" 2>/dev/null
"$tools/apksigner" sign --ks test.p12 --ks-pass pass:android --out "$out/$name.apk" aligned.apk
"$tools/apksigner" verify "$out/$name.apk"
