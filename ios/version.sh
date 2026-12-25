#!/usr/bin/env bash
# Print GC.VERSION from js/core.js (or from the file given): the one place the version is written.
set -euo pipefail
file="${1:-$(cd "$(dirname "$0")/.." && pwd)/js/core.js}"
version="$(sed -n "s/^ *GC\.VERSION = '\([^']*\)';.*/\1/p" "$file")"
[[ "$version" =~ ^[0-9]+(\.[0-9]+)*$ ]] || { echo "No single version number found in $file" >&2; exit 1; }
echo "$version"
