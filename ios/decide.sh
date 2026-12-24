#!/usr/bin/env bash
# The gate of the "iOS app" workflow: should this run build the app, and may it publish a release?
# Everything comes in through the environment, so ios/tests/ can try it without GitHub.
#
#   EVENT   push, pull_request or workflow_dispatch
#   REF     the ref of the run, such as refs/heads/main
#   BEFORE  push: the commit the branch was on before
#   AFTER   push: the commit it is on now
#   REPO    push: owner/name, to read the list of releases (needs gh and GH_TOKEN)
#
# Writes version=, build=, publish= and replace= (may the .ipa of an existing release be replaced?)
# to the screen and, in a workflow, to $GITHUB_OUTPUT.
#   bash ios/decide.sh --paths   only lists what counts as the app
set -euo pipefail
cd "$(dirname "$0")/.."

# What goes into the app, and what builds it. The paths: lists in .github/workflows/ios.yml say the same.
APP_PATHS=(index.html sky.html css js ios .github/workflows/ios.yml)
if [ "${1:-}" = --paths ]; then printf '%s\n' "${APP_PATHS[@]}"; exit 0; fi

# Did the push change the app? When that cannot be told, say yes: an extra build costs little.
app_changed() {
  if [[ "${BEFORE:-}" =~ ^0*$ ]]; then echo "No earlier commit to compare with."; return 0; fi
  if ! git cat-file -e "$BEFORE^{commit}" 2>/dev/null; then echo "The earlier commit is gone (a force push)."; return 0; fi
  ! git diff --quiet "$BEFORE" "$AFTER" -- "${APP_PATHS[@]}"
}

version="$(bash ios/version.sh)"
build=false publish=false replace=false
case "$EVENT" in
  pull_request) build=true ;;
  workflow_dispatch)
    build=true
    if [ "$REF" = refs/heads/main ]; then publish=true replace=true; fi ;;
  push)
    if app_changed; then
      build=true
      if [ "$REF" = refs/heads/main ]; then
        # On its own line, so that a failed request stops the run here and is not read as "no release yet".
        tags="$(gh api --paginate "repos/$REPO/releases" --jq '.[] | select(.draft | not) | .tag_name')"
        if ! grep -qxF "v$version" <<< "$tags"; then publish=true; fi
      fi
    else
      echo "Nothing that goes into the app changed."
    fi ;;
  *) echo "Unknown event: $EVENT" >&2; exit 1 ;;
esac

printf 'version=%s\nbuild=%s\npublish=%s\nreplace=%s\n' "$version" "$build" "$publish" "$replace" |
  tee -a "${GITHUB_OUTPUT:-/dev/null}"
