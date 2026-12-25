#!/usr/bin/env bash
# The release step (ios/publish.sh): an ordinary merge never overwrites a release.
. "$(dirname "$0")/lib.sh"

mkdir -p "$TMP/bin" "$TMP/repo/ios" "$TMP/repo/dist"
cp "$REPO_ROOT"/ios/publish.sh "$TMP/repo/ios/"
: > "$TMP/repo/dist/GenerateClouds-2.1.0.ipa"
# A stand-in for gh that writes down what it is asked.
cat > "$TMP/bin/gh" <<'SH'
#!/usr/bin/env bash
echo "$*" >> "$GH_CALLS"
[ "$1 $2" != "release view" ] || [ "$RELEASE" = there ]
SH
chmod +x "$TMP/bin/gh"

# publish there|absent [REPLACE]: the "gh release ..." commands used, besides looking.
publish() {
  : > "$TMP/calls"
  # "env" first: an assignment made by expanding ${2:+...} is only read as one by env.
  (cd "$TMP" && env PATH="$TMP/bin:$PATH" GH_CALLS="$TMP/calls" RELEASE="$1" ${2:+REPLACE="$2"} VERSION=2.1.0 GITHUB_SHA=abc123 \
    bash "$TMP/repo/ios/publish.sh" > "$TMP/log" 2>&1) || { echo error; return 0; }
  grep -v '^release view' "$TMP/calls" | cut -d' ' -f2 | tr '\n' ' ' | sed 's/ $//'
}
unset REPLACE

check "no release yet: create it" create "$(publish absent false)"
check "  with the .ipa, at this commit" yes "$(has "release create v2.1.0 dist/GenerateClouds-2.1.0.ipa --target abc123" "$TMP/calls")"
check "release there, ordinary merge: leave it" "" "$(publish there false)"
check "  and say so" yes "$(has "left as it is" "$TMP/log")"
check "release there, nothing said about replacing: leave it" "" "$(publish there)"
check "release there, run by hand: replace the .ipa" "upload edit" "$(publish there true)"
check "  overwriting the old file" yes "$(has "release upload v2.1.0 dist/GenerateClouds-2.1.0.ipa --clobber" "$TMP/calls")"

finish
