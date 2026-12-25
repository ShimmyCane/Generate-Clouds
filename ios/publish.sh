#!/usr/bin/env bash
# Put dist/*.ipa on the GitHub release v$VERSION. Run by the "iOS app" workflow (needs gh and GH_TOKEN).
# A release that is already there is left alone unless REPLACE=true (a run started by hand on main).
set -euo pipefail
cd "$(dirname "$0")/.."

notes="Download the .ipa below and install it with Sideloadly. Steps: ios/README.md. Built from $GITHUB_SHA."
if gh release view "v$VERSION" >/dev/null 2>&1; then
  if [ "${REPLACE:-false}" != true ]; then
    echo "::warning::Release v$VERSION is already there and was left as it is. To replace its .ipa: Run workflow on main."
    exit 0
  fi
  gh release upload "v$VERSION" dist/*.ipa --clobber
  gh release edit "v$VERSION" --notes "$notes"
else
  gh release create "v$VERSION" dist/*.ipa --target "$GITHUB_SHA" --title "Generate Clouds $VERSION for iOS" --notes "$notes"
fi
