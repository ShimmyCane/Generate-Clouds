#!/usr/bin/env bash
# Turn the web page in this repository into an iOS app to install with Sideloadly.
#
#   bash ios/build.sh              -> dist/GenerateClouds-<version>.ipa   (needs a Mac with Xcode)
#   bash ios/build.sh --simulator  -> dist/simulator/GenerateClouds.app   (needs a Mac with Xcode)
#   bash ios/build.sh --web DIR    -> only copy the page files into DIR   (works on any computer)
#
# Without a Mac: the GitHub workflow "iOS app" runs this script and attaches the .ipa to a release.
# The .ipa is not signed for any person; Sideloadly signs it with your Apple ID when it installs.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
OUT="$ROOT/dist"
MIN_IOS=15.0

VERSION="$(sed -n "s/^ *GC\.VERSION = '\([0-9][0-9.]*\)';.*/\1/p" "$ROOT/js/core.js")"
[ -n "$VERSION" ] || { echo "No version found in js/core.js" >&2; exit 1; }

# The page and what it loads. Notes, research and tools stay out of the app.
copy_web() {
  local to="$1"
  mkdir -p "$to"
  cp "$ROOT"/index.html "$ROOT"/sky.html "$to"/
  cp -R "$ROOT"/css "$ROOT"/js "$to"/
  check_web "$to"
}

# Every file named by the two pages (and by the late loader in js/core.js) must be in the copy.
check_web() {
  local to="$1" missing=0 file
  for file in $( { grep -ohE '(src|href)="(js|css)/[^"?#]+|(src|href)="[a-z]+\.html' "$to"/index.html "$to"/sky.html | sed -E 's/^(src|href)="//'
                   grep -ohE "'js/[A-Za-z0-9_/.-]+\.js'" "$to"/js/core.js | tr -d "'"; } | sort -u ); do
    [ -f "$to/$file" ] || { echo "Missing from the app: $file" >&2; missing=1; }
  done
  [ "$missing" = 0 ]
}

if [ "${1:-}" = "--web" ]; then
  [ -n "${2:-}" ] || { echo "Usage: bash ios/build.sh --web DIR" >&2; exit 2; }
  copy_web "$2"
  echo "Page files for version $VERSION are in $2"
  exit 0
fi

command -v xcrun >/dev/null 2>&1 || {
  echo "Building the app needs a Mac with Xcode." >&2
  echo "Without one, run the \"iOS app\" workflow on GitHub and download the .ipa from the release." >&2
  exit 1
}

case "${1:-}" in
  "")           SDK=iphoneos;        TARGET="arm64-apple-ios$MIN_IOS";           WORK="$OUT/device" ;;
  --simulator)  SDK=iphonesimulator; TARGET="$(uname -m)-apple-ios$MIN_IOS-simulator"; WORK="$OUT/simulator" ;;
  *)            echo "Unknown option: $1" >&2; exit 2 ;;
esac

APP="$WORK/GenerateClouds.app"
rm -rf "$WORK"
mkdir -p "$APP" "$WORK/Assets.xcassets/AppIcon.appiconset"

echo "== Page files (version $VERSION)"
copy_web "$APP/web"

echo "== Native shell"
# EXTRA_SWIFT and SWIFT_FLAGS let a check add its own code to a test build; a normal build leaves both empty.
# shellcheck disable=SC2086
xcrun --sdk "$SDK" swiftc -sdk "$(xcrun --sdk "$SDK" --show-sdk-path)" -target "$TARGET" \
  -swift-version 5 -O -parse-as-library -module-name GenerateClouds ${SWIFT_FLAGS:-} \
  "$ROOT/ios/App.swift" ${EXTRA_SWIFT:-} -o "$APP/GenerateClouds"

echo "== Icon"
sips -s format png "$ROOT/ios/icon.jpg" --out "$WORK/Assets.xcassets/AppIcon.appiconset/icon.png" >/dev/null
cat > "$WORK/Assets.xcassets/AppIcon.appiconset/Contents.json" <<'JSON'
{ "images": [ { "filename": "icon.png", "idiom": "universal", "platform": "ios", "size": "1024x1024" } ],
  "info": { "author": "xcode", "version": 1 } }
JSON
xcrun actool "$WORK/Assets.xcassets" --compile "$APP" --platform "$SDK" --minimum-deployment-target "$MIN_IOS" \
  --target-device iphone --target-device ipad --app-icon AppIcon --output-partial-info-plist "$WORK/icon.plist" >/dev/null

sed "s/__VERSION__/$VERSION/g" "$ROOT/ios/Info.plist" > "$APP/Info.plist"
[ "$SDK" = iphoneos ] || sed -i '' "s/iPhoneOS<\/string>/iPhoneSimulator<\/string>/" "$APP/Info.plist"
(cd "$WORK" && /usr/libexec/PlistBuddy -c "Merge icon.plist" "$APP/Info.plist")    # by name: the path may hold spaces
plutil -lint "$APP/Info.plist"

# A placeholder signature; Sideloadly replaces it with yours.
codesign --force --sign - "$APP"

if [ "$SDK" = iphonesimulator ]; then
  echo "Simulator app: $APP"
  exit 0
fi

echo "== Package"
IPA="$OUT/GenerateClouds-$VERSION.ipa"
mkdir -p "$WORK/Payload"
mv "$APP" "$WORK/Payload/"
rm -f "$IPA"
(cd "$WORK" && zip -qry "$IPA" Payload)
rm -rf "$WORK"
echo "Done: $IPA"
