#!/usr/bin/env bash
# The version (ios/version.sh) and the page files that go into the app (ios/build.sh --web).
. "$(dirname "$0")/lib.sh"

# version LINE...: what version.sh reads from a file of these lines, or "none".
version() { printf '%s\n' "$@" > "$TMP/core.js"; bash "$REPO_ROOT/ios/version.sh" "$TMP/core.js" 2>/dev/null || echo none; }
check "a version" 2.0.0 "$(version "  GC.VERSION = '2.0.0';")"
check "longer numbers, a comment after" 10.12.3 "$(version "  GC.VERSION = '10.12.3';   // note")"
check "a commented-out line is passed over" 3.0.0 "$(version "  // GC.VERSION = '1.0.0';" "  GC.VERSION = '3.0.0';")"
check "no version" none "$(version "var x = 1;")"
check "not only numbers and dots" none "$(version "  GC.VERSION = '2.0.0-beta';")"
check "two dots together" none "$(version "  GC.VERSION = '2..0';")"
check "set twice" none "$(version "  GC.VERSION = '2.0.0';" "  GC.VERSION = '2.0.1';")"
real="$(bash "$REPO_ROOT/ios/version.sh")"
check "js/core.js has one version" yes "$([ -n "$real" ] && echo yes || echo no)"

web="$TMP/web"
bash "$REPO_ROOT/ios/build.sh" --web "$web" > "$TMP/log"
check "build.sh reads the same version" yes "$(has "version $real " "$TMP/log")"

# The names are read out again here, in another way than build.sh does, so that each checks the other:
# every local src= and href= of the two pages, and every script the late loader in js/core.js lists.
names() {
  (cd "$REPO_ROOT"
   grep -ohE "(src|href)=(\"[^\"]*\"|'[^']*')" index.html sky.html |
     sed -E 's/^(src|href)=.//; s/.$//; s/[?#].*//' | grep -vE '^$|^[a-z]+:|^//'
   grep -ohE "'js/[^']+'" js/core.js | tr -d "'") | sort -u
}
missing="" count=0
for name in $(names); do
  count=$((count + 1))
  [ -f "$web/$name" ] || missing="$missing $name"
done
check "every file the pages and the late loader name is in the copy" "" "$missing"
check "  and the names were really read" yes "$([ "$count" -gt 30 ] && echo yes || echo "only $count")"
check "nothing else from the repository goes in" "css index.html js sky.html" "$(cd "$web" && LC_ALL=C && echo *)"

# A missing file must stop the build: one a page names, and one only the late loader names.
for gone in js/app.js js/video.js; do
  rm -rf "$TMP/copy"; mkdir -p "$TMP/copy"
  (cd "$REPO_ROOT" && cp -R index.html sky.html css js ios "$TMP/copy/")
  rm "$TMP/copy/$gone"
  result=built
  bash "$TMP/copy/ios/build.sh" --web "$TMP/copy/web" > "$TMP/log" 2>&1 || result=stopped
  check "without $gone the build stops" stopped "$result"
  check "  and names it" yes "$(has "Missing from the app: $gone" "$TMP/log")"
done

finish
