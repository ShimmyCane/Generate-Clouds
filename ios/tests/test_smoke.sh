#!/usr/bin/env bash
# The launch check (ios/smoke.sh), with a stand-in for Xcode's tools: it fails when the app does, and only then.
. "$(dirname "$0")/lib.sh"

mkdir -p "$TMP/bin" "$TMP/App.app"
cat > "$TMP/bin/xcrun" <<'SH'
#!/usr/bin/env bash
echo "$*" >> "$CALLS"
act() { case "$1" in ok) ;; fail) exit 1 ;; slow) kill -ALRM $$ ;; esac; }    # slow: stopped by the time limit
case "$*" in
  "--sdk iphonesimulator --show-sdk-version") echo 26.5 ;;
  "simctl list devices available -j") cat "$DEVICES" ;;
  "simctl boot "*) ;;
  "simctl bootstatus "*) act "$BOOT" ;;
  "simctl install "*) act "$INSTALL" ;;
  "simctl launch "*)
    case "$LAUNCH" in
      stays) sleep 15 > /dev/null 2>&1 & echo "app.generateclouds.ios: $!" ;;
      stops) sleep 1 > /dev/null 2>&1 & echo "app.generateclouds.ios: $!" ;;
      gone)  echo "app.generateclouds.ios: 99999999" ;;    # no such process
      *)     act "$LAUNCH" ;;
    esac ;;
  "simctl io "*) : > "${@: -1}" ;;
esac
SH
chmod +x "$TMP/bin/xcrun"

runtime=com.apple.CoreSimulator.SimRuntime
cat > "$TMP/devices.json" <<JSON
{"devices": {
  "$runtime.iOS-9-3":  [{"name": "iPhone 6", "udid": "OLD"}],
  "$runtime.iOS-26-5": [{"name": "iPad Pro", "udid": "PAD"}, {"name": "iPhone 17 Pro", "udid": "WANTED"}],
  "$runtime.iOS-27-0": [{"name": "iPhone 18", "udid": "NEWER-THAN-XCODE"}],
  "$runtime.tvOS-26-5": [{"name": "Apple TV", "udid": "TV"}]
}}
JSON
echo '{"devices": {}}' > "$TMP/no-devices.json"

# smoke BOOT INSTALL LAUNCH [device list]: passed, skipped or failed
smoke() {
  : > "$TMP/calls"; rm -rf "$TMP/out"
  local status=0
  PATH="$TMP/bin:$PATH" CALLS="$TMP/calls" DEVICES="${4:-$TMP/devices.json}" BOOT="$1" INSTALL="$2" LAUNCH="$3" \
    SMOKE_SECONDS=3 SMOKE_PAUSE=0 bash "$REPO_ROOT/ios/smoke.sh" "$TMP/App.app" "$TMP/out" > "$TMP/log" 2>&1 || status=$?
  if [ "$status" != 0 ]; then echo failed
  elif grep -q '^::warning title=Launch check skipped' "$TMP/log"; then echo skipped
  else echo passed; fi
}
launches() { grep -c '^simctl launch' "$TMP/calls" || true; }

check "the app starts and stays" passed "$(smoke ok ok stays)"
check "  on the iPhone with the newest iOS this Xcode knows" yes "$(has "simctl install WANTED" "$TMP/calls")"
check "  and leaves a screenshot" yes "$([ -f "$TMP/out/screen.png" ] && echo yes || echo no)"
check "the app stops while we watch" failed "$(smoke ok ok stops)"
check "the app is gone at once" failed "$(smoke ok ok gone)"
check "  still with a screenshot" yes "$([ -f "$TMP/out/screen.png" ] && echo yes || echo no)"
check "the app will not start" failed "$(smoke ok ok fail)"
check "  after three tries" 3 "$(launches)"
check "the app will not install" failed "$(smoke ok fail stays)"
check "the simulator will not start: a warning" skipped "$(smoke fail ok stays)"
check "the simulator start takes too long: a warning" skipped "$(smoke slow ok stays)"
check "install takes too long: a warning" skipped "$(smoke ok slow stays)"
check "launch takes too long: a warning" skipped "$(smoke ok ok slow)"
check "  and is not tried again" 1 "$(launches)"
check "no iPhone simulator at all: a warning" skipped "$(smoke ok ok stays "$TMP/no-devices.json")"

finish
