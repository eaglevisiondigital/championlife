#!/usr/bin/env bash
# Only on a disposable GitHub-hosted Android emulator. No device or Play account.
set -euo pipefail
test -n "${RUNNER_TEMP:-}"
test "${GITHUB_ACTIONS:-}" = true
export PATH="$ANDROID_HOME/platform-tools:$ANDROID_HOME/emulator:$ANDROID_HOME/cmdline-tools/latest/bin:$PATH"
out="$RUNNER_TEMP/kids-arrival"
mkdir -p "$out"
image='system-images;android-34;default;x86_64'
sdkmanager --install 'platforms;android-35' 'build-tools;35.0.0' 'emulator' "$image" >/dev/null
# Keep the emulator and command-line tools on the same AVD directory.
export ANDROID_AVD_HOME="$RUNNER_TEMP/kids-devices"
mkdir -p "$ANDROID_AVD_HOME"
device="$ANDROID_AVD_HOME/KidsTest.avd"
echo no | avdmanager create avd --name KidsTest --path "$device" --package "$image" --force
test -s "$device/config.ini"
printf 'avd.ini.encoding=UTF-8\npath=%s\ntarget=android-34\n' "$device" > "$ANDROID_AVD_HOME/KidsTest.ini"
emulator -list-avds | grep -Fx KidsTest
# Grant just this runner access to hardware acceleration.
sudo chown "$(id -un)" /dev/kvm
adb start-server
emulator -avd KidsTest -no-window -no-snapshot -no-boot-anim -no-audio -gpu swiftshader_indirect \
  -no-metrics -camera-back none -camera-front none -memory 3072 -cores 2 > "$RUNNER_TEMP/kids-boot.log" 2>&1 &
pid=$!
trap 'kill "$pid" 2>/dev/null || true' EXIT
bash tools/kids-arrival/build.sh "$RUNNER_TEMP"
bash tools/kids-arrival/build.sh "$RUNNER_TEMP" --emulator
for attempt in {1..120}; do
  if ! kill -0 "$pid"; then tail -20 "$RUNNER_TEMP/kids-boot.log"; exit 1; fi
  if [[ "$(adb shell getprop sys.boot_completed 2>/dev/null | tr -d '\r')" = 1 ]]; then break; fi
  sleep 3
done
[[ "$(adb shell getprop sys.boot_completed | tr -d '\r')" = 1 ]]
adb shell wm size 720x1280
adb shell wm density 320
node tools/backend-tests/classroom-android.browser.mjs "$out" "$RUNNER_TEMP/kids-test.apk"
