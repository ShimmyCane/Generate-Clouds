#!/usr/bin/env bash
# Start the simulator build in an iPhone simulator and see that it is still running a while later.
#   bash ios/smoke.sh dist/simulator/GenerateClouds.app [folder]     (needs a Mac with Xcode)
# The folder (dist/smoke unless given) gets a screenshot to look at. This shows that the app starts and stays,
# not that the page in it is right.
#
# It fails only when the app does: it will not install, will not start, or stops. A simulator that cannot be had,
# or is too slow, says nothing about the app: that is a warning, so a bad runner does not stop a build.
set -euo pipefail

APP="${1:?Usage: bash ios/smoke.sh path/to/GenerateClouds.app [folder]}"
mkdir -p "${2:-dist/smoke}"
OUT="$(cd "${2:-dist/smoke}" && pwd)"
ID=app.generateclouds.ios
STAY="${SMOKE_SECONDS:-30}"

skip() { echo "::warning title=Launch check skipped::$1"; exit 0; }
fail() { echo "::error title=Launch check::$1"; exit 1; }
# macOS has no "timeout" command. Perl's alarm stays on after exec; a command it stops returns 142.
within() { perl -e 'alarm shift; exec @ARGV or exit 127' "$@"; }

# step LIMIT install|launch ...: a simulator that has just started can refuse at first, so try three times.
step() {
  local limit=$1 try status
  shift
  for try in 1 2 3; do
    status=0
    within "$limit" xcrun simctl "$@" > "$OUT/$1.log" || status=$?
    cat "$OUT/$1.log"
    [ "$status" != 0 ] || return 0
    [ "$status" != 142 ] || skip "The simulator was too slow to $1 the app."
    [ "$try" = 3 ] || sleep "${SMOKE_PAUSE:-10}"
  done
  fail "The app would not $1."
}

sdk="$(within 120 xcrun --sdk iphonesimulator --show-sdk-version)" || skip "Xcode did not name its simulator SDK."
# An iPhone with the newest iOS that this Xcode was made for (with none such, the newest there is).
device="$(within 300 xcrun simctl list devices available -j | python3 -c '
import json, sys
sdk = [int(n) for n in sys.argv[1].split(".")]
found = []
for runtime, devices in json.load(sys.stdin)["devices"].items():
    name = runtime.rsplit(".", 1)[-1]                      # such as iOS-26-5
    phones = [d["udid"] for d in devices if d["name"].startswith("iPhone")]
    if name.startswith("iOS-") and phones:
        version = [int(n) for n in name.split("-")[1:]]
        found.append((version <= sdk, version, phones[0]))
print(max(found)[2] if found else "")
' "$sdk")" || skip "The simulators could not be listed."
[ -n "$device" ] || skip "This Mac has no iPhone simulator."

echo "== Start the simulator ($device)"
within 120 xcrun simctl boot "$device" || true    # fails if it is already up
within 600 xcrun simctl bootstatus "$device" -b > "$OUT/boot.log" 2>&1 || skip "The simulator did not start (boot.log)."

echo "== Install and launch"
step 300 install "$device" "$APP"
step 180 launch "$device" "$ID"
pid="$(sed -n "s/^$ID: *\([0-9][0-9]*\).*/\1/p" "$OUT/launch.log")"
[ -n "$pid" ] || skip "simctl did not say which process it started."

echo "== Is process $pid still there after $STAY s?"
sleep "$STAY"
running=true
kill -0 "$pid" 2>/dev/null || running=false    # a simulator app is an ordinary process of the Mac
within 120 xcrun simctl io "$device" screenshot "$OUT/screen.png" || echo "::warning title=Launch check::No screenshot."
if [ "$running" = false ]; then
  cp "$HOME"/Library/Logs/DiagnosticReports/GenerateClouds* "$OUT"/ 2>/dev/null || true    # the crash report, if any
  fail "The app stopped within $STAY s of starting."
fi
echo "The app is still running."
